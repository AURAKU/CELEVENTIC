import {
  MEMORY_BOOK_SCHEMA_VERSION,
  type MemoryBookDocument,
  type MemoryBookDraftHistory,
  MemoryBookError,
} from "./contract";

export const MEMORY_BOOK_HISTORY_LIMIT = 50;

export function createHistory(document: MemoryBookDocument, label: string, at: string): MemoryBookDraftHistory {
  return {
    kind: "DRAFT_HISTORY",
    schemaVersion: MEMORY_BOOK_SCHEMA_VERSION,
    cursor: 0,
    entries: [{ at, label, document: structuredClone(document) }],
  };
}

export function pushHistory(
  history: MemoryBookDraftHistory,
  label: string,
  document: MemoryBookDocument,
  at: string
): MemoryBookDraftHistory {
  const entries = history.entries.slice(0, history.cursor + 1);
  entries.push({ at, label, document: structuredClone(document) });
  let cursor = entries.length - 1;
  while (entries.length > MEMORY_BOOK_HISTORY_LIMIT) {
    entries.shift();
    cursor -= 1;
  }
  return {
    kind: "DRAFT_HISTORY",
    schemaVersion: MEMORY_BOOK_SCHEMA_VERSION,
    cursor,
    entries,
  };
}

export function undoHistory(history: MemoryBookDraftHistory): MemoryBookDraftHistory {
  if (history.cursor <= 0) {
    throw new MemoryBookError("Nothing to undo", { status: 422, code: "NOTHING_TO_UNDO" });
  }
  return { ...history, cursor: history.cursor - 1 };
}

export function redoHistory(history: MemoryBookDraftHistory): MemoryBookDraftHistory {
  if (history.cursor >= history.entries.length - 1) {
    throw new MemoryBookError("Nothing to redo", { status: 422, code: "NOTHING_TO_REDO" });
  }
  return { ...history, cursor: history.cursor + 1 };
}

export function currentDocument(history: MemoryBookDraftHistory): MemoryBookDocument {
  const entry = history.entries[history.cursor];
  if (!entry) throw new MemoryBookError("Draft history is empty", { status: 500, code: "HISTORY_EMPTY" });
  return structuredClone(entry.document);
}
