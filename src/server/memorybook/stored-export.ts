import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  assertMemoryBookAccess,
  downloadTokenMatches,
  type AccessPresentation,
} from "@/server/memorybook-export/access";
import { MemoryBookExportError } from "@/server/memorybook-export/errors";
import { renderMemoryBookPdf } from "@/server/memorybook-export/pdf";
import { snapshotFromPublishedDocument } from "@/server/memorybook-export/published-document";
import { memoryBookExports } from "@/server/memorybook-export/store";
import type { ExportProfileName } from "@/server/memorybook-export/types";
import { readPublishedSnapshot } from "./document";
import { readAccessPolicy } from "./policy";

const EXPORT_DIR = path.join(process.cwd(), "var", "memorybook-exports");

function exportPath(jobId: string): string {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(jobId)) {
    throw new MemoryBookExportError("NOT_FOUND", "Export job was not found.", 404);
  }
  const root = path.resolve(EXPORT_DIR);
  const file = path.resolve(root, `${jobId}.pdf`);
  if (!file.startsWith(root + path.sep)) {
    throw new MemoryBookExportError("NOT_FOUND", "Export job was not found.", 404);
  }
  return file;
}

/**
 * Copy a READY in-process export onto disk and into MemoryBookExportJob.
 * Returns false when the book row is not in this database. The in-process PDF still exists.
 */
export async function persistReadyExport(jobId: string): Promise<boolean> {
  const archive = memoryBookExports.readyArchive(jobId);
  if (!archive) return false;
  await mkdir(EXPORT_DIR, { recursive: true });
  const file = exportPath(jobId);
  await writeFile(file, archive.bytes);
  try {
    await prisma.memoryBookExportJob.upsert({
      where: { id: jobId },
      create: {
        id: jobId,
        bookId: archive.bookId,
        revisionId: archive.revisionId,
        profile: archive.profile,
        orientation: archive.orientation === "landscape" ? "LANDSCAPE" : "PORTRAIT",
        status: "READY",
        progress: 100,
        attempt: 1,
        downloadTokenHash: archive.downloadTokenHash,
      },
      update: {
        status: "READY",
        progress: 100,
        failure: null,
        downloadTokenHash: archive.downloadTokenHash,
      },
    });
  } catch (error) {
    await rm(file, { force: true });
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2003" || error.code === "P2021")) {
      return false;
    }
    throw error;
  }
  return true;
}

/**
 * Render a QUEUED database export into the same PDF file the download route reads.
 * The download token hash already on the row is left unchanged.
 */
export async function renderQueuedExport(jobId: string): Promise<void> {
  const job = await prisma.memoryBookExportJob.findUnique({
    where: { id: jobId },
    include: { book: true },
  });
  if (!job) throw new MemoryBookExportError("NOT_FOUND", "Export job was not found.", 404);
  if (job.status === "READY") return;
  if (job.status !== "QUEUED") {
    throw new MemoryBookExportError("EXPORT_NOT_READY", "This export is not ready to download.", 409);
  }
  const revision = await prisma.memoryBookRevision.findFirst({
    where: { id: job.revisionId, bookId: job.bookId, immutable: true },
  });
  if (!revision) throw new MemoryBookExportError("INVALID_SNAPSHOT", "Published snapshot is missing.", 422);
  await prisma.memoryBookExportJob.update({
    where: { id: job.id },
    data: { status: "RUNNING", progress: 10, attempt: job.attempt + 1, failure: null },
  });
  try {
    const published = readPublishedSnapshot(revision.snapshotJson);
    const snapshot = snapshotFromPublishedDocument(published, { revisionId: revision.id });
    const rendered = await renderMemoryBookPdf(snapshot, {
      profile: job.profile,
      orientation: job.orientation === "LANDSCAPE" ? "landscape" : "portrait",
    });
    await mkdir(EXPORT_DIR, { recursive: true });
    await writeFile(exportPath(job.id), rendered.bytes);
    await prisma.memoryBookExportJob.update({
      where: { id: job.id },
      data: { status: "READY", progress: 100, failure: null },
    });
  } catch (error) {
    await rm(exportPath(job.id), { force: true }).catch(() => undefined);
    await prisma.memoryBookExportJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        failure: error instanceof Error ? error.message.slice(0, 400) : "Export failed",
      },
    });
    throw error;
  }
}

export async function readStoredExport(input: {
  jobId: string;
  token: string | null;
  presented?: AccessPresentation;
}): Promise<{ bytes: Uint8Array; filename: string; revisionId: string; profile: ExportProfileName } | null> {
  const job = await prisma.memoryBookExportJob.findUnique({
    where: { id: input.jobId },
    include: { book: true },
  });
  if (!job) return null;
  if (job.status !== "READY") {
    throw new MemoryBookExportError("EXPORT_NOT_READY", "This export is not ready to download.", 409);
  }
  const event = await prisma.event.findUnique({
    where: { id: job.book.eventId },
    select: { organizerId: true },
  });
  let organizerAuthorized = false;
  try {
    const session = await getServerSession(authOptions);
    organizerAuthorized = Boolean(session?.user?.id && session.user.id === event?.organizerId);
  } catch {
    organizerAuthorized = false;
  }
  assertMemoryBookAccess(readAccessPolicy(job.book.accessPolicyJson), input.presented ?? {}, {
    organizerAuthorized,
  });
  if (!downloadTokenMatches(input.token, job.downloadTokenHash)) {
    throw new MemoryBookExportError("TOKEN_INVALID", "Download token is missing or invalid.", 401);
  }
  const bytes = new Uint8Array(await readFile(exportPath(job.id)));
  if (bytes.length < 5 || String.fromCharCode(...bytes.subarray(0, 5)) !== "%PDF-") {
    throw new MemoryBookExportError("EXPORT_FAILED", "Stored MemoryBook PDF is not a PDF.", 500);
  }
  return {
    bytes,
    filename: `memorybook-${job.book.publicId}-${job.profile.toLowerCase()}.pdf`,
    revisionId: job.revisionId,
    profile: job.profile,
  };
}
