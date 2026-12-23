import assert from "node:assert/strict";
import test from "node:test";
import {
  COLLECTION_PRESENTATION_DEFAULTS,
  presentationStyleForCollection,
  TICKET_PRESENTATION_STYLES,
} from "@/lib/ticketing-studio/presentation-styles";
import { lifecycleFromOrder } from "@/lib/ticketing-studio/guest-lifecycle";
import { listCollections } from "@/lib/ticketing-studio/catalog";

test("every published collection has a proposed presentation style", () => {
  for (const collection of listCollections()) {
    assert.ok(COLLECTION_PRESENTATION_DEFAULTS[collection.id], collection.id);
    const style = presentationStyleForCollection(collection.id);
    assert.ok(TICKET_PRESENTATION_STYLES[style.id]);
  }
});

test("demo lifecycle never reads as valid admission", () => {
  const demo = lifecycleFromOrder({ demo: true, orderStatus: "PAID" });
  assert.equal(demo.state, "demo");
  assert.equal(demo.tone, "demo");
});

test("refunded and revoked map to non-admission display states", () => {
  assert.equal(lifecycleFromOrder({ orderStatus: "REFUNDED" }).state, "refunded");
  assert.equal(lifecycleFromOrder({ orderStatus: "REVOKED" }).state, "revoked");
  assert.equal(lifecycleFromOrder({ orderStatus: "PAID", admitted: true }).state, "admitted");
});
