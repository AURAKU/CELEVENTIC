import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("organizer seating GET must not leak qrToken (CEL-SEC-003)", () => {
  it("loads guests without selecting qrToken", () => {
    const route = readFileSync(
      new URL("../../../app/api/events/[id]/seating/route.ts", import.meta.url),
      "utf8"
    );
    const selectStart = route.indexOf("const seatingGuestSelect");
    const selectEnd = route.indexOf("async function loadAllSeatingGuests");
    assert.ok(selectStart >= 0 && selectEnd > selectStart);
    const guestSelect = route.slice(selectStart, selectEnd);
    assert.equal(guestSelect.includes("qrToken"), false);
    assert.match(route, /EventPermissionKey\.EDIT_SEATING/);
  });

  it("keeps qrToken out of the seating party route", () => {
    const route = readFileSync(
      new URL("../../../app/api/events/[id]/seating/party/route.ts", import.meta.url),
      "utf8"
    );
    assert.equal(route.includes("qrToken"), false);
    assert.match(route, /EventPermissionKey\.EDIT_SEATING/);
  });
});