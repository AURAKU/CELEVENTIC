import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SEED_DELIVERY_METHODS, SEED_HARDWARE_PRODUCTS, SEED_PROMOS, SEED_SUPPLIERS } from "@/lib/celeyou-hardware/catalogue-seed";
import { CELEYOU_HARDWARE_STORE_VERSION, type HardwareCommerceStoreData, type InventoryBucket } from "@/lib/celeyou-hardware/types";

export interface HardwareStore {
  read(): HardwareCommerceStoreData;
  write(next: HardwareCommerceStoreData): void;
}

function emptyInventory(): InventoryBucket[] {
  return SEED_HARDWARE_PRODUCTS.map((product) => ({
    productId: product.id,
    sku: product.sku,
    onHand: 0,
    reserved: 0,
    incoming: 0,
    damaged: 0,
    returned: 0,
    supplierStock: 0,
    warehouseLocation: "MAIN-VAULT",
    reorderThreshold: 10,
    lotCode: null,
  }));
}

export function createEmptyHardwareStoreData(): HardwareCommerceStoreData {
  return {
    version: CELEYOU_HARDWARE_STORE_VERSION,
    products: SEED_HARDWARE_PRODUCTS.map((row) => ({ ...row })),
    inventory: emptyInventory(),
    adjustments: [],
    suppliers: SEED_SUPPLIERS.map((row) => ({ ...row })),
    purchaseOrders: [],
    promos: SEED_PROMOS.map((row) => ({ ...row })),
    deliveryMethods: SEED_DELIVERY_METHODS.map((row) => ({ ...row })),
    carts: [],
    orders: [],
    devices: [],
    afterSales: [],
    notifications: [],
    recentlyViewed: [],
    saved: [],
    settings: {
      taxPercent: 0,
      reservationMinutes: 30,
      artworkRequiredBeforeProduction: true,
      currency: "GHS",
    },
  };
}

function isStore(value: unknown): value is HardwareCommerceStoreData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as HardwareCommerceStoreData;
  return Array.isArray(row.products) && Array.isArray(row.orders) && Array.isArray(row.inventory);
}

function mergeSeed(data: HardwareCommerceStoreData): HardwareCommerceStoreData {
  const products = [...data.products];
  for (const seed of SEED_HARDWARE_PRODUCTS) {
    if (!products.some((row) => row.id === seed.id)) products.push({ ...seed });
  }
  const inventory = [...data.inventory];
  for (const product of products) {
    if (!inventory.some((row) => row.productId === product.id)) {
      inventory.push({
        productId: product.id,
        sku: product.sku,
        onHand: 0,
        reserved: 0,
        incoming: 0,
        damaged: 0,
        returned: 0,
        supplierStock: 0,
        warehouseLocation: "MAIN-VAULT",
        reorderThreshold: 10,
        lotCode: null,
      });
    }
  }
  return { ...data, products, inventory };
}

export function createMemoryHardwareStore(seed?: HardwareCommerceStoreData): HardwareStore {
  let data = mergeSeed(seed ?? createEmptyHardwareStoreData());
  return {
    read: () => structuredClone(data),
    write: (next) => {
      data = structuredClone(next);
    },
  };
}

function loadFile(filePath: string): HardwareCommerceStoreData {
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
    if (!isStore(parsed)) return createEmptyHardwareStoreData();
    return mergeSeed(parsed);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return createEmptyHardwareStoreData();
    if (error instanceof SyntaxError) return createEmptyHardwareStoreData();
    throw error;
  }
}

export function createFileHardwareStore(filePath: string): HardwareStore {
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

let singleton: HardwareStore | undefined;
let queue: Promise<unknown> = Promise.resolve();

export function getHardwareStore(): HardwareStore {
  if (!singleton) {
    singleton = createFileHardwareStore(
      path.join(process.cwd(), ".data", "celeyou-hardware", "store.json")
    );
  }
  return singleton;
}

export function setHardwareStoreForTests(store: HardwareStore | undefined) {
  singleton = store;
}

/** Serialize store mutations so reservations cannot oversell. */
export function withHardwareStore<T>(fn: (store: HardwareStore) => T | Promise<T>): Promise<T> {
  const run = queue.then(() => fn(getHardwareStore()));
  queue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
