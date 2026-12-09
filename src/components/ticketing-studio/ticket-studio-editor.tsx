"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import type { TemplateBlock } from "@/types/template-engine";
import {
  LOCKED_TICKET_FIELDS,
  TICKET_DESIGN_KIND,
  TICKET_FORMATS,
  TICKET_TEMPLATES,
  addDecoration,
  alignBlock,
  changeFormat,
  createTicketSnapshot,
  historyInit,
  historyPush,
  historyRedo,
  historyUndo,
  nudgeBlock,
  patchBlock,
  readTicketDesignDocument,
  recordVersion,
  removeBlock,
  resizeBlock,
  restackBlock,
  setCanvasBackground,
  syntheticTicketContext,
  type AlignEdge,
  type EditorSnapshot,
  type HistoryState,
  type TicketDesignDocument,
  type TicketDesignVersion,
  type TicketFormat,
  type TicketTemplateKind,
} from "@/lib/ticketing-studio/model";

const RECOVERY_KEY = "celeventic-ticket-studio-recovery";
const FONTS = ["Inter", "Playfair Display", "Cinzel", "Cormorant Garamond"];
const SAMPLE = syntheticTicketContext();

type DraftSummary = {
  id: string;
  name: string;
  updatedAt: string;
  format: TicketFormat;
  templateKind: TicketTemplateKind;
};

type RecoveryPayload = {
  draftId: string | null;
  name: string;
  snapshot: EditorSnapshot;
  versions: TicketDesignVersion[];
  updatedAt: string;
};

function documentFrom(name: string, snapshot: EditorSnapshot, versions: TicketDesignVersion[]): TicketDesignDocument {
  return readTicketDesignDocument({
    kind: TICKET_DESIGN_KIND,
    name,
    snapshot,
    versions,
    updatedAt: new Date().toISOString(),
  });
}

export function TicketStudioEditor() {
  const [history, setHistory] = useState<HistoryState>(() => historyInit(createTicketSnapshot("concert", "landscape")));
  const [versions, setVersions] = useState<TicketDesignVersion[]>([]);
  const [name, setName] = useState("Concert ticket");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState("Draft is local until you save");
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [recovery, setRecovery] = useState<RecoveryPayload | null>(null);
  const [scale, setScale] = useState(0.42);
  const stageRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingMore = useRef(false);
  const dirty = useRef(false);
  const snapshot = history.present;
  const selected = snapshot.schema.blocks.find((block) => block.id === selectedId) ?? null;

  const commit = useCallback((next: EditorSnapshot) => {
    dirty.current = true;
    setHistory((current) => historyPush(current, next));
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(RECOVERY_KEY);
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as RecoveryPayload;
      if (parsed?.snapshot?.schema) setRecovery(parsed);
    } catch {
      window.localStorage.removeItem(RECOVERY_KEY);
    }
  }, []);

  useEffect(() => {
    const payload: RecoveryPayload = {
      draftId,
      name,
      snapshot,
      versions,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(RECOVERY_KEY, JSON.stringify(payload));
  }, [draftId, name, snapshot, versions]);

  const loadDrafts = useCallback(async (nextPage: number, append: boolean) => {
    loadingMore.current = true;
    setLoadingDrafts(true);
    try {
      const response = await fetch(`/api/ticketing/studio/drafts?page=${nextPage}&limit=8`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load drafts");
      const items = (body.data?.items ?? []) as DraftSummary[];
      setDrafts((current) => (append ? [...current, ...items] : items));
      setPage(body.data?.page ?? nextPage);
      setHasMore(Boolean(body.data?.hasMore));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load drafts");
    } finally {
      loadingMore.current = false;
      setLoadingDrafts(false);
    }
  }, []);

  useEffect(() => {
    void loadDrafts(1, false);
  }, [loadDrafts]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !loadingMore.current) {
        void loadDrafts(page + 1, true);
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadDrafts, page]);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const bounds = TICKET_FORMATS[snapshot.format];
      const width = Math.max(240, node.clientWidth - 24);
      const height = Math.min(window.innerHeight * 0.68, 760);
      setScale(Math.max(0.18, Math.min(0.72, width / bounds.width, height / bounds.height)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [snapshot.format]);

  const persist = useCallback(async (mode: "autosave" | "explicit") => {
    const nextVersions = mode === "explicit" ? recordVersion(versions, snapshot, "Saved design") : versions;
    if (mode === "explicit") setVersions(nextVersions);
    const document = documentFrom(name, snapshot, nextVersions);
    setStatus(mode === "explicit" ? "Saving design" : "Autosaving");
    const response = await fetch(draftId ? `/api/ticketing/studio/drafts/${draftId}` : "/api/ticketing/studio/drafts", {
      method: draftId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? "Save failed");
    setDraftId(body.data.id);
    dirty.current = false;
    setStatus(mode === "explicit" ? "Design saved" : "Autosaved");
    setError(null);
    if (mode === "explicit") void loadDrafts(1, false);
  }, [draftId, loadDrafts, name, snapshot, versions]);

  useEffect(() => {
    if (!dirty.current) return;
    const timer = window.setTimeout(() => {
      void persist("autosave").catch((cause) => setError(cause instanceof Error ? cause.message : "Autosave failed"));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [persist, snapshot, name]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        setHistory((current) => (event.shiftKey ? historyRedo(current) : historyUndo(current)));
        return;
      }
      if (typing || !selectedId) return;
      const step = event.shiftKey ? 8 : 1;
      const deltas: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const delta = deltas[event.key];
      if (delta) {
        event.preventDefault();
        commit(nudgeBlock(snapshot, selectedId, delta[0], delta[1]));
      }
      if (event.key === "Escape") setSelectedId(null);
      if ((event.key === "Backspace" || event.key === "Delete") && selected && !selected.locked && selected.type !== "qr") {
        event.preventDefault();
        commit(removeBlock(snapshot, selected.id));
        setSelectedId(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commit, selected, selectedId, snapshot]);

  async function openDraft(id: string) {
    const response = await fetch(`/api/ticketing/studio/drafts/${id}`, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? "Could not open draft");
      return;
    }
    const document = readTicketDesignDocument(body.data.document);
    dirty.current = false;
    setHistory(historyInit(document.snapshot));
    setVersions(document.versions);
    setName(document.name);
    setDraftId(body.data.id);
    setSelectedId(null);
    setPreview(false);
    setStatus("Draft opened");
  }

  function applyRecovery() {
    if (!recovery) return;
    setHistory(historyInit(recovery.snapshot));
    setVersions(recovery.versions ?? []);
    setName(recovery.name || "Recovered ticket");
    setDraftId(recovery.draftId);
    setRecovery(null);
    dirty.current = true;
    setStatus("Recovered unsaved draft");
  }

  function chooseTemplate(kind: TicketTemplateKind) {
    const next = createTicketSnapshot(kind, snapshot.format);
    commit(next);
    setName(`${TICKET_TEMPLATES.find((item) => item.id === kind)?.label ?? "Ticket"} ticket`);
    setSelectedId(null);
  }

  const fieldLabels = useMemo(() => new Map<string, string>(LOCKED_TICKET_FIELDS.map((field) => [field.variable, field.label])), []);

  return (
    <div data-ticket-studio="editor" className="min-h-screen bg-slate-950 text-slate-100">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Cormorant+Garamond:wght@600&family=Inter:wght@400;600&family=Playfair+Display:wght@600&display=swap" />
      <header className="border-b border-white/10 px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-amber-200">Ticket design studio</p>
            <h1 className="font-serif text-2xl text-white">Advanced Ticketing Studio</h1>
            <p className="max-w-2xl text-sm text-slate-400">Design the ticket. Admission, price, inventory, and ownership stay outside this canvas.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="rounded-full border border-white/15 px-3 py-2 text-sm" onClick={() => setHistory((current) => historyUndo(current))} disabled={history.past.length === 0}>Undo</button>
            <button type="button" className="rounded-full border border-white/15 px-3 py-2 text-sm" onClick={() => setHistory((current) => historyRedo(current))} disabled={history.future.length === 0}>Redo</button>
            <button type="button" className="rounded-full border border-white/15 px-3 py-2 text-sm" aria-pressed={preview} onClick={() => setPreview((value) => !value)}>{preview ? "Back to editor" : "Preview"}</button>
            <button type="button" className="rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950" onClick={() => void persist("explicit").catch((cause) => setError(cause instanceof Error ? cause.message : "Save failed"))}>Save design</button>
          </div>
        </div>
        <p className="mt-3 text-sm text-emerald-200" aria-live="polite">{status}</p>
        {error ? <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p> : null}
        {recovery ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm">
            <span>An unsaved draft is stored on this browser.</span>
            <button type="button" className="rounded-full bg-white px-3 py-1 text-slate-950" onClick={applyRecovery}>Recover draft</button>
            <button type="button" className="rounded-full border border-white/20 px-3 py-1" onClick={() => { window.localStorage.removeItem(RECOVERY_KEY); setRecovery(null); }}>Dismiss</button>
          </div>
        ) : null}
      </header>

      <div className="grid gap-4 px-4 py-4 lg:grid-cols-[260px_minmax(0,1fr)_300px] lg:px-6">
        <aside className="order-2 space-y-4 lg:order-1">
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">Starting templates</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TICKET_TEMPLATES.map((template) => (
                <button key={template.id} type="button" aria-pressed={snapshot.templateKind === template.id} className="rounded-xl border border-white/10 px-2 py-2 text-left text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => chooseTemplate(template.id)}>{template.label}</button>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">Format</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(TICKET_FORMATS) as TicketFormat[]).map((format) => (
                <button key={format} type="button" aria-pressed={snapshot.format === format} className="rounded-full border border-white/10 px-3 py-1 text-sm capitalize aria-pressed:bg-white aria-pressed:text-slate-950" onClick={() => commit(changeFormat(snapshot, format))}>{TICKET_FORMATS[format].label}</button>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">Saved drafts</h2>
            {loadingDrafts && drafts.length === 0 ? <p className="mt-2 text-sm text-slate-400">Loading drafts</p> : null}
            {!loadingDrafts && drafts.length === 0 ? <p className="mt-2 text-sm text-slate-400">No saved drafts yet.</p> : null}
            <ul className="mt-2 max-h-72 space-y-2 overflow-auto">
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <button type="button" className="w-full rounded-xl border border-white/10 px-2 py-2 text-left text-sm" onClick={() => void openDraft(draft.id)}>
                    <span className="block font-medium">{draft.name}</span>
                    <span className="text-xs text-slate-400">{draft.templateKind} · {draft.format}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div ref={sentinelRef} className="h-6" />
            {hasMore ? <button type="button" className="text-sm text-amber-200" onClick={() => void loadDrafts(page + 1, true)}>Load more</button> : null}
          </section>
        </aside>

        <section ref={stageRef} className="order-1 overflow-auto rounded-3xl border border-white/10 bg-slate-900 p-3 lg:order-2" data-ticket-canvas={preview ? "preview" : "editor"}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm text-slate-300">
              Design name
              <input aria-label="Design name" className="ml-2 rounded-lg border border-white/10 bg-slate-950 px-2 py-1" value={name} onChange={(event) => { dirty.current = true; setName(event.target.value); }} />
            </label>
            <p className="text-xs text-slate-400">{preview ? "Sample render with synthetic holder data" : "Drag, resize, and select on the canvas"}</p>
          </div>
          <TemplateCanvas
            canvas={snapshot.schema.canvas}
            blocks={snapshot.schema.blocks}
            context={SAMPLE}
            scale={scale}
            interactive={!preview}
            selectedBlockId={selectedId ?? undefined}
            onSelectBlock={setSelectedId}
            onDragBlock={(id, x, y) => commit(patchBlock(snapshot, id, { x, y }))}
            onResizeBlock={(id, width, height) => commit(resizeBlock(snapshot, id, width, height))}
            qrSrc="/api/ticketing/studio/qr"
          />
        </section>

        <aside className="order-3 space-y-4">
          <Inspector
            selected={selected}
            background={snapshot.schema.canvas.background}
            backgroundImage={snapshot.schema.canvas.backgroundImage}
            fieldLabel={selected?.variable ? fieldLabels.get(selected.variable) : undefined}
            onBackground={(color) => commit(setCanvasBackground(snapshot, color))}
            onBackgroundImage={(url) => commit({ ...snapshot, schema: { ...snapshot.schema, canvas: { ...snapshot.schema.canvas, backgroundImage: url } } })}
            onPatch={(patch) => selected && commit(patchBlock(snapshot, selected.id, patch))}
            onAlign={(edge) => selected && commit(alignBlock(snapshot, selected.id, edge))}
            onLayer={(direction) => selected && commit(restackBlock(snapshot, selected.id, direction))}
            onResize={(size) => selected && commit(resizeBlock(snapshot, selected.id, size, size))}
            onArtwork={(url) => {
              const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
              if (artwork) commit(patchBlock(snapshot, artwork.id, { content: url }));
            }}
            artworkUrl={snapshot.schema.blocks.find((block) => block.key === "artwork")?.content}
            onAdd={(kind) => commit(addDecoration(snapshot, kind))}
            versions={versions}
            onRestore={(version) => {
              commit(version.snapshot);
              setName(name);
              setStatus(`Restored ${version.label}`);
            }}
          />
        </aside>
      </div>
    </div>
  );
}

function Inspector(props: {
  selected: TemplateBlock | null;
  background: string;
  backgroundImage?: string;
  fieldLabel?: string;
  artworkUrl?: string;
  versions: TicketDesignVersion[];
  onBackground: (color: string) => void;
  onBackgroundImage: (url: string | undefined) => void;
  onPatch: (patch: Partial<TemplateBlock>) => void;
  onAlign: (edge: AlignEdge) => void;
  onLayer: (direction: "up" | "down") => void;
  onResize: (size: number) => void;
  onArtwork: (url: string) => void;
  onAdd: (kind: "text" | "frame" | "divider") => void;
  onRestore: (version: TicketDesignVersion) => void;
}) {
  const locked = props.selected?.locked || props.selected?.type === "qr";
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">Canvas</h2>
        <label className="mt-2 flex items-center justify-between text-sm">
          Background
          <input aria-label="Background color" type="color" value={props.background} onChange={(event) => props.onBackground(event.target.value)} />
        </label>
        <div className="mt-3">
          <ImageUploadCropper
            label="Background image"
            previewUrl={props.backgroundImage}
            onUploaded={(result) => props.onBackgroundImage(result.url)}
            onClear={() => props.onBackgroundImage(undefined)}
            enableCamera
          />
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">Artwork</h2>
        <ImageUploadCropper label="Ticket image" previewUrl={props.artworkUrl} onUploaded={(result) => props.onArtwork(result.url)} enableCamera />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("text")}>Add note</button>
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("frame")}>Add frame</button>
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("divider")}>Add divider</button>
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">{props.selected ? props.fieldLabel ?? props.selected.key : "Nothing selected"}</h2>
        {!props.selected ? <p className="mt-2 text-sm text-slate-400">Select a block to edit type, color, alignment, or layer.</p> : null}
        {props.selected?.type === "qr" ? (
          <div className="mt-2 space-y-2 text-sm">
            <p>The QR credential is generated by the server. Move it or resize the protected region. The code itself cannot be edited.</p>
            <label className="flex items-center justify-between gap-3">
              Size
              <input aria-label="QR size" type="range" min={96} max={320} value={props.selected.size ?? 96} onChange={(event) => props.onResize(Number(event.target.value))} />
            </label>
          </div>
        ) : null}
        {props.selected?.type === "text" ? (
          <div className="mt-2 space-y-2 text-sm">
            <label className="block">
              Copy
              <textarea aria-label="Text content" className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-1" disabled={locked} value={props.selected.content ?? ""} onChange={(event) => props.onPatch({ content: event.target.value })} />
            </label>
            {locked ? <p className="text-xs text-amber-200">This field stays bound to {props.selected.variable}.</p> : null}
            <label className="flex items-center justify-between">Font
              <select aria-label="Font" className="rounded-lg bg-slate-950 px-2 py-1" value={props.selected.font ?? "Inter"} onChange={(event) => props.onPatch({ font: event.target.value })}>
                {FONTS.map((font) => <option key={font}>{font}</option>)}
              </select>
            </label>
            <label className="flex items-center justify-between">Size
              <input aria-label="Font size" type="number" min={10} max={96} className="w-20 rounded-lg bg-slate-950 px-2 py-1" value={props.selected.fontSize ?? 18} onChange={(event) => props.onPatch({ fontSize: Number(event.target.value) })} />
            </label>
            <label className="flex items-center justify-between">Color
              <input aria-label="Text color" type="color" value={props.selected.color ?? "#ffffff"} onChange={(event) => props.onPatch({ color: event.target.value })} />
            </label>
          </div>
        ) : null}
        {props.selected && (props.selected.type === "image" || props.selected.type === "frame" || props.selected.type === "divider") ? (
          <label className="mt-2 flex items-center justify-between text-sm">Color
            <input aria-label="Decoration color" type="color" value={props.selected.color ?? "#f5c16c"} onChange={(event) => props.onPatch({ color: event.target.value })} />
          </label>
        ) : null}
        {props.selected ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {(["left", "center", "right", "top", "middle", "bottom"] as AlignEdge[]).map((edge) => (
              <button key={edge} type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs capitalize" onClick={() => props.onAlign(edge)}>{edge}</button>
            ))}
            <button type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs" onClick={() => props.onLayer("up")}>Forward</button>
            <button type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs" onClick={() => props.onLayer("down")}>Backward</button>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">Version history</h2>
        {props.versions.length === 0 ? <p className="mt-2 text-sm text-slate-400">Explicit saves appear here.</p> : null}
        <ul className="mt-2 max-h-48 space-y-2 overflow-auto">
          {props.versions.map((version) => (
            <li key={version.id}>
              <button type="button" className="w-full rounded-xl border border-white/10 px-2 py-2 text-left text-sm" onClick={() => props.onRestore(version)}>
                {version.label}
                <span className="block text-xs text-slate-400">{new Date(version.savedAt).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
