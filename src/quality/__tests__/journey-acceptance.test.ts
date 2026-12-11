import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classificationFromEvidence } from "../journey-acceptance";

describe("journey acceptance gate", () => {
  it("does not treat an HTTP status as verification", () => {
    assert.equal(
      classificationFromEvidence({
        routeId: "handler:/api/example",
        group: "ticketing",
        authentication: "exercised",
        authorization: "exercised",
        functional: ["200"],
        database: [],
        negative: ["401"],
      }),
      "NOT_TESTED"
    );
  });

  it("requires access checks, behavior, stored state, and a negative path", () => {
    assert.equal(
      classificationFromEvidence({
        routeId: "handler:/api/payments/webhook",
        group: "wallet",
        authentication: "not_applicable",
        authorization: "exercised",
        functional: ["A signed charge settled the pending order"],
        database: ["Payment stayed PENDING when the amount did not match"],
        negative: ["A body changed after signing was rejected and the order stayed pending"],
      }),
      "VERIFIED"
    );
    assert.equal(
      classificationFromEvidence({
        routeId: "page:/invite/[link]",
        group: "invitations",
        authentication: "not_applicable",
        authorization: "not_run",
        functional: ["The opening ceremony rendered the catalogue couple"],
        database: [],
        negative: [],
      }),
      "PARTIALLY_VERIFIED"
    );
  });
});
