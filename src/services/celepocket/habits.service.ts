/**
 * Simple habit check-ins. File-backed so production SQLite is not migrated.
 * Completions are recorded only when the signed-in person checks in.
 */

import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export type CelePocketHabit = {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  checkIns: string[];
  archivedAt: string | null;
};

export interface HabitStore {
  read(): CelePocketHabit[];
  write(rows: readonly CelePocketHabit[]): void;
}

function sanitize(value: unknown): CelePocketHabit | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.userId !== "string" || typeof row.title !== "string") return null;
  if (row.title.trim().length < 1 || row.title.length > 80) return null;
  const checkIns = Array.isArray(row.checkIns)
    ? row.checkIns.filter((item): item is string => typeof item === "string")
    : [];
  return {
    id: row.id,
    userId: row.userId,
    title: row.title.trim(),
    createdAt: typeof row.createdAt === "string" ? row.createdAt : new Date().toISOString(),
    checkIns,
    archivedAt: typeof row.archivedAt === "string" || row.archivedAt === null ? row.archivedAt : null,
  };
}

export function createMemoryHabitStore(seed: readonly unknown[] = []): HabitStore {
  let rows = seed.flatMap((item) => {
    const clean = sanitize(item);
    return clean ? [clean] : [];
  });
  return {
    read: () => rows.map((row) => ({ ...row, checkIns: [...row.checkIns] })),
    write: (next) => {
      rows = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid habit row.");
        return clean;
      });
    },
  };
}

function loadFile(filePath: string): CelePocketHabit[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((row) => {
      const clean = sanitize(row);
      return clean ? [clean] : [];
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    if (error instanceof SyntaxError) return [];
    throw error;
  }
}

export function createFileHabitStore(filePath: string): HabitStore {
  return {
    read: () => loadFile(filePath),
    write: (next) => {
      const clean = next.map((row) => {
        const stored = sanitize(row);
        if (!stored) throw new Error("Invalid habit row.");
        return stored;
      });
      mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
}

let singleton: HabitStore | undefined;
export function getHabitStore(): HabitStore {
  if (!singleton) {
    singleton = createFileHabitStore(path.join(process.cwd(), ".data", "celepocket-habits.json"));
  }
  return singleton;
}

export function listHabits(userId: string, store: HabitStore): CelePocketHabit[] {
  return store.read().filter((row) => row.userId === userId && row.archivedAt === null);
}

export function createHabit(userId: string, title: string, store: HabitStore, now = new Date()): CelePocketHabit {
  const habit: CelePocketHabit = {
    id: randomUUID(),
    userId,
    title: title.trim(),
    createdAt: now.toISOString(),
    checkIns: [],
    archivedAt: null,
  };
  if (!sanitize(habit)) throw new Error("Invalid habit.");
  store.write([...store.read(), habit]);
  return habit;
}

export function checkInHabit(
  userId: string,
  habitId: string,
  store: HabitStore,
  now = new Date()
): CelePocketHabit | null {
  const day = now.toISOString().slice(0, 10);
  let updated: CelePocketHabit | null = null;
  const next = store.read().map((row) => {
    if (row.id !== habitId || row.userId !== userId || row.archivedAt) return row;
    if (row.checkIns.includes(day)) {
      updated = row;
      return row;
    }
    updated = { ...row, checkIns: [...row.checkIns, day] };
    return updated;
  });
  if (!updated) return null;
  store.write(next);
  return updated;
}
