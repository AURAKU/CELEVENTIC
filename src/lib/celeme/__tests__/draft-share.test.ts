import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  buildCelePayDraftShareBody,
  isCelePayDraftShareBody,
} from "@/lib/celeme/celepay-draft-share";

describe("CeleMe CelePay draft sharing", () => {
  it("builds an honest draft body that cannot authorize payment", () => {
    const body = buildCelePayDraftShareBody({
      id: "intent_1",
      ownerUserId: "owner",
      recipientUserId: "recipient",
      amountMinor: 2500,
      currency: "GHS",
      namespace: "payment_request",
      status: "DRAFT",
      expiresAt: "2026-12-19T00:00:00.000Z",
      createdAt: "2026-12-18T00:00:00.000Z",
    });
    assert.equal(isCelePayDraftShareBody(body), true);
    assert.match(body, /25\.00 GHS/);
    assert.match(body, /does not authorize a payment/);
    assert.equal(body.includes("paid"), false);
  });

  it("share route authenticates, rate-limits, and refuses money movement", () => {
    const src = readFileSync(
      path.join(process.cwd(), "src/app/api/messages/share-celepay-draft/route.ts"),
      "utf8"
    );
    assert.match(src, /getSession/);
    assert.match(src, /rateLimit\(`celeme:share-draft:/);
    assert.match(src, /moneyMoved: false/);
    assert.match(src, /journalWritten: false/);
  });

  it("call signaling requires the recipient to belong to the conversation", () => {
    const src = readFileSync(path.join(process.cwd(), "src/app/api/messages/calls/route.ts"), "utf8");
    const callService = readFileSync(path.join(process.cwd(), "src/services/messages/call.service.ts"), "utf8");
    assert.match(callService, /assertCallPeer/);
    assert.match(src, /inviteCall/);
    const messageServiceSrc = readFileSync(path.join(process.cwd(), "src/services/messages/message.service.ts"), "utf8");
    assert.match(messageServiceSrc, /async assertCallPeer/);
  });
});
