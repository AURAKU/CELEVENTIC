import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ticketCollectionNeedsReview } from "@/lib/payments/ticket-reconciliation";

describe("late ticket collection", () => {
  it("sends expired reservations and sold-out confirms to refund review", () => {
    assert.equal(ticketCollectionNeedsReview("This reservation has expired"), true);
    assert.equal(ticketCollectionNeedsReview("Not enough tickets available"), true);
    assert.equal(ticketCollectionNeedsReview("Order not found"), false);
  });
});
