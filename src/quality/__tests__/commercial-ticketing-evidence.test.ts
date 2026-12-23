import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classificationFromEvidence } from "../journey-acceptance";

describe("commercial ticketing journey evidence", () => {
  it("treats isolated browser sales and issuance proof as verified ticketing", () => {
    assert.equal(
      classificationFromEvidence({
        routeId: "handler:/api/tickets + page:/events/[slug]",
        group: "ticketing",
        authentication: "not_applicable",
        authorization: "exercised",
        functional: [
          "Guest completed a free multi-ticket purchase on the public sales page",
          "Duplicate payment confirmation returned the same credential serials",
        ],
        database: [
          "Three qr_codes rows existed for a quantity-three free order",
          "Concurrent buyers left soldCount at one for a single-seat class",
        ],
        negative: [
          "Credentials GET without account or retrieval key returned 404",
          "Manual sold-out rejected the next purchase without lowering soldCount",
        ],
      }),
      "VERIFIED"
    );
  });
});