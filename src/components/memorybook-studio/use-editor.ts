"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStudioAutosave, type StudioSaveStatus } from "@/hooks/use-studio-autosave";
import { MEMORY_BOOK_MEDIA_LIMIT, MEMORY_BOOK_REVISION_LIMIT } from "@/lib/pagination";
import {
  accessPolicyOperation,
  autosaveOperation,
  draftStorageKey,
  memorybookDocumentUrl,
  memorybookPublishUrl,
  sortedPages,
  studioBookFromApi,
  toMemoryBookPayload,
  MEMORYBOOK_API,
  type MemoryBookDocument,
  type StudioContribution,
} from "@/lib/memorybook-templates";

export type StudioMediaItem = {
  id: string;
  kind: string;
  caption: string;
  storageKey: string;
};

export type StudioRevisionItem = {
  id: string;
  number: number;
  publishedAt: string;
  createdAt: string;
};

export type EditorPhase = "loading" | "ready" | "missing";
export type Persistence = "server" | "device" | "unknown";

function readSession(key: string): unknown {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readMediaItems(input: unknown): StudioMediaItem[] {
  if (!Array.isArray(input)) return [];
  const items: StudioMediaItem[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; kind?: unknown; caption?: unknown; storageKey?: unknown };
    if (typeof record.id !== "string" || !record.id) continue;
    items.push({
      id: record.id,
      kind: typeof record.kind === "string" ? record.kind : "",
      caption: typeof record.caption === "string" ? record.caption : "",
      storageKey: typeof record.storageKey === "string" ? record.storageKey : "",
    });
  }
  return items;
}

function readRevisionItems(input: unknown): StudioRevisionItem[] {
  if (!Array.isArray(input)) return [];
  const items: StudioRevisionItem[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; number?: unknown; publishedAt?: unknown; createdAt?: unknown };
    if (typeof record.id !== "string" || !record.id) continue;
    const number = Number(record.number);
    if (!Number.isInteger(number)) continue;
    items.push({
      id: record.id,
      number,
      publishedAt: typeof record.publishedAt === "string" ? record.publishedAt : "",
      createdAt: typeof record.createdAt === "string" ? record.createdAt : "",
    });
  }
  return items;
}

function writeSession(doc: MemoryBookDocument) {
  const payload = toMemoryBookPayload(doc);
  try {
    sessionStorage.setItem(draftStorageKey(doc.id), JSON.stringify(payload));
  } catch {
    /* storage full or private */
  }
}

export function useMemorybookEditor(bookId: string, eventIdHint: string) {
  const [doc, setDoc] = useState<MemoryBookDocument | null>(null);
  const [phase, setPhase] = useState<EditorPhase>("loading");
  const [persistence, setPersistence] = useState<Persistence>("unknown");
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [view, setView] = useState<"single" | "spread">("single");
  const [preview, setPreview] = useState(false);
  const [overflow, setOverflow] = useState<Record<string, boolean>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [historyTick, setHistoryTick] = useState(0);
  const [contributions, setContributions] = useState<StudioContribution[]>([]);
  const [accessMode, setAccessMode] = useState("FAMILY");
  const [actionError, setActionError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [mediaItems, setMediaItems] = useState<StudioMediaItem[]>([]);
  const [mediaPage, setMediaPage] = useState(1);
  const [mediaPages, setMediaPages] = useState(1);
  const [mediaTotal, setMediaTotal] = useState(0);
  const [mediaListError, setMediaListError] = useState(false);
  const [mediaListReady, setMediaListReady] = useState(false);
  const [mediaTick, setMediaTick] = useState(0);
  const [revisions, setRevisions] = useState<StudioRevisionItem[]>([]);
  const [revisionPage, setRevisionPage] = useState(1);
  const [revisionPages, setRevisionPages] = useState(1);
  const [revisionTotal, setRevisionTotal] = useState(0);
  const [revisionListError, setRevisionListError] = useState(false);
  const [revisionListReady, setRevisionListReady] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const docRef = useRef<MemoryBookDocument | null>(null);
  const past = useRef<MemoryBookDocument[]>([]);
  const future = useRef<MemoryBookDocument[]>([]);
  const coalesce = useRef(false);
  const coalesceTimer = useRef<number | null>(null);
  const files = useRef(new Map<string, File>());
  const opened = useRef<string | null>(null);
  const suspendSave = useRef(false);
  docRef.current = doc;

  useEffect(() => {
    let cancel = false;
    async function load() {
      const localParsed = studioBookFromApi(readSession(draftStorageKey(bookId)));
      const local = localParsed?.doc ?? null;
      if (bookId.startsWith("draft-")) {
        if (cancel) return;
        if (!local) {
          setPhase("missing");
          return;
        }
        if (eventIdHint && !local.eventId) local.eventId = eventIdHint;
        setDoc(local);
        setContributions([]);
        setPersistence("device");
        setPhase("ready");
        return;
      }
      try {
        const response = await fetch(MEMORYBOOK_API.book(bookId));
        if (response.ok) {
          const remote = studioBookFromApi(await response.json());
          if (remote && !cancel) {
            if (eventIdHint && !remote.doc.eventId) remote.doc.eventId = eventIdHint;
            setDoc(remote.doc);
            setContributions(remote.contributions);
            if (remote.accessMode) setAccessMode(remote.accessMode);
            setPersistence("server");
            setPhase("ready");
            return;
          }
        }
      } catch {
        /* fall through to the device copy */
      }
      if (cancel) return;
      if (local) {
        if (eventIdHint && !local.eventId) local.eventId = eventIdHint;
        setDoc(local);
        setPersistence("device");
        setPhase("ready");
      } else {
        setPhase("missing");
      }
    }
    void load();
    return () => {
      cancel = true;
    };
  }, [bookId, eventIdHint]);

  const serverPublicId = doc && !doc.publicId.startsWith("draft-") && !doc.id.startsWith("draft-") ? doc.publicId : "";

  useEffect(() => {
    setMediaPage(1);
    setRevisionPage(1);
  }, [serverPublicId]);

  useEffect(() => {
    if (!serverPublicId) {
      setMediaItems([]);
      setMediaPages(1);
      setMediaTotal(0);
      setMediaListError(false);
      setMediaListReady(false);
      return;
    }
    let cancel = false;
    const params = new URLSearchParams({
      publicId: serverPublicId,
      page: String(mediaPage),
      limit: String(MEMORY_BOOK_MEDIA_LIMIT),
    });
    void fetch(`${MEMORYBOOK_API.library}?${params}`)
      .then(async (response) => {
        if (!response.ok) return { ok: false as const };
        const json = (await response.json()) as {
          data?: { items?: unknown; page?: unknown; pages?: unknown; total?: unknown };
        };
        const data = json.data;
        return {
          ok: true as const,
          items: readMediaItems(data?.items),
          page: Number(data?.page),
          pages: Number(data?.pages),
          total: Number(data?.total),
        };
      })
      .then((result) => {
        if (cancel) return;
        if (!result.ok) {
          setMediaItems([]);
          setMediaPages(1);
          setMediaTotal(0);
          setMediaListError(true);
          setMediaListReady(true);
          return;
        }
        setMediaListError(false);
        setMediaItems(result.items);
        setMediaPages(Number.isFinite(result.pages) && result.pages > 0 ? result.pages : 1);
        setMediaTotal(Number.isFinite(result.total) && result.total >= 0 ? result.total : result.items.length);
        setMediaListReady(true);
        const returnedPage = result.page;
        if (Number.isFinite(returnedPage) && returnedPage !== mediaPage) setMediaPage(returnedPage);
      })
      .catch(() => {
        if (cancel) return;
        setMediaItems([]);
        setMediaPages(1);
        setMediaTotal(0);
        setMediaListError(true);
        setMediaListReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [serverPublicId, mediaPage, mediaTick]);

  useEffect(() => {
    if (!serverPublicId) {
      setRevisions([]);
      setRevisionPages(1);
      setRevisionTotal(0);
      setRevisionListError(false);
      setRevisionListReady(false);
      return;
    }
    let cancel = false;
    const params = new URLSearchParams({
      publicId: serverPublicId,
      page: String(revisionPage),
      limit: String(MEMORY_BOOK_REVISION_LIMIT),
    });
    void fetch(`${MEMORYBOOK_API.revisions}?${params}`)
      .then(async (response) => {
        if (!response.ok) return { ok: false as const };
        const json = (await response.json()) as {
          data?: { items?: unknown; page?: unknown; pages?: unknown; total?: unknown };
        };
        const data = json.data;
        return {
          ok: true as const,
          items: readRevisionItems(data?.items),
          page: Number(data?.page),
          pages: Number(data?.pages),
          total: Number(data?.total),
        };
      })
      .then((result) => {
        if (cancel) return;
        if (!result.ok) {
          setRevisions([]);
          setRevisionPages(1);
          setRevisionTotal(0);
          setRevisionListError(true);
          setRevisionListReady(true);
          return;
        }
        setRevisionListError(false);
        setRevisions(result.items);
        setRevisionPages(Number.isFinite(result.pages) && result.pages > 0 ? result.pages : 1);
        setRevisionTotal(Number.isFinite(result.total) && result.total >= 0 ? result.total : result.items.length);
        setRevisionListReady(true);
        const returnedPage = result.page;
        if (Number.isFinite(returnedPage) && returnedPage !== revisionPage) setRevisionPage(returnedPage);
      })
      .catch(() => {
        if (cancel) return;
        setRevisions([]);
        setRevisionPages(1);
        setRevisionTotal(0);
        setRevisionListError(true);
        setRevisionListReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [serverPublicId, revisionPage]);

  useEffect(() => {
    if (!doc || opened.current === doc.id) return;
    opened.current = doc.id;
    past.current = [];
    future.current = [];
    setView(doc.designTokensJson.preferredSpread ? "spread" : "single");
    setSelectedPageId(sortedPages(doc)[0]?.id ?? null);
    setSelectedBlockId(null);
  }, [doc]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(previews)) URL.revokeObjectURL(url);
    };
    // Revoke only when the editor unmounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveRemote = useCallback(async (value: MemoryBookDocument | null) => {
    if (!value || suspendSave.current) return;
    writeSession(value);
    if (value.id.startsWith("draft-")) {
      setPersistence("device");
      return;
    }
    const response = await fetch(memorybookDocumentUrl(value.publicId), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(autosaveOperation(value)),
    });
    if (response.status === 404 || response.status === 405 || response.status === 501) {
      setPersistence("device");
      return;
    }
    if (!response.ok) throw new Error("save");
    setPersistence("server");
  }, []);

  const autosave = useStudioAutosave({
    value: doc,
    enabled: phase === "ready" && Boolean(doc),
    resetKey: doc?.id ?? bookId,
    debounceMs: 1600,
    save: saveRemote,
  });

  const apply = useCallback((recipe: (current: MemoryBookDocument) => MemoryBookDocument, mode: "commit" | "coalesce" = "commit") => {
    suspendSave.current = false;
    const current = docRef.current;
    if (!current) return;
    const next = recipe(current);
    if (mode === "commit" || !coalesce.current) {
      past.current = [...past.current, current].slice(-50);
      future.current = [];
    }
    coalesce.current = mode === "coalesce";
    if (coalesceTimer.current) window.clearTimeout(coalesceTimer.current);
    if (mode === "coalesce") {
      coalesceTimer.current = window.setTimeout(() => {
        coalesce.current = false;
      }, 700);
    }
    docRef.current = next;
    setDoc(next);
    setHistoryTick((tick) => tick + 1);
    writeSession(next);
  }, []);

  const undo = useCallback(() => {
    const current = docRef.current;
    const previous = past.current.pop();
    if (!current || !previous) return;
    future.current.push(current);
    docRef.current = previous;
    setDoc(previous);
    setHistoryTick((tick) => tick + 1);
    writeSession(previous);
  }, []);

  const redo = useCallback(() => {
    const current = docRef.current;
    const next = future.current.pop();
    if (!current || !next) return;
    past.current.push(current);
    docRef.current = next;
    setDoc(next);
    setHistoryTick((tick) => tick + 1);
    writeSession(next);
  }, []);

  const reportOverflow = useCallback((pageId: string, value: boolean) => {
    setOverflow((current) => (current[pageId] === value ? current : { ...current, [pageId]: value }));
  }, []);

  const holdFile = useCallback((mediaId: string, file: File) => {
    const url = URL.createObjectURL(file);
    files.current.set(mediaId, file);
    setPreviews((current) => {
      const previous = current[mediaId];
      if (previous) URL.revokeObjectURL(previous);
      return { ...current, [mediaId]: url };
    });
  }, []);

  const takeFile = useCallback((mediaId: string) => files.current.get(mediaId), []);

  const replaceFromServer = useCallback(async (response: Response, keepHistory = false) => {
    if (!response.ok) {
      setActionError("request");
      return false;
    }
    const parsed = studioBookFromApi(await response.json());
    if (!parsed) {
      setActionError("request");
      return false;
    }
    setActionError(null);
    setContributions(parsed.contributions);
    if (parsed.accessMode) setAccessMode(parsed.accessMode);
    apply(() => parsed.doc);
    if (keepHistory) suspendSave.current = true;
    return true;
  }, [apply]);

  const publishNow = useCallback(async () => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    setPublishing(true);
    setActionError(null);
    try {
      await autosave.saveNow();
      const response = await fetch(memorybookPublishUrl(current.publicId), { method: "POST" });
      const ok = await replaceFromServer(response, true);
      if (!ok) setActionError("publish");
    } catch {
      setActionError("publish");
    } finally {
      setPublishing(false);
    }
  }, [autosave, replaceFromServer]);

  const restorePublished = useCallback(async () => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    const response = await fetch(`${MEMORYBOOK_API.book(current.publicId)}?view=published`);
    await replaceFromServer(response);
  }, [replaceFromServer]);

  const restoreRevision = useCallback(async (revisionId: string) => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    setRestoringId(revisionId);
    setActionError(null);
    try {
      const response = await fetch(MEMORYBOOK_API.revisions, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ publicId: current.publicId, revisionId }),
      });
      const ok = await replaceFromServer(response, true);
      if (!ok) setActionError("restore");
    } catch {
      setActionError("restore");
    } finally {
      setRestoringId(null);
    }
  }, [replaceFromServer]);

  const stepHistory = useCallback(async (direction: "undo" | "redo") => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    const response = await fetch(memorybookDocumentUrl(current.publicId), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: direction }),
    });
    await replaceFromServer(response, true);
  }, [replaceFromServer]);

  const saveAccess = useCallback(async (mode: "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION", password?: string) => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    const response = await fetch(memorybookDocumentUrl(current.publicId), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(accessPolicyOperation(mode, password)),
    });
    if (!response.ok) {
      setActionError("request");
      return;
    }
    setActionError(null);
    setAccessMode(mode);
  }, []);

  const noteMediaStored = useCallback(() => {
    setMediaTick((tick) => tick + 1);
  }, []);

  const reviewTribute = useCallback(async (contributionId: string, status: "APPROVED" | "REJECTED") => {
    const current = docRef.current;
    if (!current || current.id.startsWith("draft-")) {
      setActionError("device");
      return;
    }
    const response = await fetch(memorybookDocumentUrl(current.publicId), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "reviewContribution", contributionId, status }),
    });
    if (!response.ok) {
      setActionError("review");
      return;
    }
    setActionError(null);
    setContributions((list) => list.map((item) => (item.id === contributionId ? { ...item, status } : item)));
  }, []);

  void historyTick;

  return {
    phase,
    doc,
    persistence,
    saveStatus: autosave.status as StudioSaveStatus,
    lastSavedAt: autosave.lastSavedAt,
    saveNow: () => void autosave.saveNow(),
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    undo,
    redo,
    selectedPageId,
    selectedBlockId,
    selectPage: (id: string) => {
      setSelectedPageId(id);
      setSelectedBlockId(null);
    },
    selectBlock: (pageId: string, blockId: string | null) => {
      setSelectedPageId(pageId);
      setSelectedBlockId(blockId);
    },
    view,
    setView,
    preview,
    setPreview,
    overflow,
    reportOverflow,
    previews,
    holdFile,
    takeFile,
    apply,
    contributions,
    accessMode,
    actionError,
    publishing,
    publishNow,
    restorePublished,
    restoreRevision,
    restoringId,
    revisions,
    revisionPage,
    revisionPages,
    revisionTotal,
    revisionListError,
    revisionListReady,
    setRevisionPage,
    stepHistory,
    saveAccess,
    reviewTribute,
    mediaItems,
    mediaPage,
    mediaPages,
    mediaTotal,
    mediaListError,
    mediaListReady,
    setMediaPage,
    noteMediaStored,
  };
}
