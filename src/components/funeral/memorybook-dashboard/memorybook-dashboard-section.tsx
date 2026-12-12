"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { memoryBookPublicPath } from "@/lib/memorybook-qr";
import { MEMORYBOOK_DOCUMENT_API, MEMORYBOOK_EXPORT_API, accessPolicyBody, reviewContributionBody } from "./paths";
import type {
  MemoryBookAccessMode,
  MemoryBookContributorStatus,
  MemoryBookDashboardEvent,
  MemoryBookDashboardExportJob,
  MemoryBookDashboardMedia,
  MemoryBookDashboardSectionProps,
} from "./types";

type PreviewReport = {
  pageCount: number;
  snapshotPageCount: number;
  pageCountMatches: boolean;
  overflowPageIds: string[];
  missingAssets: Array<{ pageId: string; blockId: string; reason: string }>;
  excluded: Array<{ pageId: string; blockId: string; kind: string; staticFallback: boolean }>;
  profile: string;
  imageMaxEdgePx: number;
};

const ACCESS_MODES: MemoryBookAccessMode[] = ["PUBLIC", "FAMILY", "PASSWORD", "ADMISSION"];

export function MemoryBookDashboardSection(props: MemoryBookDashboardSectionProps) {
  if (props.eventType !== "FUNERAL") {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-800">
        <h2 className="font-display text-xl text-slate-900">MemoryBook</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          MemoryBook is available for funeral events only.
        </p>
      </section>
    );
  }
  return <FuneralMemoryBookDashboard {...props} />;
}

function FuneralMemoryBookDashboard({
  publicId,
  title,
  eventTitle,
  format,
  widthMm,
  heightMm,
  overview,
  chapters,
  media,
  contributors,
  accessMode,
  publishedRevisionId,
  revisions,
  exports,
  recordedEvents,
}: MemoryBookDashboardSectionProps) {
  const [jobs, setJobs] = useState<MemoryBookDashboardExportJob[]>(exports ?? []);
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const [liveEvents, setLiveEvents] = useState<MemoryBookDashboardEvent[] | null>(null);
  const [people, setPeople] = useState(contributors);
  const [mode, setMode] = useState<MemoryBookAccessMode>(accessMode);
  const [secret, setSecret] = useState("");
  const [publishedId, setPublishedId] = useState(publishedRevisionId);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewReport | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  let bookPath = "";
  try {
    bookPath = memoryBookPublicPath(publicId);
  } catch {
    bookPath = "";
  }

  useEffect(() => {
    if (!bookPath) return;
    let cancelled = false;
    async function load() {
      const response = await fetch(`${MEMORYBOOK_EXPORT_API.collection}?publicId=${encodeURIComponent(publicId)}`, {
        credentials: "same-origin",
      });
      if (!response.ok) {
        if (!cancelled) setLiveEvents(null);
        return;
      }
      const body = (await response.json()) as { jobs?: unknown; events?: unknown };
      if (cancelled) return;
      if (Array.isArray(body.jobs)) setJobs(body.jobs.filter(isExportJob));
      if (Array.isArray(body.events)) setLiveEvents(body.events.filter(isRecordedEvent));
    }
    load().catch(() => {
      if (!cancelled) setLiveEvents(null);
    });
    return () => {
      cancelled = true;
    };
  }, [bookPath, publicId, refreshKey]);

  const chapterPages = chapters.reduce((sum, chapter) => sum + (Number.isFinite(chapter.pageCount) ? chapter.pageCount : 0), 0);
  const events = liveEvents ?? recordedEvents ?? null;

  async function run(label: string, path: string, init: RequestInit, onOk?: (body: unknown) => void) {
    setBusy(label);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(path, { ...init, credentials: "same-origin" });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = body && typeof body === "object" && "message" in body ? String(body.message) : `Request failed (${response.status}).`;
        setError(`${label} failed at ${path}. ${detail}`);
        return;
      }
      onOk?.(body);
      setMessage(`${label} completed.`);
      setRefreshKey((value) => value + 1);
    } catch {
      setError(`${label} could not reach ${path}.`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-stone-50 p-4 text-slate-800 sm:p-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">FuneralOS MemoryBook</p>
        <h2 className="font-display text-2xl text-slate-900">{title}</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
          {overview || eventTitle || "Published memorial book for this funeral."} The public id stays the same when a new revision is published.
        </p>
      </header>

      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {message ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}

      <Panel title="Project">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Event" value={eventTitle || "Funeral"} />
          <Fact label="Format" value={`${format} · ${widthMm} × ${heightMm} mm`} />
          <Fact label="Public id" value={publicId} />
          <Fact label="Published revision" value={publishedId || "Not published"} />
          <Fact label="Public URL" value={bookPath || "Invalid public id"} />
        </dl>
      </Panel>

      <Panel title="Chapters" meta={chapters.length === 0 ? undefined : `${chapters.length} chapters · ${chapterPages} pages`}>
        {chapters.length === 0 ? (
          <Empty>No chapters in this MemoryBook yet.</Empty>
        ) : (
          <ul className="divide-y divide-slate-200">
            {chapters.map((chapter) => (
              <li key={chapter.id} className="flex items-center justify-between py-2 text-sm">
                <span>{chapter.title}</span>
                <span className="text-slate-500">{chapter.pageCount} pages</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Media">
        {media.length === 0 ? (
          <Empty>No media has been added.</Empty>
        ) : (
          <ul className="space-y-2">
            {media.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                <span>{item.label}</span>
                <Badge variant={pdfInclusion(item) === "Included" ? "success" : "outline"}>{pdfInclusion(item)}</Badge>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Video, music, and animation are left out of the PDF. A video page prints a poster, caption, or transcript only when the published snapshot already contains it.
        </p>
      </Panel>

      <Panel title="Contributors">
        {people.length === 0 ? (
          <Empty>No contributor submissions.</Empty>
        ) : (
          <ul className="space-y-3">
            {people.map((person) => (
              <li key={person.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{person.name}</p>
                    {person.submittedAt ? <p className="text-xs text-slate-500">{person.submittedAt}</p> : null}
                  </div>
                  <Badge variant={statusVariant(person.status)}>{person.status.replaceAll("_", " ")}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() =>
                      run(
                        "Approve",
                        MEMORYBOOK_DOCUMENT_API.document(publicId),
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(reviewContributionBody(person.id, "APPROVED", note)),
                        },
                        () => setPeople((current) => updateStatus(current, person.id, "APPROVED"))
                      )
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() =>
                      run(
                        "Reject",
                        MEMORYBOOK_DOCUMENT_API.document(publicId),
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(reviewContributionBody(person.id, "REJECTED", note)),
                        },
                        () => setPeople((current) => updateStatus(current, person.id, "REJECTED"))
                      )
                    }
                  >
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() =>
                      run(
                        "Request revision",
                        MEMORYBOOK_DOCUMENT_API.document(publicId),
                        {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(reviewContributionBody(person.id, "REVISION_REQUESTED", note)),
                        },
                        () => setPeople((current) => updateStatus(current, person.id, "REVISION_REQUESTED"))
                      )
                    }
                  >
                    Request revision
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className="mt-3 block text-xs text-slate-500">
          Note for reject or revision request
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
          />
        </label>
      </Panel>

      <Panel title="Access">
        <p className="text-sm leading-relaxed text-slate-600">
          PUBLIC does not require registration or an admission credential. FAMILY requires a signed-in family member. PASSWORD and ADMISSION are enforced on the server for the book, its media, and the PDF download.
        </p>
        <form
          className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            void run(
              "Save access",
              MEMORYBOOK_DOCUMENT_API.document(publicId),
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(accessPolicyBody(mode, secret)),
              },
              () => setSecret("")
            );
          }}
        >
          <label className="text-xs text-slate-500">
            Policy
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value as MemoryBookAccessMode)}
              className="mt-1 block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {ACCESS_MODES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          {mode === "PASSWORD" ? (
            <label className="text-xs text-slate-500">
              Password
              <input
                type="password"
                autoComplete="off"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
                className="mt-1 block rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </label>
          ) : null}
          <Button type="submit" size="sm" disabled={busy !== null}>
            Save access
          </Button>
        </form>
        {mode === "ADMISSION" ? (
          <p className="mt-2 text-xs text-slate-500">
            Admission credentials are checked on the server. They are not written into the MemoryBook URL or its QR code.
          </p>
        ) : null}
      </Panel>

      <Panel title="Publication">
        <p className="text-sm text-slate-600">
          Current published revision: {publishedId || "none"}. Public id {publicId} does not change when you publish again.
        </p>
        <Button
          type="button"
          size="sm"
          className="mt-3"
          disabled={busy !== null}
          onClick={() =>
            run("Publish", MEMORYBOOK_DOCUMENT_API.publish(publicId), { method: "POST" }, (body) => {
              if (body && typeof body === "object" && "publishedRevisionId" in body && typeof body.publishedRevisionId === "string") {
                setPublishedId(body.publishedRevisionId);
              }
            })
          }
        >
          Publish revision
        </Button>
      </Panel>

      <Panel title="QR">
        {bookPath ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* The image request encodes only the public MemoryBook URL. */}
            <img
              src={MEMORYBOOK_EXPORT_API.qr(publicId, "png")}
              alt="QR code for the public MemoryBook page"
              width={160}
              height={160}
              className="h-40 w-40 rounded-xl border border-slate-200 bg-white"
            />
            <div className="space-y-1 text-sm">
              <p className="font-medium text-slate-900">{bookPath}</p>
              <p className="text-slate-500">Poster QR payload is this URL only. It is separate from invitation QR codes and admission passes.</p>
              <a className="text-sm font-medium text-slate-800 underline" href={MEMORYBOOK_EXPORT_API.qr(publicId, "svg")}>
                Download SVG
              </a>
            </div>
          </div>
        ) : (
          <Empty>The public id cannot be encoded.</Empty>
        )}
      </Panel>

      <Panel title="Exports">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={busy !== null || !bookPath} onClick={() => void exportBook("DIGITAL")}>
            Export digital
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy !== null || !bookPath} onClick={() => void exportBook("PRINT")}>
            Export print
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy !== null || !bookPath} onClick={() => void checkPreview()}>
            Check preview
          </Button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Digital limits images to 1024 px on the long edge. Print allows 2400 px. Both profiles include every published page. A download token is kept in this browser session only.
        </p>
        {preview ? (
          <div className="mt-3 rounded-xl bg-white p-3 text-sm text-slate-700">
            <p>
              {preview.pageCount} PDF pages, snapshot pages {preview.snapshotPageCount}, match {preview.pageCountMatches ? "yes" : "no"}.
            </p>
            <p>Profile {preview.profile}, image long edge {preview.imageMaxEdgePx} px.</p>
            <p>Overflow flags: {preview.overflowPageIds.length ? preview.overflowPageIds.join(", ") : "none"}.</p>
            <p>Missing assets: {preview.missingAssets.length}.</p>
            <p>Excluded video, music, or animation blocks: {preview.excluded.length}.</p>
          </div>
        ) : null}
        {jobs.length === 0 ? (
          <Empty>No export jobs yet.</Empty>
        ) : (
          <ul className="mt-3 space-y-2">
            {jobs.map((job) => (
              <li key={job.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {job.profile} · {job.orientation} · revision {job.revisionId}
                  </span>
                  <Badge variant={job.status === "READY" ? "success" : job.status === "FAILED" ? "destructive" : "outline"}>
                    {job.status} {job.progress}%
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">Attempt {job.attempt}{job.failure ? ` · ${job.failure}` : ""}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {job.status === "FAILED" && job.attempt < 2 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() =>
                        run("Retry export", MEMORYBOOK_EXPORT_API.retry(job.id), {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: "{}",
                        }, (body) => rememberToken(body))
                      }
                    >
                      Retry once
                    </Button>
                  ) : null}
                  {tokens[job.id] ? (
                    <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => void downloadJob(job.id, tokens[job.id])}>
                      Download PDF
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Versions">
        {revisions.length === 0 ? (
          <Empty>No revisions yet.</Empty>
        ) : (
          <ul className="space-y-2">
            {revisions.map((revision) => (
              <li key={revision.id} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {revision.label}
                  {revision.createdAt ? <span className="ml-2 text-xs text-slate-500">{revision.createdAt}</span> : null}
                </span>
                {revision.published || revision.id === publishedId ? <Badge variant="success">Published</Badge> : <Badge variant="outline">Draft</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Analytics">
        <Analytics events={events} />
      </Panel>
    </section>
  );

  async function exportBook(profile: "DIGITAL" | "PRINT") {
    await run("Export", MEMORYBOOK_EXPORT_API.collection, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicId, profile }),
    }, (body) => {
      rememberToken(body);
      if (isExportJob(body)) setJobs((current) => [body, ...current.filter((job) => job.id !== body.id)]);
    });
  }

  async function checkPreview() {
    await run("Preview", MEMORYBOOK_EXPORT_API.preview, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicId, profile: "DIGITAL" }),
    }, (body) => {
      if (body && typeof body === "object" && "preview" in body && isPreview(body.preview)) setPreview(body.preview);
    });
  }

  function rememberToken(body: unknown) {
    if (!body || typeof body !== "object") return;
    const record = body as { id?: unknown; downloadToken?: unknown };
    if (typeof record.id === "string" && typeof record.downloadToken === "string") {
      setTokens((current) => ({ ...current, [record.id as string]: record.downloadToken as string }));
    }
  }

  async function downloadJob(jobId: string, token: string) {
    setBusy("Download");
    setError(null);
    try {
      const response = await fetch(MEMORYBOOK_EXPORT_API.download(jobId), {
        credentials: "same-origin",
        headers: { "x-memorybook-download-token": token },
      });
      if (!response.ok) {
        setError(`Download failed at ${MEMORYBOOK_EXPORT_API.download(jobId)}.`);
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `memorybook-${publicId}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Download could not be saved.");
    } finally {
      setBusy(null);
    }
  }
}

function Analytics({ events }: { events: MemoryBookDashboardEvent[] | null }) {
  if (!events || events.length === 0) {
    return (
      <Empty>
        No MemoryBook analytics events are recorded. Visitor and read counts are not estimated.
      </Empty>
    );
  }
  const counts = new Map<string, number>();
  for (const event of events) counts.set(event.type, (counts.get(event.type) ?? 0) + 1);
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-slate-500">
        {events.length} recorded export events. Counted only from events this export service stored. Visitor and read counts are not estimated.
      </p>
      <ul className="flex flex-wrap gap-2">
        {[...counts.entries()].map(([type, count]) => (
          <li key={type}>
            <Badge variant="outline">
              {type} {count}
            </Badge>
          </li>
        ))}
      </ul>
      <ul className="max-h-48 space-y-1 overflow-auto text-xs text-slate-600">
        {events.map((event, index) => (
          <li key={`${event.at}-${event.type}-${index}`}>
            {event.at} · {event.type}
            {event.jobId ? ` · ${event.jobId}` : ""}
            {event.reason ? ` · ${event.reason}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Panel({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white/80 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg text-slate-900">{title}</h3>
        {meta ? <p className="text-xs text-slate-500">{meta}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 break-all text-sm text-slate-900">{value}</dd>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-slate-500">{children}</p>;
}

function pdfInclusion(item: MemoryBookDashboardMedia): "Included" | "Excluded from PDF" {
  if (item.kind === "video" || item.kind === "music" || item.kind === "animation") return "Excluded from PDF";
  if (item.kind === "image") return "Included";
  return "Excluded from PDF";
}

function statusVariant(status: MemoryBookContributorStatus): "success" | "destructive" | "warning" | "outline" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "destructive";
  if (status === "REVISION_REQUESTED") return "warning";
  return "outline";
}

function updateStatus(
  people: MemoryBookDashboardSectionProps["contributors"],
  id: string,
  status: MemoryBookContributorStatus
) {
  return people.map((person) => (person.id === id ? { ...person, status } : person));
}

function isExportJob(value: unknown): value is MemoryBookDashboardExportJob {
  if (!value || typeof value !== "object") return false;
  const job = value as Partial<MemoryBookDashboardExportJob>;
  return typeof job.id === "string" && typeof job.profile === "string" && typeof job.status === "string" && typeof job.revisionId === "string";
}

function isRecordedEvent(value: unknown): value is MemoryBookDashboardEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<MemoryBookDashboardEvent>;
  return typeof event.type === "string" && typeof event.at === "string";
}

function isPreview(value: unknown): value is PreviewReport {
  if (!value || typeof value !== "object") return false;
  const preview = value as Partial<PreviewReport>;
  return typeof preview.pageCount === "number" && Array.isArray(preview.missingAssets) && Array.isArray(preview.overflowPageIds);
}
