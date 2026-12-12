"use client";

import { useEffect, useState } from "react";

type Block = { id: string; kind: string; text?: string; mediaId?: string };
type Page = {
  id: string;
  chapterId: string | null;
  sortOrder: number;
  pageType: string;
  layoutJson: Record<string, unknown>;
  blocksJson: Block[];
};
type DocumentState = {
  title: string;
  format: "PORTRAIT" | "LANDSCAPE";
  widthMm: number;
  heightMm: number;
  readingExperience: string;
  designTokens: Record<string, unknown>;
  chapters: { id: string; title: string; sortOrder: number }[];
  pages: Page[];
};

const PAGE_CHOICES = ["DEDICATION", "BIOGRAPHY", "GALLERY", "PROGRAMME", "CUSTOM", "CLOSING"] as const;

export function MemoryBookStudioEditor({ publicId }: { publicId: string }) {
  const [documentState, setDocumentState] = useState<DocumentState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const response = await fetch(`/api/funeral-memorybook/${encodeURIComponent(publicId)}?view=draft`);
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "Could not open this book");
      return;
    }
    const next = body.data?.document as DocumentState | undefined;
    if (!next) {
      setError("This book has no draft");
      return;
    }
    setDocumentState(next);
    setSelectedId((current) => current ?? next.pages[0]?.id ?? null);
    setError("");
  }

  useEffect(() => {
    void refresh();
    // Load once for this book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicId]);

  async function operate(operation: unknown) {
    if (!documentState) return;
    setSaving(true);
    setError("");
    const response = await fetch(`/api/funeral-memorybook/${encodeURIComponent(publicId)}/document`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(operation),
    });
    const body = await response.json();
    setSaving(false);
    if (!response.ok) {
      setError(body.error || "Save failed");
      return;
    }
    const next = body.data?.document as DocumentState | undefined;
    if (next) setDocumentState(next);
  }

  const selected = documentState?.pages.find((page) => page.id === selectedId) ?? null;
  const selectedText = selected?.blocksJson.find((block) => block.kind === "text")?.text ?? "";

  function pageText(page: Page, text: string): Page {
    const blocks = page.blocksJson.some((block) => block.kind === "text")
      ? page.blocksJson.map((block) => (block.kind === "text" ? { ...block, text } : block))
      : [...page.blocksJson, { id: `text-${page.id}`, kind: "text", text }];
    return { ...page, blocksJson: blocks };
  }

  if (!documentState) {
    return <p className="p-6 text-sm text-slate-600">{error || "Opening the book…"}</p>;
  }

  return (
    <div className="grid min-h-screen gap-4 bg-[#f6f1e8] p-4 md:grid-cols-[220px_1fr]">
      <aside className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pages</p>
        {documentState.pages.map((page, index) => (
          <button
            key={page.id}
            type="button"
            className={`block w-full rounded border px-2 py-2 text-left text-sm ${
              page.id === selectedId ? "border-slate-900 bg-white" : "border-transparent bg-white/70"
            }`}
            onClick={() => setSelectedId(page.id)}
          >
            {index + 1}. {page.pageType}
          </button>
        ))}
        <label className="block text-xs text-slate-600">
          Add page
          <select
            className="mt-1 w-full rounded border bg-white px-2 py-1 text-sm"
            defaultValue=""
            onChange={(event) => {
              const pageType = event.target.value;
              event.target.value = "";
              if (!pageType) return;
              void operate({
                type: "createPage",
                chapterId: documentState.chapters[0]?.id ?? null,
                pageType,
                blocksJson: [],
              });
            }}
          >
            <option value="">Choose</option>
            {PAGE_CHOICES.map((pageType) => (
              <option key={pageType} value={pageType}>
                {pageType}
              </option>
            ))}
          </select>
        </label>
      </aside>
      <main className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded border px-3 py-1 text-sm" disabled={saving} onClick={() => void operate({ type: "undo" })}>
            Undo
          </button>
          <button type="button" className="rounded border px-3 py-1 text-sm" disabled={saving} onClick={() => void operate({ type: "redo" })}>
            Redo
          </button>
          {selected ? (
            <>
              <button
                type="button"
                className="rounded border px-3 py-1 text-sm"
                onClick={() => {
                  const ids = documentState.pages.map((page) => page.id);
                  const index = ids.indexOf(selected.id);
                  if (index <= 0) return;
                  [ids[index - 1], ids[index]] = [ids[index], ids[index - 1]];
                  void operate({ type: "reorder", pageIds: ids });
                }}
              >
                Move earlier
              </button>
              <button
                type="button"
                className="rounded border px-3 py-1 text-sm"
                onClick={() => void operate({ type: "duplicate", pageId: selected.id })}
              >
                Duplicate
              </button>
            </>
          ) : null}
        </div>
        <label className="mt-4 block text-sm">
          Title
          <input
            className="mt-1 w-full rounded border px-3 py-2"
            value={documentState.title}
            onChange={(event) => setDocumentState({ ...documentState, title: event.target.value })}
            onBlur={() => void operate({ type: "autosave", document: documentState })}
          />
        </label>
        {selected ? (
          <label className="mt-4 block text-sm">
            Page text
            <textarea
              className="mt-1 min-h-40 w-full rounded border px-3 py-2"
              value={selectedText}
              onChange={(event) => {
                const text = event.target.value;
                setDocumentState({
                  ...documentState,
                  pages: documentState.pages.map((page) => (page.id === selected.id ? pageText(page, text) : page)),
                });
              }}
              onBlur={() => void operate({ type: "autosave", document: documentState })}
            />
          </label>
        ) : null}
        <label className="mt-4 block text-sm">
          Upload a photograph
          <input
            className="mt-1 block text-sm"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const body = new FormData();
              body.set("file", file);
              setSaving(true);
              const response = await fetch(`/api/funeral-memorybook/${encodeURIComponent(publicId)}/media`, {
                method: "POST",
                body,
              });
              setSaving(false);
              if (!response.ok) {
                const payload = await response.json().catch(() => ({}));
                setError(payload.error || "Upload failed");
                return;
              }
              setError("");
            }}
          />
        </label>
        <p className="mt-3 text-xs text-slate-500">
          {documentState.format} · {documentState.widthMm}×{documentState.heightMm} mm
          {saving ? " · Saving" : ""}
        </p>
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      </main>
    </div>
  );
}
