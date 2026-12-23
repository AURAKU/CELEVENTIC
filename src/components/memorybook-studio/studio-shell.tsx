"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { FittedBook } from "@/components/memorybook-reader/page-surface";
import { MemorybookReader } from "@/components/memorybook-reader/memorybook-reader";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { Inspector } from "@/components/memorybook-studio/inspector";
import { StudioExportBar } from "@/components/memorybook-studio/studio-export-bar";
import { ThumbnailRail } from "@/components/memorybook-studio/thumbnail-rail";
import { useMemorybookEditor } from "@/components/memorybook-studio/use-editor";
import { AudioProvider } from "@/components/memorybook-reader/audio-session";
import {
  addPage,
  buildSpreads,
  memoryMediaSrc,
  pageNumberMap,
  sortedPages,
  tableOfContents,
  type PageType,
} from "@/lib/memorybook-templates";

export function StudioShell({ bookId, eventId }: { bookId: string; eventId: string }) {
  const copy = useMemorybookCopy();
  const editor = useMemorybookEditor(bookId, eventId);
  const [password, setPassword] = useState("");
  const doc = editor.doc;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select")) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) editor.redo();
        else editor.undo();
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        editor.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor.undo, editor.redo]);

  const pages = useMemo(() => (doc ? sortedPages(doc) : []), [doc]);
  const selected = pages.find((page) => page.id === editor.selectedPageId) ?? pages[0] ?? null;
  const block = selected?.blocksJson.find((item) => item.id === editor.selectedBlockId) ?? null;
  const numbers = useMemo(() => (doc ? pageNumberMap(doc) : {}), [doc]);
  const toc = useMemo(() => (doc ? tableOfContents(doc) : []), [doc]);
  const spread = doc && selected ? buildSpreads(pages).find((item) => item.pages.some((page) => page.id === selected.id)) : undefined;
  const shown = editor.view === "spread" && spread ? spread.pages : selected ? [selected] : [];

  if (editor.phase === "loading") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#efeae2] px-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#0B8A83]">Celeventic · MemoryBook</p>
        <p className="mt-3 text-sm text-slate-600">{copy("studio.loading")}</p>
      </div>
    );
  }
  if (editor.phase === "missing" || !doc) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#efeae2] px-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#0B8A83]">Celeventic · MemoryBook</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900">{copy("studio.missing")}</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">{copy("studio.missingBody")}</p>
        <Link
          href="/studio/memorybook"
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white hover:bg-[#097068]"
        >
          {copy("studio.back")}
        </Link>
      </div>
    );
  }

  const status =
    editor.saveStatus === "saving"
      ? copy("studio.saving")
      : editor.saveStatus === "error"
        ? copy("studio.saveError")
        : editor.persistence === "device"
          ? copy("studio.savedDevice")
          : editor.saveStatus === "saved"
            ? copy("studio.saved")
            : copy("studio.save");

  return (
    <AudioProvider doc={doc} previewUrls={editor.previews}>
      <div className="flex h-dvh flex-col bg-[#efeae2] text-slate-900">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-300 bg-[#f7f4ef] px-3 py-2">
          <Link href="/studio/memorybook" className="text-xs uppercase tracking-[0.14em] text-slate-500">
            {copy("studio.back")}
          </Link>
          <input
            aria-label={copy("studio.title")}
            value={doc.title}
            onChange={(event) => editor.apply((current) => ({ ...current, title: event.target.value }), "coalesce")}
            className="min-w-0 flex-1 bg-transparent text-lg"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          />
          <ToolbarButton label={copy("studio.undo")} disabled={!editor.canUndo} onClick={editor.undo}>{copy("studio.undo")}</ToolbarButton>
          <ToolbarButton label={copy("studio.redo")} disabled={!editor.canRedo} onClick={editor.redo}>{copy("studio.redo")}</ToolbarButton>
          <ToolbarButton label={copy("studio.single")} pressed={editor.view === "single"} onClick={() => editor.setView("single")}>{copy("studio.single")}</ToolbarButton>
          <ToolbarButton label={copy("studio.spread")} pressed={editor.view === "spread"} onClick={() => editor.setView("spread")}>{copy("studio.spread")}</ToolbarButton>
          <ToolbarButton label={copy("studio.preview")} onClick={() => editor.setPreview(true)}>{copy("studio.preview")}</ToolbarButton>
          <ToolbarButton label={copy("studio.save")} onClick={editor.saveNow}>{status}</ToolbarButton>
          <ToolbarButton label={copy("studio.earlierVersion")} onClick={() => void editor.stepHistory("undo")}>{copy("studio.earlierVersion")}</ToolbarButton>
          <ToolbarButton label={copy("studio.laterVersion")} onClick={() => void editor.stepHistory("redo")}>{copy("studio.laterVersion")}</ToolbarButton>
          <ToolbarButton label={copy("studio.restorePublished")} onClick={() => void editor.restorePublished()}>{copy("studio.restorePublished")}</ToolbarButton>
          <ToolbarButton label={copy("studio.publish")} onClick={() => void editor.publishNow()}>
            {editor.publishing ? copy("studio.publishing") : copy("studio.publish")}
          </ToolbarButton>
          <a className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#0B6E68] underline-offset-2 hover:underline" href={`/memorybook/${doc.publicId}`}>
            {copy("studio.openGuest")}
          </a>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 text-xs">
          <label>
            {copy("studio.access")}
            <select
              className="ml-2 border border-slate-300 bg-white px-2 py-1"
              value={["PUBLIC", "FAMILY", "PASSWORD", "ADMISSION"].includes(editor.accessMode) ? editor.accessMode : "FAMILY"}
              onChange={(event) => {
                const mode = event.target.value as "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION";
                void editor.saveAccess(mode, password);
              }}
            >
              <option value="PUBLIC">{copy("studio.accessPublic")}</option>
              <option value="FAMILY">{copy("studio.accessFamily")}</option>
              <option value="PASSWORD">{copy("studio.accessPassword")}</option>
              <option value="ADMISSION">{copy("studio.accessAdmission")}</option>
            </select>
          </label>
          <label>
            {copy("studio.password")}
            <input
              type="password"
              autoComplete="new-password"
              className="ml-2 border border-slate-300 px-2 py-1"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {editor.actionError ? (
            <p className="text-red-800">
              {editor.actionError === "device"
                ? copy("studio.apiNote")
                : editor.actionError === "publish"
                  ? copy("studio.publishError")
                  : editor.actionError === "restore"
                    ? copy("studio.restoreError")
                    : copy("studio.saveError")}
            </p>
          ) : null}
        </div>
        <StudioExportBar
          publicId={doc.publicId}
          draft={doc.id.startsWith("draft-") || doc.publicId.startsWith("draft-")}
          password={password}
        />
        {editor.contributions.length ? (
          <section className="max-h-36 space-y-2 overflow-auto border-b border-slate-200 bg-[#f7f4ef] px-3 py-2" aria-label={copy("studio.tributes")}>
            <h2 className="text-xs uppercase tracking-[0.14em] text-slate-500">{copy("studio.tributes")}</h2>
            <p className="text-xs text-slate-600">{copy("studio.tributeWaiting")}</p>
            {editor.contributions.map((tribute) => (
              <div key={tribute.id} className="flex flex-wrap items-center gap-2 text-sm">
                <p className="min-w-0 flex-1">{tribute.text || tribute.kind}</p>
                <span className="text-xs uppercase tracking-wide text-slate-500">{tribute.status}</span>
                {tribute.status === "PENDING" || tribute.status === "REVISION_REQUESTED" ? (
                  <>
                    <button type="button" className="min-h-9 border border-slate-300 bg-white px-2 text-xs" onClick={() => void editor.reviewTribute(tribute.id, "APPROVED")}>{copy("studio.approve")}</button>
                    <button type="button" className="min-h-9 border border-slate-300 bg-white px-2 text-xs" onClick={() => void editor.reviewTribute(tribute.id, "REJECTED")}>{copy("studio.reject")}</button>
                  </>
                ) : null}
              </div>
            ))}
          </section>
        ) : null}
        {doc.publicId && !doc.publicId.startsWith("draft-") && !doc.id.startsWith("draft-") ? (
          <section className="max-h-40 space-y-2 overflow-auto border-b border-slate-200 bg-white px-3 py-2" aria-label={copy("studio.mediaLibrary")}>
            <h2 className="text-xs uppercase tracking-[0.14em] text-slate-500">{copy("studio.mediaLibrary")}</h2>
            {editor.mediaListError ? (
              <p className="text-sm text-red-800" role="alert">
                {copy("studio.mediaListError")}
              </p>
            ) : editor.mediaListReady && editor.mediaItems.length === 0 ? (
              <p className="text-sm text-slate-600">{editor.mediaTotal > 0 ? copy("studio.emptyMediaPage") : copy("studio.noMediaYet")}</p>
            ) : editor.mediaItems.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {editor.mediaItems.map((item) => {
                  const thumb = item.kind === "IMAGE" ? memoryMediaSrc(item.storageKey, "thumb") : null;
                  return (
                    <li key={item.id} className="flex min-h-10 items-center gap-2 text-sm">
                      {thumb ? <img src={thumb} alt="" className="h-10 w-10 object-cover" /> : null}
                      <span>{item.caption || item.kind}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {editor.mediaListReady && !editor.mediaListError && editor.mediaPages > 1 ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                  disabled={editor.mediaPage <= 1}
                  onClick={() => editor.setMediaPage((current) => Math.max(1, current - 1))}
                >
                  {copy("studio.previous")}
                </button>
                <button
                  type="button"
                  className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                  disabled={editor.mediaPage >= editor.mediaPages}
                  onClick={() => editor.setMediaPage((current) => current + 1)}
                >
                  {copy("studio.next")}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
        {doc.publicId && !doc.publicId.startsWith("draft-") && !doc.id.startsWith("draft-") ? (
          <section className="max-h-40 space-y-2 overflow-auto border-b border-slate-200 bg-white px-3 py-2" aria-label={copy("studio.versions")}>
            <h2 className="text-xs uppercase tracking-[0.14em] text-slate-500">{copy("studio.versions")}</h2>
            {editor.revisionListError ? (
              <p className="text-sm text-red-800" role="alert">
                {copy("studio.revisionListError")}
              </p>
            ) : editor.revisionListReady && editor.revisions.length === 0 ? (
              <p className="text-sm text-slate-600">{editor.revisionTotal > 0 ? copy("studio.emptyRevisionPage") : copy("studio.noRevisionsYet")}</p>
            ) : editor.revisions.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {editor.revisions.map((revision) => (
                  <li key={revision.id} className="flex min-h-10 items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1">
                      {copy("studio.versionLabel", { n: revision.number })}
                      {revision.publishedAt ? <span className="ml-2 text-xs text-slate-500">{revision.publishedAt}</span> : null}
                    </span>
                    <button
                      type="button"
                      className="min-h-10 border border-slate-300 bg-white px-2 text-xs disabled:opacity-60"
                      disabled={editor.restoringId !== null}
                      onClick={() => void editor.restoreRevision(revision.id)}
                    >
                      {copy("studio.restoreVersion")}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {editor.revisionListReady && !editor.revisionListError && editor.revisionPages > 1 ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                  disabled={editor.revisionPage <= 1}
                  onClick={() => editor.setRevisionPage((current) => Math.max(1, current - 1))}
                >
                  {copy("studio.previous")}
                </button>
                <button
                  type="button"
                  className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                  disabled={editor.revisionPage >= editor.revisionPages}
                  onClick={() => editor.setRevisionPage((current) => current + 1)}
                >
                  {copy("studio.next")}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}
        {editor.persistence === "device" ? <p className="bg-amber-50 px-3 py-1 text-xs text-amber-900">{copy("studio.apiNote")}</p> : null}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <ThumbnailRail
            doc={doc}
            selectedPageId={selected?.id ?? null}
            onSelect={editor.selectPage}
            onApply={(recipe) => editor.apply(recipe)}
            onAdd={(pageType: PageType) => editor.apply((current) => addPage(current, pageType, selected?.id ?? null))}
          />
          <main className="min-h-[50vh] min-w-0 flex-1">
            <FittedBook
              doc={doc}
              pages={shown}
              pageNumbers={numbers}
              toc={toc}
              imageLoadingFor={() => "display"}
              mountVideoPageId={selected?.id ?? null}
              authoring
              selectedBlockId={editor.selectedBlockId}
              previewUrls={editor.previews}
              onSelectPage={editor.selectPage}
              onSelectBlock={editor.selectBlock}
              onMeasureOverflow={editor.reportOverflow}
            />
          </main>
          <Inspector
            doc={doc}
            page={selected}
            block={block}
            overflow={Boolean(selected && editor.overflow[selected.id])}
            pendingFile={block?.mediaId ? editor.takeFile(block.mediaId) : undefined}
            onApply={editor.apply}
            onHoldFile={editor.holdFile}
            onMediaStored={editor.noteMediaStored}
          />
        </div>
        {editor.preview ? (
          <div className="fixed inset-0 z-50 flex flex-col bg-black">
            <div className="flex justify-end p-2">
              <button type="button" className="min-h-10 border border-white/30 px-3 text-sm text-white" onClick={() => editor.setPreview(false)}>
                {copy("studio.closePreview")}
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <MemorybookReader doc={doc} publicId={doc.publicId} previewUrls={editor.previews} />
            </div>
          </div>
        ) : null}
      </div>
    </AudioProvider>
  );
}

function ToolbarButton({
  label,
  children,
  disabled,
  pressed,
  onClick,
}: {
  label: string;
  children: ReactNode;
  disabled?: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className="inline-flex min-h-11 items-center border border-slate-300 bg-white px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/35 disabled:opacity-40">
      {children}
    </button>
  );
}
