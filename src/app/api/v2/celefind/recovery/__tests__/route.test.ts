import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("CeleFind recovery route", () => {
  it("requires the signed-in session before a finder or anonymous caller can write", () => {
    const src = readFileSync(new URL("../route.ts", import.meta.url), "utf8");
    const session = src.indexOf("getSession");
    const actor = src.indexOf("recoveryActorId");
    const location = src.indexOf("recoveryRequestHasLocation");
    const write = src.indexOf("setCeleFindRecoveryMark");
    const list = src.indexOf("listCeleFindRecovery");
    assert.ok(session >= 0, "getSession");
    assert.ok(actor > session, "actor is taken from the session");
    assert.ok(location > actor, "location fields are rejected after auth");
    assert.ok(write > location, "the mark is written only after auth");
    assert.ok(list > session, "listing is authenticated");
    assert.match(src, /ownerUserId/);
    assert.equal(src.includes("raw.ownerUserId"), false);
    assert.equal(src.includes("body.ownerUserId"), false);
    assert.equal(src.includes("applyPhysicalCardLifecycleAction"), false);
    assert.match(src, /status: 401/);
  });
});
