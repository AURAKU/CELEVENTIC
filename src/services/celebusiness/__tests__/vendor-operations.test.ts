import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  publicBookingLabel,
  readCeleBusinessOperations,
  type CeleBusinessOperationsRepository,
  type VendorBookingLabelSource,
  type VendorOperationsIdentity,
} from "../vendor-operations";

type StoredVendor = {
  id: string;
  businessName: string;
  activeServices: number;
  bookings: VendorBookingLabelSource[];
};

function memoryRepository(rows: Record<string, StoredVendor | undefined>): {
  repo: CeleBusinessOperationsRepository;
  calls: { find: string[]; counts: string[]; lists: string[] };
} {
  const calls = { find: [] as string[], counts: [] as string[], lists: [] as string[] };
  const repo: CeleBusinessOperationsRepository = {
    async findVendorByUserId(userId) {
      calls.find.push(userId);
      const row = rows[userId];
      return row ? { id: row.id, businessName: row.businessName } : null;
    },
    async countActiveServices(vendorId) {
      calls.counts.push(vendorId);
      const row = Object.values(rows).find((vendor) => vendor?.id === vendorId);
      return row?.activeServices ?? 0;
    },
    async listLatestBookings(vendorId) {
      calls.lists.push(vendorId);
      const row = Object.values(rows).find((vendor) => vendor?.id === vendorId);
      return row?.bookings ?? [];
    },
  };
  return { repo, calls };
}

describe("CeleBusiness operations read model", () => {
  it("returns an empty state and does not look up services when the user has no vendor", async () => {
    const { repo, calls } = memoryRepository({
      "other-user": {
        id: "vendor-b",
        businessName: "Other Studio",
        activeServices: 4,
        bookings: [{ id: "bk-other", status: "CONFIRMED", serviceName: "Hidden set" }],
      },
    });

    const result = await readCeleBusinessOperations("signed-in-user", repo);

    assert.deepEqual(calls.find, ["signed-in-user"]);
    assert.deepEqual(calls.counts, []);
    assert.deepEqual(calls.lists, []);
    assert.equal(result.hasVendor, false);
    assert.equal(result.businessName, null);
    assert.equal(result.activeServiceCount, 0);
    assert.deepEqual(result.bookings, []);
    assert.equal(result.onboardingPath, "/vendor/onboarding");
    assert.equal(result.operationsPath, "/dashboard/vendor-portal");
    assert.equal(result.createsVendor, false);
    assert.equal(result.movesMoney, false);
    assert.equal(result.payroll, false);
    assert.equal(result.merchantCollection, false);
    assert.equal(JSON.stringify(result).includes("Hidden set"), false);
  });

  it("returns only the signed-in vendor's name, active services, and latest booking labels", async () => {
    const { repo, calls } = memoryRepository({
      "user-a": {
        id: "vendor-a",
        businessName: "  Ada Catering  ",
        activeServices: 2,
        bookings: [
          {
            id: "bk-new",
            status: "IN_PROGRESS",
            serviceName: "  Wedding catering  ",
            eventType: "Wedding",
          },
          { id: "bk-old", status: "CONFIRMED", serviceName: "   ", eventType: "Corporate" },
          { id: "bk-plain", status: "INQUIRY", serviceName: null, eventType: "  " },
          { id: "  ", status: "CANCELLED", serviceName: "Dropped" },
        ],
      },
      "user-b": {
        id: "vendor-b",
        businessName: "Other Studio",
        activeServices: 9,
        bookings: [{ id: "bk-other", status: "CONFIRMED", serviceName: "Hidden set" }],
      },
    });

    const result = await readCeleBusinessOperations("user-a", repo);

    assert.deepEqual(calls.find, ["user-a"]);
    assert.deepEqual(calls.counts, ["vendor-a"]);
    assert.deepEqual(calls.lists, ["vendor-a"]);
    assert.equal(result.hasVendor, true);
    assert.equal(result.businessName, "Ada Catering");
    assert.equal(result.activeServiceCount, 2);
    assert.deepEqual(result.bookings, [
      { id: "bk-new", status: "IN_PROGRESS", label: "Wedding catering" },
      { id: "bk-old", status: "CONFIRMED", label: "Corporate" },
      { id: "bk-plain", status: "INQUIRY", label: null },
    ]);
    assert.equal(JSON.stringify(result).includes("Hidden set"), false);
    assert.equal(JSON.stringify(result).includes("Other Studio"), false);
    assert.equal(result.movesMoney, false);
    assert.equal(result.payroll, false);
    assert.equal(result.merchantCollection, false);
    assert.equal(result.createsVendor, false);
  });

  it("drops amounts, notes, and contact fields even when a row carries them", () => {
    const row = {
      id: "bk-1",
      status: "DEPOSIT_PAID",
      serviceName: "Stage",
      eventType: "Concert",
      agreedAmount: "5000",
      notes: "secret note",
      phone: "0240000000",
    } as VendorBookingLabelSource & { agreedAmount: string; notes: string; phone: string };
    assert.equal(publicBookingLabel(row), "Stage");
    assert.equal(JSON.stringify({ label: publicBookingLabel(row) }).includes("secret"), false);
    assert.equal(JSON.stringify({ label: publicBookingLabel(row) }).includes("5000"), false);
  });

  it("refuses a blank user before any lookup", async () => {
    let calls = 0;
    const repo: CeleBusinessOperationsRepository = {
      async findVendorByUserId(): Promise<VendorOperationsIdentity | null> {
        calls += 1;
        return null;
      },
      async countActiveServices() {
        calls += 1;
        return 0;
      },
      async listLatestBookings() {
        calls += 1;
        return [];
      },
    };
    await assert.rejects(() => readCeleBusinessOperations("  ", repo), /signed-in user/);
    assert.equal(calls, 0);
  });

  it("rejects an invalid active service count instead of showing a fake number", async () => {
    const repo: CeleBusinessOperationsRepository = {
      async findVendorByUserId() {
        return { id: "vendor-a", businessName: "Ada Catering" };
      },
      async countActiveServices() {
        return 1.5;
      },
      async listLatestBookings() {
        return [];
      },
    };
    await assert.rejects(() => readCeleBusinessOperations("user-a", repo), /invalid/);
  });

  it("keeps the operations route and repository on reads of the existing vendor lookup", () => {
    const route = readFileSync(
      new URL("../../../app/api/v2/celebusiness/operations/route.ts", import.meta.url),
      "utf8"
    );
    const repository = readFileSync(new URL("../vendor-operations.repository.ts", import.meta.url), "utf8");
    const page = readFileSync(
      new URL("../../../app/dashboard/celebusiness/page.tsx", import.meta.url),
      "utf8"
    );

    assert.match(route, /export async function GET/);
    assert.equal(route.includes("export async function POST"), false);
    assert.equal(route.includes("markInProgress"), false);
    assert.equal(route.includes("postJournal"), false);
    assert.match(repository, /vendorProfileService\.getByUserId/);
    assert.equal(repository.includes(".create("), false);
    assert.equal(repository.includes(".update("), false);
    assert.equal(repository.includes(".delete("), false);
    assert.equal(repository.includes("agreedAmount"), false);
    assert.match(page, /readCeleBusinessOperations/);
    assert.match(page, /min-h-11/);
    assert.equal(page.includes("postJournal"), false);
    assert.equal(page.includes("prisma.vendor.create"), false);
  });
});
