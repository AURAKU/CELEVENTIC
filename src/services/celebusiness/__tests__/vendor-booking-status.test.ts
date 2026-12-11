import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CELEBUSINESS_OPERATIONS_PATH } from "@/lib/ecosystem/celebusiness";
import { startVendorOwnedBooking } from "../vendor-booking-status";

describe("CeleBusiness vendor booking status", () => {
  it("persists in-progress through the injected existing writer and does not move money", async () => {
    let calls = 0;
    const result = await startVendorOwnedBooking("bk_1", "vendor_user", {
      markInProgress: async (bookingId, vendorUserId) => {
        calls += 1;
        assert.equal(bookingId, "bk_1");
        assert.equal(vendorUserId, "vendor_user");
        return { id: bookingId, status: "IN_PROGRESS" };
      },
    });
    assert.equal(calls, 1);
    assert.equal(result.persisted, true);
    assert.equal(result.model, "VendorBooking");
    assert.equal(result.status, "IN_PROGRESS");
    assert.equal(result.movesMoney, false);
    assert.equal(result.payroll, false);
    assert.equal(result.merchantCollection, false);
    assert.equal(CELEBUSINESS_OPERATIONS_PATH, "/dashboard/vendor-portal");
  });

  it("does not call the writer for a blank booking", async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        startVendorOwnedBooking("  ", "vendor_user", {
          markInProgress: async () => {
            calls += 1;
            return { id: "x", status: "IN_PROGRESS" };
          },
        }),
      /required/
    );
    assert.equal(calls, 0);
  });

  it("delegates the default write to the existing marketplace booking service", () => {
    const src = readFileSync(new URL("../vendor-booking-status.ts", import.meta.url), "utf8");
    assert.match(src, /marketplaceBookingService\.markInProgress/);
    assert.equal(src.includes("postJournal"), false);
    assert.equal(src.includes("payroll"), true);
  });
});
