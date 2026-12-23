import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appearsOnBillboard,
  billboardSearchWhere,
  billboardVisibilityWhere,
  isEffectivelyPublic,
  isPublicGuestSurface,
} from "../billboard-visibility";

const NOW = new Date("2026-12-14T12:00:00.000Z");
const FUTURE = new Date("2027-01-18T18:30:00.000Z");
const PAST = new Date("2026-08-01T16:00:00.000Z");

describe("public billboard visibility", () => {
  it("is public when the organizer opted in and an admin has not hidden it", () => {
    assert.equal(isEffectivelyPublic({ isPublic: true, publicBillboardOverride: null }), true);
    assert.equal(
      appearsOnBillboard({
        isPublic: true,
        publicBillboardOverride: null,
        status: "PUBLISHED",
        startDate: FUTURE,
        now: NOW,
      }),
      true
    );
  });

  it("keeps private and unlisted events off the board", () => {
    assert.equal(isEffectivelyPublic({ isPublic: false, publicBillboardOverride: null }), false);
    assert.equal(isEffectivelyPublic({ isPublic: true, publicBillboardOverride: "FORCE_PRIVATE" }), false);
    for (const status of ["DRAFT", "CANCELLED"] as const) {
      assert.equal(
        appearsOnBillboard({
          isPublic: true,
          publicBillboardOverride: status === "DRAFT" ? "FORCE_PUBLIC" : null,
          status,
          startDate: FUTURE,
          now: NOW,
        }),
        false
      );
    }
    assert.equal(
      appearsOnBillboard({
        isPublic: false,
        publicBillboardOverride: null,
        status: "PUBLISHED",
        startDate: FUTURE,
        now: NOW,
      }),
      false
    );
    assert.equal(
      appearsOnBillboard({
        isPublic: true,
        publicBillboardOverride: "FORCE_PRIVATE",
        status: "LIVE",
        startDate: FUTURE,
        now: NOW,
      }),
      false
    );
  });

  it("lets an explicit admin force-public win over the organizer", () => {
    assert.equal(isEffectivelyPublic({ isPublic: false, publicBillboardOverride: "FORCE_PUBLIC" }), true);
    assert.equal(
      appearsOnBillboard({
        isPublic: false,
        publicBillboardOverride: "FORCE_PUBLIC",
        status: "PUBLISHED",
        startDate: FUTURE,
        now: NOW,
      }),
      true
    );
  });

  it("hides a past celebration from the upcoming board and finds it by date", () => {
    const base = {
      isPublic: true,
      publicBillboardOverride: null,
      status: "PUBLISHED" as const,
      startDate: PAST,
    };
    assert.equal(appearsOnBillboard({ ...base, when: "upcoming", now: NOW }), false);
    assert.equal(appearsOnBillboard({ ...base, when: "date", onDate: "2026-08-01", now: NOW }), true);
    assert.equal(appearsOnBillboard({ ...base, when: "date", onDate: "2026-08-02", now: NOW }), false);
    assert.equal(appearsOnBillboard({ ...base, when: "all", now: NOW }), true);
  });

  it("keeps an in-progress celebration on the upcoming board", () => {
    assert.equal(
      appearsOnBillboard({
        isPublic: true,
        status: "LIVE",
        startDate: new Date("2026-12-13T10:00:00.000Z"),
        endDate: new Date("2026-12-20T10:00:00.000Z"),
        now: NOW,
      }),
      true
    );
  });

  it("opens the guest page only for an effectively public published event", () => {
    assert.equal(
      isPublicGuestSurface({ isPublic: false, publicBillboardOverride: "FORCE_PUBLIC", status: "PUBLISHED" }),
      true
    );
    assert.equal(
      isPublicGuestSurface({ isPublic: true, publicBillboardOverride: "FORCE_PRIVATE", status: "PUBLISHED" }),
      false
    );
    assert.equal(
      isPublicGuestSurface({ isPublic: true, publicBillboardOverride: null, status: "DRAFT" }),
      false
    );
  });

  it("builds a query that cannot include a private override", () => {
    const where = billboardVisibilityWhere(false);
    assert.deepEqual(where.status, { in: ["PUBLISHED", "LIVE"] });
    assert.deepEqual(where.OR, [
      { publicBillboardOverride: "FORCE_PUBLIC" },
      { isPublic: true, publicBillboardOverride: null },
    ]);
    const archived = billboardVisibilityWhere(true);
    assert.deepEqual(archived.status, { in: ["PUBLISHED", "LIVE", "COMPLETED"] });
  });

  it("searches title, place, and the announcement detail", () => {
    const where = billboardSearchWhere("  Labadi ");
    assert.ok(where);
    const fields = (where.OR ?? []).map((clause) => Object.keys(clause)[0]);
    assert.deepEqual(fields, ["title", "description", "venueName", "landmark", "city", "region", "hostName"]);
    assert.equal(billboardSearchWhere("   "), null);
  });
});
