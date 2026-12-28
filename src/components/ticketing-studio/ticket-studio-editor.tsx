"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { useLocale } from "@/components/i18n/locale-provider";
import { PublishingPanel } from "@/components/ticketing-studio/ticket-publishing-panel";
import { TicketGuestExperience } from "@/components/ticketing-studio/ticket-guest-experience";
import { TicketTemplateLibrary } from "@/components/ticketing-studio/ticket-template-library";
import { findPremiumTemplate } from "@/lib/ticketing-studio/catalog";
import type { TemplateBlock } from "@/types/template-engine";
import {
  LOCKED_TICKET_FIELDS,
  TICKET_DESIGN_KIND,
  TICKET_FORMATS,
  TICKET_TEMPLATES,
  addDecoration,
  alignBlock,
  changeFormat,
  createSerialQueue,
  createTicketSnapshot,
  historyCoalesce,
  historyInit,
  historyPush,
  historyRedo,
  historyUndo,
  settleSaveResult,
  shouldWriteRecovery,
  nudgeBlock,
  patchBlock,
  readSaveResponse,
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
const FONTS = ["Inter", "Oswald", "Playfair Display", "Cinzel", "Cormorant Garamond"];
const SAMPLE = syntheticTicketContext();
const VERSION_PAGE_SIZE = 5;
const controlButton =
  "inline-flex min-h-11 items-center rounded-full border border-white/15 px-3 text-sm disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200";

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

export function TicketStudioEditor({
  initialTemplateId,
  initialFormat,
}: {
  initialTemplateId?: string | null;
  initialFormat?: TicketFormat | null;
} = {}) {
  const { t } = useLocale();
  const starterKind = (initialTemplateId && (findPremiumTemplate(initialTemplateId) || TICKET_TEMPLATES.some((t) => t.id === initialTemplateId))
    ? initialTemplateId
    : "concert") as TicketTemplateKind;
  const starterFormat: TicketFormat =
    initialFormat === "portrait" || initialFormat === "landscape" || initialFormat === "compact"
      ? initialFormat
      : "landscape";
  const [history, setHistory] = useState<HistoryState>(() =>
    historyInit(createTicketSnapshot(starterKind, starterFormat))
  );
  const [versions, setVersions] = useState<TicketDesignVersion[]>([]);
  const [name, setName] = useState(() => {
    const premium = findPremiumTemplate(starterKind);
    if (premium) return premium.title;
    return `${TICKET_TEMPLATES.find((item) => item.id === starterKind)?.label ?? "Ticket"} ticket`;
  });
  const [draftId, setDraftId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [guestPreview, setGuestPreview] = useState(false);
  const [status, setStatus] = useState(
    initialTemplateId ? t("ticketing.studio_status_catalogue") : t("ticketing.studio_status_local")
  );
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
  const revision = useRef(0);
  const saveRetries = useRef(0);
  const [savePulse, setSavePulse] = useState(0);
  const hydrated = useRef(false);
  const gesture = useRef(false);
  const draftIdRef = useRef<string | null>(null);
  const versionsRef = useRef<TicketDesignVersion[]>([]);
  const saveQueue = useRef(createSerialQueue());
  const autosaveEpoch = useRef(0);
  const settledRevision = useRef(0);
  const snapshot = history.present;
  const snapshotRef = useRef(snapshot);
  const nameRef = useRef(name);
  snapshotRef.current = snapshot;
  nameRef.current = name;
  const selected = snapshot.schema.blocks.find((block) => block.id === selectedId) ?? null;

  const markDirty = useCallback(() => {
    revision.current += 1;
    dirty.current = true;
  }, []);

  const commit = useCallback((next: EditorSnapshot) => {
    gesture.current = false;
    markDirty();
    setHistory((current) => historyPush(current, next));
  }, [markDirty]);

  const stepHistory = useCallback((direction: "undo" | "redo") => {
    const canStep = direction === "undo" ? history.past.length > 0 : history.future.length > 0;
    if (!canStep) return;
    gesture.current = false;
    markDirty();
    setHistory((current) => (direction === "undo" ? historyUndo(current) : historyRedo(current)));
  }, [history.future.length, history.past.length, markDirty]);

  const previewGesture = useCallback((next: EditorSnapshot) => {
    const coalescing = gesture.current;
    if (!coalescing && JSON.stringify(snapshot) === JSON.stringify(next)) return;
    if (!coalescing) gesture.current = true;
    markDirty();
    setHistory((current) => historyCoalesce(current, next, coalescing));
  }, [markDirty, snapshot]);

  useEffect(() => {
    draftIdRef.current = draftId;
  }, [draftId]);

  useEffect(() => {
    versionsRef.current = versions;
  }, [versions]);

  useEffect(() => {
    const stored = window.localStorage.getItem(RECOVERY_KEY);
    hydrated.current = true;
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as RecoveryPayload;
      if (parsed?.snapshot?.schema) setRecovery(parsed);
    } catch {
      window.localStorage.removeItem(RECOVERY_KEY);
    }
  }, []);

  useEffect(() => {
    if (!shouldWriteRecovery({ hydrated: hydrated.current, recoveryPending: recovery !== null, dirty: dirty.current })) return;
    const payload: RecoveryPayload = {
      draftId,
      name,
      snapshot,
      versions,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(RECOVERY_KEY, JSON.stringify(payload));
  }, [draftId, name, recovery, snapshot, versions]);

  const loadDrafts = useCallback(async (nextPage: number, append: boolean) => {
    loadingMore.current = true;
    setLoadingDrafts(true);
    try {
      const response = await fetch(`/api/ticketing/studio/drafts?page=${nextPage}&limit=8`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? t("ticketing.studio_load_drafts_failed"));
      const items = (body.data?.items ?? []) as DraftSummary[];
      setDrafts((current) => (append ? [...current, ...items] : items));
      setPage(body.data?.page ?? nextPage);
      setHasMore(Boolean(body.data?.hasMore));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("ticketing.studio_load_drafts_failed"));
    } finally {
      loadingMore.current = false;
      setLoadingDrafts(false);
    }
  }, [t]);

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
    if (mode === "explicit") autosaveEpoch.current += 1;
    const savedName = nameRef.current;
    const savedSnapshot = snapshotRef.current;
    const saveRevision = revision.current;
    const idAtStart = draftIdRef.current;
    return saveQueue.current(async () => {
      if (mode === "autosave" && saveRevision <= settledRevision.current) return;
      const nextVersions = mode === "explicit" ? recordVersion(versionsRef.current, savedSnapshot, t("ticketing.studio_saved_design")) : versionsRef.current;
      const document = documentFrom(savedName, savedSnapshot, nextVersions);
      setStatus(mode === "explicit" ? t("ticketing.studio_saving") : t("ticketing.studio_autosaving"));
      const response = await fetch(idAtStart ? `/api/ticketing/studio/drafts/${idAtStart}` : "/api/ticketing/studio/drafts", {
        method: idAtStart ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document }),
      });
      const parsed = readSaveResponse(response.status, await response.text());
      if (!parsed.ok) {
        if (revision.current === saveRevision) setStatus(t("ticketing.studio_save_failed"));
        throw new Error(parsed.error);
      }
      const settlement = settleSaveResult({
        capturedRevision: saveRevision,
        currentRevision: revision.current,
        currentDraftId: draftIdRef.current,
        draftIdAtStart: idAtStart,
        mode,
        settledRevision: settledRevision.current,
      });
      if (mode === "explicit" && settlement.adoptDraftId) {
        versionsRef.current = nextVersions;
        setVersions(nextVersions);
      }
      if (settlement.adoptDraftId) {
        draftIdRef.current = parsed.id;
        setDraftId(parsed.id);
      }
      if (settlement.clearRecovery && settlement.status) {
        dirty.current = false;
        saveRetries.current = 0;
        settledRevision.current = saveRevision;
        window.localStorage.removeItem(RECOVERY_KEY);
        setStatus(settlement.status === "Design saved" ? t("ticketing.studio_saved") : t("ticketing.studio_autosaved"));
        setError(null);
        if (mode === "explicit") void loadDrafts(1, false);
      }
    });
  }, [loadDrafts, t]);

  useEffect(() => {
    if (!dirty.current) return;
    const epoch = autosaveEpoch.current;
    const timer = window.setTimeout(() => {
      if (epoch !== autosaveEpoch.current) return;
      void persist("autosave").catch((cause) => {
        setError(cause instanceof Error ? cause.message : t("ticketing.studio_autosave_failed"));
        if (saveRetries.current < 2) {
          saveRetries.current += 1;
          window.setTimeout(() => {
            if (dirty.current) setSavePulse((value) => value + 1);
          }, 2000);
        }
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [persist, snapshot, name, savePulse]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        stepHistory(event.shiftKey ? "redo" : "undo");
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
  }, [commit, selected, selectedId, snapshot, stepHistory]);

  async function openDraft(id: string) {
    const response = await fetch(`/api/ticketing/studio/drafts/${id}`, { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error ?? t("ticketing.studio_open_draft_failed"));
      return;
    }
    const document = readTicketDesignDocument(body.data.document);
    dirty.current = false;
    revision.current += 1;
    gesture.current = false;
    setHistory(historyInit(document.snapshot));
    setVersions(document.versions);
    versionsRef.current = document.versions;
    nameRef.current = document.name;
    setName(document.name);
    draftIdRef.current = body.data.id;
    setDraftId(body.data.id);
    setSelectedId(null);
    setPreview(false);
    setStatus(t("ticketing.studio_draft_opened"));
  }

  function applyRecovery() {
    if (!recovery) return;
    window.localStorage.removeItem(RECOVERY_KEY);
    setHistory(historyInit(recovery.snapshot));
    setVersions(recovery.versions ?? []);
    const recoveredName = recovery.name || t("ticketing.studio_recovered_name");
    nameRef.current = recoveredName;
    setName(recoveredName);
    setDraftId(recovery.draftId);
    setRecovery(null);
    markDirty();
    setStatus(t("ticketing.studio_recovered"));
  }

  function chooseTemplate(kind: TicketTemplateKind, format?: TicketFormat) {
    draftIdRef.current = null;
    setDraftId(null);
    versionsRef.current = [];
    setVersions([]);
    const next = createTicketSnapshot(kind, format ?? snapshot.format);
    commit(next);
    const premium = findPremiumTemplate(kind);
    const starter = TICKET_TEMPLATES.find((item) => item.id === kind);
    const nextName = premium ? premium.title : `${starter?.label ?? "Ticket"} ticket`;
    nameRef.current = nextName;
    setName(nextName);
    setSelectedId(null);
  }

  function duplicateDesign() {
    draftIdRef.current = null;
    setDraftId(null);
    const base = nameRef.current.replace(/^Copy of /, "");
    const nextName = t("ticketing.studio_copy_of", { name: base }).slice(0, 120);
    nameRef.current = nextName;
    setName(nextName);
    markDirty();
    setStatus(t("ticketing.studio_duplicated"));
  }

  const fieldLabels = useMemo(
    () =>
      new Map<string, string>(
        LOCKED_TICKET_FIELDS.map((field) => [field.variable, t(`ticketing.studio_field_${field.key}`)])
      ),
    [t]
  );

  const premiumMeta = findPremiumTemplate(String(snapshot.templateKind));

  return (
    <div data-ticket-studio="editor" className="min-h-screen bg-slate-950 text-slate-100">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Cormorant+Garamond:wght@600&family=Inter:wght@400;600&family=Oswald:wght@600&family=Playfair+Display:wght@600&display=swap" />
      {guestPreview ? (
        <div
          className="fixed inset-0 z-50 overflow-auto bg-[#FAF8F4] px-4 py-6 text-slate-900"
          data-ticket-studio="guest-preview"
          role="dialog"
          aria-modal="true"
          aria-label={t("ticketing.studio_preview_guest")}
        >
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">
                {t("ticketing.studio_title")} · {t("ticketing.studio_preview_guest")}
              </p>
              <button
                type="button"
                className="min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold"
                onClick={() => setGuestPreview(false)}
              >
                {t("ticketing.studio_back_editor")}
              </button>
            </div>
            <TicketGuestExperience
              mode="studio-guest"
              title={name || premiumMeta?.title || t("ticketing.studio_default_title")}
              description={premiumMeta?.description}
              collectionId={premiumMeta?.collectionId}
              templateId={String(snapshot.templateKind)}
              format={snapshot.format}
              formats={premiumMeta?.formats ?? ["portrait", "landscape", "compact"]}
              canvas={snapshot.schema.canvas}
              blocks={snapshot.schema.blocks}
              context={SAMPLE}
              startsAt="2026-12-20T19:30:00.000Z"
              serial="STUDIO-GUEST-PREVIEW-NOT-VALID"
              demoCredential
              onFormatChange={(next) => commit(changeFormat(snapshot, next))}
            />
          </div>
        </div>
      ) : null}
      <header className="border-b border-white/10 px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E8C27A]/90">{t("ticketing.studio_kicker")}</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">{t("ticketing.studio_title")}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/65">{t("ticketing.studio_lede")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={controlButton} onClick={() => stepHistory("undo")} disabled={history.past.length === 0}>{t("ticketing.studio_undo")}</button>
            <button type="button" className={controlButton} onClick={() => stepHistory("redo")} disabled={history.future.length === 0}>{t("ticketing.studio_redo")}</button>
            <button type="button" className={controlButton} aria-pressed={preview} onClick={() => setPreview((value) => !value)}>{preview ? t("ticketing.studio_back_editor") : t("ticketing.studio_preview")}</button>
            <button
              type="button"
              className={controlButton}
              aria-pressed={guestPreview}
              onClick={() => setGuestPreview((value) => !value)}
              data-ticket-studio-action="preview-as-guest"
            >
              {guestPreview ? t("ticketing.studio_close_guest") : t("ticketing.studio_preview_guest")}
            </button>
            <button type="button" className={controlButton} onClick={duplicateDesign}>{t("ticketing.studio_duplicate")}</button>
            <button type="button" className="inline-flex min-h-11 items-center rounded-full bg-amber-300 px-4 text-sm font-semibold text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200" onClick={() => void persist("explicit").catch((cause) => setError(cause instanceof Error ? cause.message : t("ticketing.studio_save_failed")))}>{t("ticketing.studio_save")}</button>
          </div>
        </div>
        <p className="mt-3 text-sm text-emerald-200" aria-live="polite">{status}</p>
        {error ? <p className="mt-2 text-sm text-rose-300" role="alert">{error}</p> : null}
        {recovery ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm">
            <span>{t("ticketing.studio_recovery")}</span>
            <button type="button" className="rounded-full bg-white px-3 py-1 text-slate-950" onClick={applyRecovery}>{t("ticketing.studio_recover")}</button>
            <button type="button" className="rounded-full border border-white/20 px-3 py-1" onClick={() => { window.localStorage.removeItem(RECOVERY_KEY); setRecovery(null); }}>{t("ticketing.studio_dismiss")}</button>
          </div>
        ) : null}
      </header>

      <TicketTemplateLibrary onUse={chooseTemplate} />
      <div className="grid gap-4 px-4 py-4 lg:grid-cols-[260px_minmax(0,1fr)_300px] lg:px-6">
        <aside className="order-2 space-y-4 lg:order-1">
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">{t("ticketing.studio_starting")}</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TICKET_TEMPLATES.map((template) => (
                <button key={template.id} type="button" aria-pressed={snapshot.templateKind === template.id} className="rounded-xl border border-white/10 px-2 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => chooseTemplate(template.id)}>{t(`ticketing.studio_kind_${template.id}`)}</button>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">{t("ticketing.studio_format")}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(TICKET_FORMATS) as TicketFormat[]).map((format) => (
                <button key={format} type="button" aria-pressed={snapshot.format === format} className="min-h-11 rounded-full border border-white/10 px-3 py-1 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 aria-pressed:bg-white aria-pressed:text-slate-950" onClick={() => commit(changeFormat(snapshot, format))}>{t(`ticketing.studio_format_${format}`)}</button>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <h2 className="text-sm font-semibold">{t("ticketing.studio_drafts")}</h2>
            {loadingDrafts && drafts.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t("ticketing.studio_loading_drafts")}</p> : null}
            {!loadingDrafts && drafts.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t("ticketing.studio_no_drafts")}</p> : null}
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
            {hasMore ? <button type="button" className="text-sm text-amber-200" onClick={() => void loadDrafts(page + 1, true)}>{t("ticketing.studio_load_more")}</button> : null}
          </section>
          <PublishingPanel draftId={draftId} />
        </aside>

        <section ref={stageRef} className="order-1 overflow-auto rounded-3xl border border-white/10 bg-slate-900 p-3 lg:order-2" data-ticket-canvas={preview ? "preview" : "editor"} data-ticket-format={snapshot.format} data-ticket-template={snapshot.templateKind}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm text-slate-300">
              {t("ticketing.studio_design_name")}
              <input aria-label={t("ticketing.studio_design_name")} className="ml-2 min-h-11 rounded-lg border border-white/10 bg-slate-950 px-2 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200" value={name} onChange={(event) => { nameRef.current = event.target.value; markDirty(); setName(event.target.value); }} />
            </label>
            <p className="text-xs text-slate-400">{preview ? t("ticketing.studio_sample_render") : t("ticketing.studio_canvas_hint")}</p>
          </div>
          <TemplateCanvas
            canvas={snapshot.schema.canvas}
            blocks={snapshot.schema.blocks}
            context={SAMPLE}
            scale={scale}
            interactive={!preview}
            selectedBlockId={selectedId ?? undefined}
            onSelectBlock={setSelectedId}
            onDragBlock={(id, x, y) => previewGesture(patchBlock(snapshot, id, { x, y }))}
            onResizeBlock={(id, width, height) => previewGesture(resizeBlock(snapshot, id, width, height))}
            onGestureEnd={() => {
              gesture.current = false;
            }}
            qrSrc="/api/ticketing/studio/qr"
            emptyImageLabel={t("ticketing.studio_empty_artwork")}
            emptyLogoLabel={t("ticketing.studio_empty_sponsor")}
          />
        </section>

        <aside className="order-3 space-y-4">
          <Inspector
            selected={selected}
            background={snapshot.schema.canvas.background}
            backgroundImage={snapshot.schema.canvas.backgroundImage}
            fieldLabel={selected?.variable ? fieldLabels.get(selected.variable) : undefined}
            onBackground={(color) => commit(setCanvasBackground(snapshot, color))}
            onBackgroundImage={(url) => commit({ ...snapshot, schema: { ...snapshot.schema, canvas: { ...snapshot.schema.canvas, backgroundImage: url || undefined } } })}
            onPatch={(patch) => selected && commit(patchBlock(snapshot, selected.id, patch))}
            onAlign={(edge) => selected && commit(alignBlock(snapshot, selected.id, edge))}
            onLayer={(direction) => selected && commit(restackBlock(snapshot, selected.id, direction))}
            onResize={(size) => selected && commit(resizeBlock(snapshot, selected.id, size, size))}
            onArtwork={(url) => {
              const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
              if (artwork) commit(patchBlock(snapshot, artwork.id, { content: url || undefined }));
            }}
            onSponsor={(url) => {
              const sponsor = snapshot.schema.blocks.find((block) => block.key === "sponsor");
              if (sponsor) commit(patchBlock(snapshot, sponsor.id, { content: url || undefined }));
            }}
            onImageError={(message) => setError(message)}
            artworkUrl={snapshot.schema.blocks.find((block) => block.key === "artwork")?.content}
            sponsorUrl={snapshot.schema.blocks.find((block) => block.key === "sponsor")?.content}
            hasSponsor={snapshot.schema.blocks.some((block) => block.key === "sponsor")}
            onAdd={(kind) => commit(addDecoration(snapshot, kind))}
            versions={versions}
            onRestore={(version) => {
              commit(version.snapshot);
              setName(name);
              setStatus(t("ticketing.studio_restored", { label: version.label }));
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
  sponsorUrl?: string;
  hasSponsor?: boolean;
  versions: TicketDesignVersion[];
  onBackground: (color: string) => void;
  onBackgroundImage: (url: string | undefined) => void;
  onPatch: (patch: Partial<TemplateBlock>) => void;
  onAlign: (edge: AlignEdge) => void;
  onLayer: (direction: "up" | "down") => void;
  onResize: (size: number) => void;
  onArtwork: (url: string) => void;
  onSponsor: (url: string) => void;
  onImageError: (message: string) => void;
  onAdd: (kind: "text" | "frame" | "divider") => void;
  onRestore: (version: TicketDesignVersion) => void;
}) {
  const { t } = useLocale();
  const locked = props.selected?.locked || props.selected?.type === "qr";
  const [versionPage, setVersionPage] = useState(1);
  const versionPages = Math.max(1, Math.ceil(props.versions.length / VERSION_PAGE_SIZE));
  const safeVersionPage = Math.min(versionPage, versionPages);
  const visibleVersions = props.versions.slice((safeVersionPage - 1) * VERSION_PAGE_SIZE, safeVersionPage * VERSION_PAGE_SIZE);
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">{t("ticketing.studio_canvas")}</h2>
        <label className="mt-2 flex items-center justify-between text-sm">
          {t("ticketing.studio_background")}
          <input aria-label={t("ticketing.studio_background_color")} type="color" value={props.background} onChange={(event) => props.onBackground(event.target.value)} />
        </label>
        <div className="mt-3">
          <ImageUploadCropper
            label={t("ticketing.studio_background_image")}
            tone="dark"
            previewUrl={props.backgroundImage}
            readyLabel={t("ticketing.studio_background_ready")}
            onUploaded={(result) => props.onBackgroundImage(result.url)}
            onClear={() => props.onBackgroundImage(undefined)}
            onError={props.onImageError}
            enableCamera
          />
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">{t("ticketing.studio_artwork")}</h2>
        <ImageUploadCropper
          label={t("ticketing.studio_ticket_image")}
          tone="dark"
          previewUrl={props.artworkUrl}
          readyLabel={t("ticketing.studio_artwork_ready")}
          onUploaded={(result) => props.onArtwork(result.url)}
          onClear={() => props.onArtwork("")}
          onError={props.onImageError}
          enableCamera
        />
        {props.hasSponsor ? (
          <div className="mt-3">
            <ImageUploadCropper
              label={t("ticketing.studio_sponsor_artwork")}
              tone="dark"
              previewUrl={props.sponsorUrl}
              readyLabel={t("ticketing.studio_sponsor_ready")}
              onUploaded={(result) => props.onSponsor(result.url)}
              onClear={() => props.onSponsor("")}
              onError={props.onImageError}
              enableCamera
            />
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("text")}>{t("ticketing.studio_add_note")}</button>
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("frame")}>{t("ticketing.studio_add_frame")}</button>
          <button type="button" className="rounded-full border border-white/10 px-3 py-1 text-sm" onClick={() => props.onAdd("divider")}>{t("ticketing.studio_add_divider")}</button>
        </div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">{props.selected ? props.fieldLabel ?? props.selected.key : t("ticketing.studio_nothing_selected")}</h2>
        {!props.selected ? <p className="mt-2 text-sm text-slate-400">{t("ticketing.studio_select_block")}</p> : null}
        {props.selected?.type === "qr" ? (
          <div className="mt-2 space-y-2 text-sm">
            <p>{t("ticketing.studio_qr_help")}</p>
            <label className="flex items-center justify-between gap-3">
              {t("ticketing.studio_size")}
              <input aria-label={t("ticketing.studio_qr_size")} type="range" min={96} max={320} value={props.selected.size ?? 96} onChange={(event) => props.onResize(Number(event.target.value))} />
            </label>
          </div>
        ) : null}
        {props.selected?.type === "text" ? (
          <div className="mt-2 space-y-2 text-sm">
            <label className="block">
              {t("ticketing.studio_copy")}
              <textarea aria-label={t("ticketing.studio_text_content")} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-2 py-1" disabled={locked} value={props.selected.content ?? ""} onChange={(event) => props.onPatch({ content: event.target.value })} />
            </label>
            {locked ? <p className="text-xs text-amber-200">{t("ticketing.studio_bound_to", { variable: props.selected.variable ?? "" })}</p> : null}
            <label className="flex items-center justify-between">{t("ticketing.studio_font")}
              <select aria-label={t("ticketing.studio_font")} className="rounded-lg bg-slate-950 px-2 py-1" value={props.selected.font ?? "Inter"} onChange={(event) => props.onPatch({ font: event.target.value })}>
                {FONTS.map((font) => <option key={font}>{font}</option>)}
              </select>
            </label>
            <label className="flex items-center justify-between">{t("ticketing.studio_size")}
              <input aria-label={t("ticketing.studio_font_size")} type="number" min={10} max={96} className="w-20 rounded-lg bg-slate-950 px-2 py-1" value={props.selected.fontSize ?? 18} onChange={(event) => props.onPatch({ fontSize: Number(event.target.value) })} />
            </label>
            <label className="flex items-center justify-between">{t("ticketing.studio_color")}
              <input aria-label={t("ticketing.studio_text_color")} type="color" value={props.selected.color ?? "#ffffff"} onChange={(event) => props.onPatch({ color: event.target.value })} />
            </label>
          </div>
        ) : null}
        {props.selected && (props.selected.type === "image" || props.selected.type === "logo") && !props.selected.locked ? (
          <div className="mt-2">
            <ImageUploadCropper
              label={props.selected.type === "logo" ? t("ticketing.studio_logo_image") : t("ticketing.studio_image")}
              tone="dark"
              previewUrl={props.selected.content}
              readyLabel={t("ticketing.studio_image_ready")}
              onUploaded={(result) => props.onPatch({ content: result.url })}
              onClear={() => props.onPatch({ content: "" })}
              onError={props.onImageError}
              enableCamera
            />
          </div>
        ) : null}
        {props.selected && (props.selected.type === "image" || props.selected.type === "logo" || props.selected.type === "frame" || props.selected.type === "divider" || props.selected.type === "pattern_overlay") ? (
          <label className="mt-2 flex items-center justify-between text-sm">{t("ticketing.studio_color")}
            <input aria-label={t("ticketing.studio_decoration_color")} type="color" value={props.selected.color ?? "#f5c16c"} onChange={(event) => props.onPatch({ color: event.target.value })} />
          </label>
        ) : null}
        {props.selected ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {(["left", "center", "right", "top", "middle", "bottom"] as AlignEdge[]).map((edge) => (
              <button key={edge} type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs" onClick={() => props.onAlign(edge)}>{t(`ticketing.studio_align_${edge}`)}</button>
            ))}
            <button type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs" onClick={() => props.onLayer("up")}>{t("ticketing.studio_forward")}</button>
            <button type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs" onClick={() => props.onLayer("down")}>{t("ticketing.studio_backward")}</button>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
        <h2 className="text-sm font-semibold">{t("ticketing.studio_versions")}</h2>
        {props.versions.length === 0 ? <p className="mt-2 text-sm text-slate-400">{t("ticketing.studio_versions_empty")}</p> : null}
        <ul className="mt-2 space-y-2">
          {visibleVersions.map((version) => (
            <li key={version.id}>
              <button type="button" className="w-full rounded-xl border border-white/10 px-2 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200" onClick={() => props.onRestore(version)}>
                {version.label}
                <span className="block text-xs text-slate-400">{new Date(version.savedAt).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>
        {props.versions.length > VERSION_PAGE_SIZE ? (
          <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
            <button type="button" className={controlButton} disabled={safeVersionPage <= 1} onClick={() => setVersionPage(safeVersionPage - 1)}>{t("ticketing.studio_prev")}</button>
            <span>{t("ticketing.studio_page_of", { page: safeVersionPage, pages: versionPages })}</span>
            <button type="button" className={controlButton} disabled={safeVersionPage >= versionPages} onClick={() => setVersionPage(safeVersionPage + 1)}>{t("ticketing.studio_next")}</button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
