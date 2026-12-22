import { randomUUID } from "node:crypto";
import { assertMemoryBookPublicId } from "@/lib/memorybook-qr";
import {
  assertMemoryBookAccess,
  createDownloadToken,
  downloadTokenMatches,
  parseAccessPolicy,
} from "./access";
import { MemoryBookExportError } from "./errors";
import { assertFuneralEventEligible } from "./eligibility";
import { renderMemoryBookPdf } from "./pdf";
import { assertSnapshot, previewExport, sealPublishedSnapshot } from "./snapshot";
import type {
  AccessPresentation,
  ExportProfileName,
  MemoryBookAccessPolicy,
  MemoryBookRecord,
  MemoryBookSnapshot,
  PageOrientation,
  PublicExportJob,
  RecordedExportEvent,
} from "./types";

const MAX_ATTEMPTS = 2;
const MAX_EVENTS = 200;

export type ExportActor = {
  presented?: AccessPresentation;
  organizerAuthorized?: boolean;
};

export type DownloadResult = {
  bytes: Uint8Array;
  filename: string;
  revisionId: string;
  profile: ExportProfileName;
  publicId: string;
};

type StoredBook = {
  book: MemoryBookRecord;
  snapshot: MemoryBookSnapshot;
};

type StoredJob = PublicExportJob & {
  downloadTokenHash: string | null;
  pdfBytes: Uint8Array | null;
  snapshot: MemoryBookSnapshot;
};

/**
 * In-process book and export registry.
 * This layer does not write production databases. The document module should
 * call `publish` and `updateAccess` when it publishes a revision or changes
 * the policy. Export bytes stay tied to the revision id captured at queue time.
 */
export class MemoryBookExportStore {
  private readonly books = new Map<string, StoredBook>();
  private readonly jobs = new Map<string, StoredJob>();
  private events: RecordedExportEvent[] = [];
  private renderOverride: (() => Promise<void>) | null = null;

  publish(book: MemoryBookRecord, snapshot: MemoryBookSnapshot): MemoryBookRecord {
    assertFuneralEventEligible(book.eventType);
    const publicId = assertMemoryBookPublicId(book.publicId);
    const sealed = sealPublishedSnapshot(assertSnapshot(snapshot));
    if (sealed.publicId !== publicId) {
      throw new MemoryBookExportError(
        "PUBLIC_ID_MISMATCH",
        "The published snapshot publicId must match the MemoryBook.",
        400
      );
    }
    if (!book.publishedRevisionId || sealed.revisionId !== book.publishedRevisionId) {
      throw new MemoryBookExportError(
        "REVISION_MISMATCH",
        "The published snapshot revision must match publishedRevisionId.",
        400
      );
    }
    const stored: MemoryBookRecord = {
      ...structuredClone(book),
      publicId,
      publishedRevisionId: sealed.revisionId,
      accessPolicyJson: parseAccessPolicy(book.accessPolicyJson),
    };
    this.books.set(publicId, { book: stored, snapshot: sealed });
    return structuredClone(this.books.get(publicId)!.book);
  }

  updateAccess(publicId: string, policy: MemoryBookAccessPolicy | unknown): MemoryBookRecord {
    const row = this.requireBook(publicId);
    row.book = {
      ...row.book,
      accessPolicyJson: parseAccessPolicy(policy),
    };
    return structuredClone(row.book);
  }

  getPublished(publicId: string): { book: MemoryBookRecord; snapshot: MemoryBookSnapshot } | null {
    const row = this.books.get(publicId);
    if (!row) return null;
    return {
      book: structuredClone(row.book),
      snapshot: sealPublishedSnapshot(row.snapshot),
    };
  }

  /**
   * Drop the in-process mirror for one book. Published rows in the database stay.
   * Used after a process restart is simulated, and only the database can restore the mirror.
   */
  forget(publicId: string): void {
    this.books.delete(publicId.trim());
  }

  /** Drop one in-process job. A copy written to disk is unchanged. */
  forgetJob(jobId: string): void {
    this.jobs.delete(jobId);
  }

  /**
   * Bytes and token hash for a READY job in this process.
   * Does not check the download token. Callers that archive the file must still require the token later.
   */
  readyArchive(jobId: string): {
    bookId: string;
    revisionId: string;
    profile: ExportProfileName;
    orientation: PageOrientation;
    downloadTokenHash: string;
    bytes: Uint8Array;
  } | null {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== "READY" || !job.pdfBytes || !job.downloadTokenHash) return null;
    return {
      bookId: job.bookId,
      revisionId: job.revisionId,
      profile: job.profile,
      orientation: job.orientation,
      downloadTokenHash: job.downloadTokenHash,
      bytes: new Uint8Array(job.pdfBytes),
    };
  }

  /** Snapshot frozen onto the export job. Later drafts and later publishes do not replace it. */
  getJobSnapshot(jobId: string): MemoryBookSnapshot {
    return sealPublishedSnapshot(this.requireJob(jobId).snapshot);
  }

  recordedEvents(publicId?: string): RecordedExportEvent[] {
    const events = publicId ? this.events.filter((event) => event.publicId === publicId) : this.events;
    return events.map((event) => ({ ...event }));
  }

  noteQrRendered(publicId: string): void {
    if (!this.books.has(publicId)) return;
    this.pushEvent({ type: "qr_rendered", publicId, at: now() });
  }

  /** Test hook. The next render throws once, then export can be retried. */
  failNextRender(error: Error): void {
    this.renderOverride = async () => {
      throw error;
    };
  }

  async preview(publicId: string, profile: ExportProfileName, actor: ExportActor = {}) {
    const row = this.requireBook(publicId);
    assertFuneralEventEligible(row.book.eventType);
    this.authorize(row.book, actor);
    return previewExport(row.snapshot, profile);
  }

  list(publicId: string, actor: ExportActor = {}) {
    const row = this.requireBook(publicId);
    assertFuneralEventEligible(row.book.eventType);
    this.authorize(row.book, actor);
    const jobs = [...this.jobs.values()]
      .filter((job) => job.publicId === row.book.publicId)
      .map((job) => this.toPublic(job));
    return { publicId: row.book.publicId, jobs, events: this.recordedEvents(row.book.publicId) };
  }

  getJob(jobId: string, actor: ExportActor = {}): PublicExportJob {
    const job = this.requireJob(jobId);
    const row = this.requireBook(job.publicId);
    this.authorize(row.book, actor);
    return this.toPublic(job);
  }

  queue(input: {
    publicId: string;
    profile: ExportProfileName;
    orientation?: PageOrientation;
    actor?: ExportActor;
  }): PublicExportJob {
    const row = this.requireBook(input.publicId);
    assertFuneralEventEligible(row.book.eventType);
    this.authorize(row.book, input.actor ?? {});
    if (!row.book.publishedRevisionId) {
      throw new MemoryBookExportError("NOT_PUBLISHED", "Publish a MemoryBook revision before exporting.", 409);
    }
    const snapshot = sealPublishedSnapshot(row.snapshot);
    if (snapshot.revisionId !== row.book.publishedRevisionId) {
      throw new MemoryBookExportError("REVISION_MISMATCH", "The stored snapshot is not the published revision.", 409);
    }
    const timestamp = now();
    const job: StoredJob = {
      id: randomUUID(),
      bookId: row.book.id,
      publicId: row.book.publicId,
      revisionId: snapshot.revisionId,
      profile: input.profile,
      orientation: input.orientation ?? snapshot.orientation,
      status: "QUEUED",
      progress: 0,
      attempt: 1,
      failure: null,
      createdAt: timestamp,
      updatedAt: timestamp,
      preview: null,
      downloadTokenHash: null,
      pdfBytes: null,
      snapshot,
    };
    this.jobs.set(job.id, job);
    this.pushEvent({ type: "export_queued", publicId: job.publicId, jobId: job.id, at: timestamp });
    return this.toPublic(job);
  }

  async run(jobId: string): Promise<PublicExportJob & { downloadToken?: string }> {
    const job = this.requireJob(jobId);
    if (job.status === "RUNNING") {
      throw new MemoryBookExportError("ALREADY_RUNNING", "This export is already running.", 409);
    }
    if (job.status === "READY" && job.pdfBytes && job.downloadTokenHash) {
      return this.toPublic(job);
    }
    job.status = "RUNNING";
    job.progress = 10;
    job.failure = null;
    job.updatedAt = now();
    try {
      job.progress = 35;
      const preview = await previewExport(job.snapshot, job.profile);
      if (!preview.pageCountMatches || preview.pageCount !== job.snapshot.pages.length) {
        throw new MemoryBookExportError(
          "PREVIEW_FAILED",
          "Page count does not match the published snapshot.",
          422
        );
      }
      job.preview = preview;
      job.progress = 60;
      if (this.renderOverride) {
        const hook = this.renderOverride;
        this.renderOverride = null;
        await hook();
      }
      const rendered = await renderMemoryBookPdf(job.snapshot, {
        profile: job.profile,
        orientation: job.orientation,
      });
      if (rendered.pageCount !== job.snapshot.pages.length) {
        throw new MemoryBookExportError(
          "PREVIEW_FAILED",
          "PDF page count does not match the published snapshot.",
          422
        );
      }
      job.preview = { ...preview, clippedPageIds: rendered.clippedPageIds, pageCount: rendered.pageCount };
      const issued = createDownloadToken();
      job.pdfBytes = rendered.bytes;
      job.downloadTokenHash = issued.hash;
      job.status = "READY";
      job.progress = 100;
      job.failure = null;
      job.updatedAt = now();
      this.pushEvent({ type: "export_ready", publicId: job.publicId, jobId: job.id, at: job.updatedAt });
      return { ...this.toPublic(job), downloadToken: issued.token };
    } catch (error) {
      job.status = "FAILED";
      job.pdfBytes = null;
      job.downloadTokenHash = null;
      job.failure = failureMessage(error);
      job.updatedAt = now();
      this.pushEvent({ type: "export_failed", publicId: job.publicId, jobId: job.id, at: job.updatedAt });
      if (error instanceof MemoryBookExportError) throw error;
      throw new MemoryBookExportError("RENDER_FAILED", job.failure, 422);
    }
  }

  async queueAndRun(input: {
    publicId: string;
    profile: ExportProfileName;
    orientation?: PageOrientation;
    actor?: ExportActor;
  }): Promise<PublicExportJob & { downloadToken?: string }> {
    const queued = this.queue(input);
    try {
      return await this.run(queued.id);
    } catch (error) {
      if (error instanceof MemoryBookExportError) error.jobId = queued.id;
      throw error;
    }
  }

  async retry(jobId: string, actor: ExportActor = {}): Promise<PublicExportJob & { downloadToken?: string }> {
    const job = this.requireJob(jobId);
    const row = this.requireBook(job.publicId);
    this.authorize(row.book, actor);
    if (job.status === "RUNNING") {
      throw new MemoryBookExportError("ALREADY_RUNNING", "This export is already running.", 409);
    }
    if (job.status !== "FAILED") {
      throw new MemoryBookExportError("NOT_FAILED", "Only a failed export can be retried.", 409);
    }
    if (job.attempt >= MAX_ATTEMPTS) {
      throw new MemoryBookExportError("RETRY_EXHAUSTED", "This export has already been retried once.", 409);
    }
    job.attempt += 1;
    job.status = "QUEUED";
    job.progress = 0;
    job.failure = null;
    job.updatedAt = now();
    this.pushEvent({ type: "export_retried", publicId: job.publicId, jobId: job.id, at: job.updatedAt });
    return this.run(job.id);
  }

  download(input: { jobId: string; token: string | null; actor?: ExportActor }): DownloadResult {
    const job = this.requireJob(input.jobId);
    const row = this.requireBook(job.publicId);
    try {
      this.authorize(row.book, input.actor ?? {});
    } catch (error) {
      this.pushEvent({
        type: "download_denied",
        publicId: job.publicId,
        jobId: job.id,
        at: now(),
        reason: "access",
      });
      throw error;
    }
    if (!downloadTokenMatches(input.token, job.downloadTokenHash)) {
      this.pushEvent({
        type: "download_denied",
        publicId: job.publicId,
        jobId: job.id,
        at: now(),
        reason: "token",
      });
      throw new MemoryBookExportError("TOKEN_INVALID", "Download token is missing or invalid.", 401);
    }
    if (job.status !== "READY" || !job.pdfBytes) {
      this.pushEvent({
        type: "download_denied",
        publicId: job.publicId,
        jobId: job.id,
        at: now(),
        reason: "not_ready",
      });
      throw new MemoryBookExportError("EXPORT_NOT_READY", "This export is not ready to download.", 409);
    }
    this.pushEvent({ type: "download_granted", publicId: job.publicId, jobId: job.id, at: now() });
    return {
      bytes: new Uint8Array(job.pdfBytes),
      filename: `memorybook-${job.publicId}-${job.profile.toLowerCase()}.pdf`,
      revisionId: job.revisionId,
      profile: job.profile,
      publicId: job.publicId,
    };
  }

  private authorize(book: MemoryBookRecord, actor: ExportActor): void {
    assertMemoryBookAccess(book.accessPolicyJson, actor.presented ?? {}, {
      organizerAuthorized: actor.organizerAuthorized === true,
    });
  }

  private requireBook(publicId: string): StoredBook {
    let id = publicId;
    try {
      id = assertMemoryBookPublicId(publicId);
    } catch {
      throw new MemoryBookExportError("NOT_FOUND", "MemoryBook was not found.", 404);
    }
    const row = this.books.get(id);
    if (!row) throw new MemoryBookExportError("NOT_FOUND", "MemoryBook was not found.", 404);
    return row;
  }

  private requireJob(jobId: string): StoredJob {
    const job = this.jobs.get(jobId);
    if (!job) throw new MemoryBookExportError("NOT_FOUND", "Export job was not found.", 404);
    return job;
  }

  private toPublic(job: StoredJob): PublicExportJob {
    return {
      id: job.id,
      bookId: job.bookId,
      publicId: job.publicId,
      revisionId: job.revisionId,
      profile: job.profile,
      orientation: job.orientation,
      status: job.status,
      progress: job.progress,
      attempt: job.attempt,
      failure: job.failure,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      preview: job.preview ? structuredClone(job.preview) : null,
    };
  }

  private pushEvent(event: RecordedExportEvent): void {
    this.events.push(event);
    if (this.events.length > MAX_EVENTS) {
      this.events.splice(0, this.events.length - MAX_EVENTS);
    }
  }
}

function now(): string {
  return new Date().toISOString();
}

function failureMessage(error: unknown): string {
  if (error instanceof MemoryBookExportError) return error.message;
  if (error instanceof Error && error.message && error.message.length <= 180 && !error.message.includes("\n")) {
    return error.message;
  }
  return "MemoryBook PDF failed.";
}

export const memoryBookExports = new MemoryBookExportStore();
