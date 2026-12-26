/**
 * File-backed CeleMe extras so production SQLite is not migrated.
 * Disappearing timers and event-group links are not E2E secrets.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export type DisappearSeconds = 0 | 3600 | 86400 | 604800;

type StoreShape = {
  disappearByThread: Record<string, DisappearSeconds>;
  expireAtByMessage: Record<string, string>;
  eventIdByGroup: Record<string, string>;
};

const EMPTY: StoreShape = { disappearByThread: {}, expireAtByMessage: {}, eventIdByGroup: {} };

export interface ThreadExtrasStore {
  read(): StoreShape;
  write(next: StoreShape): void;
}

function dataPath() {
  return path.join(process.cwd(), ".data", "celeme-thread-extras.json");
}

export function createFileThreadExtrasStore(): ThreadExtrasStore {
  return {
    read() {
      try {
        const raw = JSON.parse(readFileSync(dataPath(), "utf8")) as Partial<StoreShape>;
        return {
          disappearByThread: raw.disappearByThread && typeof raw.disappearByThread === "object" ? raw.disappearByThread : {},
          expireAtByMessage: raw.expireAtByMessage && typeof raw.expireAtByMessage === "object" ? raw.expireAtByMessage : {},
          eventIdByGroup: raw.eventIdByGroup && typeof raw.eventIdByGroup === "object" ? raw.eventIdByGroup : {},
        };
      } catch {
        return { ...EMPTY, disappearByThread: {}, expireAtByMessage: {}, eventIdByGroup: {} };
      }
    },
    write(next) {
      const dir = path.join(process.cwd(), ".data");
      mkdirSync(dir, { recursive: true });
      const tmp = `${dataPath()}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(next));
      renameSync(tmp, dataPath());
    },
  };
}

export function createMemoryThreadExtrasStore(seed: StoreShape = EMPTY): ThreadExtrasStore {
  let rows: StoreShape = {
    disappearByThread: { ...seed.disappearByThread },
    expireAtByMessage: { ...seed.expireAtByMessage },
    eventIdByGroup: { ...seed.eventIdByGroup },
  };
  return {
    read: () => ({
      disappearByThread: { ...rows.disappearByThread },
      expireAtByMessage: { ...rows.expireAtByMessage },
      eventIdByGroup: { ...rows.eventIdByGroup },
    }),
    write: (next) => {
      rows = {
        disappearByThread: { ...next.disappearByThread },
        expireAtByMessage: { ...next.expireAtByMessage },
        eventIdByGroup: { ...next.eventIdByGroup },
      };
    },
  };
}

let defaultStore: ThreadExtrasStore | null = null;

export function threadExtrasStore(): ThreadExtrasStore {
  if (!defaultStore) defaultStore = createFileThreadExtrasStore();
  return defaultStore;
}

export function setThreadDisappear(threadId: string, seconds: DisappearSeconds, store = threadExtrasStore()) {
  const rows = store.read();
  if (seconds === 0) delete rows.disappearByThread[threadId];
  else rows.disappearByThread[threadId] = seconds;
  store.write(rows);
  return seconds;
}

export function getThreadDisappear(threadId: string, store = threadExtrasStore()): DisappearSeconds {
  const value = store.read().disappearByThread[threadId];
  return value === 3600 || value === 86400 || value === 604800 ? value : 0;
}

export function markMessageExpiry(messageId: string, seconds: DisappearSeconds, now = Date.now(), store = threadExtrasStore()) {
  if (!seconds) return null;
  const rows = store.read();
  const at = new Date(now + seconds * 1000).toISOString();
  rows.expireAtByMessage[messageId] = at;
  store.write(rows);
  return at;
}

export function expiredMessageIds(now = Date.now(), store = threadExtrasStore()): string[] {
  const rows = store.read();
  const due: string[] = [];
  for (const [id, iso] of Object.entries(rows.expireAtByMessage)) {
    const ts = Date.parse(iso);
    if (Number.isFinite(ts) && ts <= now) due.push(id);
  }
  return due;
}

export function clearMessageExpiry(messageId: string, store = threadExtrasStore()) {
  const rows = store.read();
  delete rows.expireAtByMessage[messageId];
  store.write(rows);
}

export function linkGroupToEvent(groupId: string, eventId: string, store = threadExtrasStore()) {
  const rows = store.read();
  rows.eventIdByGroup[groupId] = eventId;
  store.write(rows);
}

export function eventIdForGroup(groupId: string, store = threadExtrasStore()): string | null {
  return store.read().eventIdByGroup[groupId] ?? null;
}
