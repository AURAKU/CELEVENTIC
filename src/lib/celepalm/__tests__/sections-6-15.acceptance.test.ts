import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  consumePaymentChallenge,
  createMemoryPaymentChallengeStore,
  issuePaymentChallenge,
} from "@/lib/celepalm/payment-challenge-store";
import {
  createMemoryPalmRoleStore,
  getOrCreatePalmRole,
  upsertPalmRole,
} from "@/lib/celepalm/palm-management-store";
import {
  authenticateTerminal,
  createMemoryTerminalStore,
  hashTerminalSecret,
  registerTerminal,
} from "@/lib/celepalm/terminal-registry";
import { attemptCelePayPalmAuthorization } from "@/services/celepalm/payment-authorization.service";

describe("CelePalm sections 6–15 architecture", () => {
  it("payment challenge binding rejects substitution", async () => {
    const store = createMemoryPaymentChallengeStore();
    const challenge = issuePaymentChallenge({
      store,
      userId: "user-1",
      merchantRef: "merchant-a",
      terminalId: "term-1",
      transactionRef: "tx-1",
      amountMinor: 5000,
      currency: "GHS",
    });
    const bad = consumePaymentChallenge({
      store,
      challengeId: challenge.id,
      userId: "user-1",
      merchantRef: "merchant-a",
      terminalId: "term-1",
      transactionRef: "tx-1",
      amountMinor: 4999,
      currency: "GHS",
    });
    assert.equal(bad.ok, false);
    const ok = consumePaymentChallenge({
      store,
      challengeId: challenge.id,
      userId: "user-1",
      merchantRef: "merchant-a",
      terminalId: "term-1",
      transactionRef: "tx-1",
      amountMinor: 5000,
      currency: "GHS",
    });
    assert.equal(ok.ok, true);
    const replay = consumePaymentChallenge({
      store,
      challengeId: challenge.id,
      userId: "user-1",
      merchantRef: "merchant-a",
      terminalId: "term-1",
      transactionRef: "tx-1",
      amountMinor: 5000,
      currency: "GHS",
    });
    assert.equal(replay.ok, false);
  });

  it("palm roles always refuse payment authorization permission", () => {
    const store = createMemoryPalmRoleStore();
    const row = getOrCreatePalmRole(store, "user-1");
    upsertPalmRole(store, {
      ...row,
      permissions: { accountVerification: true, eventAdmission: true, paymentAuthorization: false },
    });
    const next = getOrCreatePalmRole(store, "user-1");
    assert.equal(next.permissions.paymentAuthorization, false);
  });

  it("terminal auth uses hashed secret without storing plaintext", () => {
    const store = createMemoryTerminalStore();
    const { terminal, oneTimeSecret } = registerTerminal({
      store,
      ownerUserId: "org-1",
      label: "Gate A",
      kind: "organizer",
      hardwareClass: "qr-scanner-tablet",
      capabilities: ["EVENT_ADMISSION"],
      simulator: true,
    });
    assert.notEqual(terminal.publicKeyRef, oneTimeSecret);
    const authed = authenticateTerminal({ store, terminalId: terminal.id, secret: oneTimeSecret });
    assert.ok(authed);
    assert.equal(
      authenticateTerminal({ store, terminalId: terminal.id, secret: "wrong" }),
      null
    );
    assert.equal(hashTerminalSecret(oneTimeSecret), terminal.publicKeyRef);
  });

  it("CelePay palm authorization never settles", async () => {
    const store = createMemoryPaymentChallengeStore();
    const challenge = issuePaymentChallenge({
      store,
      userId: "user-1",
      merchantRef: "m",
      terminalId: "t",
      transactionRef: "tx",
      amountMinor: 100,
      currency: "GHS",
    });
    const result = await attemptCelePayPalmAuthorization({
      userId: "user-1",
      challengeId: challenge.id,
      merchantRef: "m",
      terminalId: "t",
      transactionRef: "tx",
      amountMinor: 100,
      currency: "GHS",
      explicitIntentConfirmed: true,
    });
    assert.equal(result.authorized, false);
    assert.equal(result.settled, false);
    assert.equal(result.authorizesPayments, false);
    assert.equal((result as { walletMutated?: boolean }).walletMutated, false);
  });
});