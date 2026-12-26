import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CELEMARKET_STORE_VERSION, type CeleMarketStoreData } from "./types";

export interface CeleMarketStore {
  read(): CeleMarketStoreData;
  write(next: CeleMarketStoreData): void;
}

export function createEmptyCeleMarketStore(): CeleMarketStoreData {
  return {
    version: CELEMARKET_STORE_VERSION,
    accounts: [],
    businesses: [],
    carts: [],
    rfqs: [],
    campaigns: [],
    pledges: [],
    reports: [],
    audit: [],
  };
}

function isStore(value: unknown): value is CeleMarketStoreData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as CeleMarketStoreData;
  return Array.isArray(row.accounts) && Array.isArray(row.carts) && Array.isArray(row.businesses);
}

function loadFile(filePath: string): CeleMarketStoreData {
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
    if (!isStore(parsed)) return createEmptyCeleMarketStore();
    return {
      ...createEmptyCeleMarketStore(),
      ...parsed,
      version: CELEMARKET_STORE_VERSION,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return createEmptyCeleMarketStore();
    if (error instanceof SyntaxError) return createEmptyCeleMarketStore();
    throw error;
  }
}

export function createFileCeleMarketStore(filePath: string): CeleMarketStore {
  return {
    read: () => loadFile(filePath),
    write: (next) => {
      mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(next)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
}

let singleton: CeleMarketStore | undefined;
let queue: Promise<unknown> = Promise.resolve();

export function celeMarketStorePath(): string {
  return (
    process.env.CELEMARKET_STORE_PATH ||
    path.join(process.cwd(), ".data", "celemarket", "store.json")
  );
}

export function getCeleMarketStore(): CeleMarketStore {
  if (!singleton) singleton = createFileCeleMarketStore(celeMarketStorePath());
  return singleton;
}

export function setCeleMarketStoreForTests(store: CeleMarketStore | undefined) {
  singleton = store;
}

export function withCeleMarketStore<T>(fn: (store: CeleMarketStore) => T | Promise<T>): Promise<T> {
  const run = queue.then(() => fn(getCeleMarketStore()));
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
