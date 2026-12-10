import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { quoteCeleWalletFees, DEFAULT_CELEWALLET_FEE_POLICIES } from "@/lib/celewallet/pricing-and-contracts";
import {
  SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION,
  runDocumentedSandboxInternalTransferPreview,
  sandboxInternalTransferPostAllowed,
  type SandboxJournalPoster,
} from "../sandbox-internal-transfer-preview";

const BOTH_ON = {
  NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET: "true",
  NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P: "true",
};

const LIVE_CLEARED = {
  ECOSYSTEM_LIVE_WALLET_ENABLED: "true",
  ECOSYSTEM_LIVE_INTERNAL_TRANSFERS_ENABLED: "true",
  ECOSYSTEM_LIVE_EXTERNAL_RAILS_ENABLED: "true",
  ECOSYSTEM_LIVE_MERCHANT_COLLECTIONS_ENABLED: "true",
  ECOSYSTEM_REGULATORY_LIVE_CLEARANCE: "APPROVED",
};

function request(overrides: Record<string, unknown> = {}) {
  return {
    environment: "SANDBOX",
    senderUserId: "user_sender",
    recipientUserId: "user_recipient",
    amountMinor: 2500,
    currency: "GHS",
    idempotencyKey: "idem-preview-0001",
    authorizationToken: "auth-token-preview",
    note: "sandbox preview",
    ...overrides,
  };
}

function refusingPoster(): SandboxJournalPoster {
  return async () => {
    throw new Error("journal write attempted");
  };
}

describe("sandbox internal transfer preview", () => {
  it("documents the existing ledger and refuses to post unless both sandbox flags are on", async () => {
    assert.match(SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION, /existing/);
    assert.match(SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION, /sandboxWallet/);
    assert.match(SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION, /sandboxInternalTransfers/);
    assert.equal(sandboxInternalTransferPostAllowed({}, "SANDBOX"), false);
    assert.equal(
      sandboxInternalTransferPostAllowed(
        { NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET: "true" },
        "SANDBOX"
      ),
      false
    );
    assert.equal(
      sandboxInternalTransferPostAllowed({ NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P: "true" }, "SANDBOX"),
      false
    );
    assert.equal(sandboxInternalTransferPostAllowed(BOTH_ON, "SANDBOX"), true);
    assert.equal(sandboxInternalTransferPostAllowed(BOTH_ON, "LIVE"), false);
    assert.equal(sandboxInternalTransferPostAllowed({ ...LIVE_CLEARED }, "SANDBOX"), false);
    assert.equal(sandboxInternalTransferPostAllowed({ ...LIVE_CLEARED, ...BOTH_ON }, "LIVE"), false);

    const beforeWallet = process.env.NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET;
    const beforeTransfers = process.env.NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P;
    const gated = await runDocumentedSandboxInternalTransferPreview(request(), {
      env: {},
      postJournal: refusingPoster(),
    });
    assert.equal(gated.decision, "gated");
    assert.equal(gated.httpStatus, 403);
    assert.equal(gated.code, "SANDBOX_TRANSFER_GATED");
    assert.equal(gated.journalWritten, false);
    assert.equal(gated.posted, false);
    assert.equal(gated.settlementConfirmed, false);
    assert.equal(gated.providerCalled, false);
    assert.equal(gated.liveMoneyFlagsChanged, false);
    assert.equal(gated.preview?.journalEntryId, null);
    assert.equal(gated.preview?.secondLedger, false);
    assert.equal(gated.preview?.ledgerNamespace, "celewallet");
    assert.equal(gated.preview?.platformFeeMinor, "0");
    assert.equal(gated.preview?.amountMinor, "2500");
    assert.equal(process.env.NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET, beforeWallet);
    assert.equal(process.env.NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P, beforeTransfers);

    const liveFlagsOnly = await runDocumentedSandboxInternalTransferPreview(request(), {
      env: LIVE_CLEARED,
      postJournal: refusingPoster(),
    });
    assert.equal(liveFlagsOnly.journalWritten, false);
    assert.equal(liveFlagsOnly.posted, false);

    const walletOnly = await runDocumentedSandboxInternalTransferPreview(request(), {
      env: { NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET: "true" },
      postJournal: refusingPoster(),
    });
    assert.equal(walletOnly.journalWritten, false);

    const transfersOnly = await runDocumentedSandboxInternalTransferPreview(request(), {
      env: { NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P: "1" },
      postJournal: refusingPoster(),
    });
    assert.equal(transfersOnly.journalWritten, false);

    const liveEnvironment = await runDocumentedSandboxInternalTransferPreview(
      request({ environment: "LIVE" }),
      { env: BOTH_ON, postJournal: refusingPoster() }
    );
    assert.equal(liveEnvironment.code, "SANDBOX_ONLY");
    assert.equal(liveEnvironment.journalWritten, false);
    assert.equal(liveEnvironment.settlementConfirmed, false);
    assert.equal(liveEnvironment.providerCalled, false);
  });

  it("posts through the supplied existing-ledger writer only when both sandbox flags are enabled", async () => {
    let calls = 0;
    const fees = quoteCeleWalletFees(BigInt(2500), {
      ...DEFAULT_CELEWALLET_FEE_POLICIES.INTERNAL_WALLET_P2P,
      currency: "GHS",
    });
    const posted = await runDocumentedSandboxInternalTransferPreview(request(), {
      env: BOTH_ON,
      postJournal: async (input) => {
        calls += 1;
        assert.equal(input.environment, "SANDBOX");
        assert.equal(input.senderUserId, "user_sender");
        assert.equal(input.recipientUserId, "user_recipient");
        assert.equal(input.amountMinor, BigInt(2500));
        assert.equal(input.currency, "GHS");
        assert.equal(input.authorizationToken, "auth-token-preview");
        return {
          transactionId: "cwtx_test",
          journalEntryId: "cwj_test",
          reference: "CW-SBX-TEST",
          status: "COMPLETED",
        };
      },
    });
    assert.equal(calls, 1);
    assert.equal(posted.posted, true);
    assert.equal(posted.journalWritten, true);
    assert.equal(posted.settlementConfirmed, false);
    assert.equal(posted.providerCalled, false);
    assert.equal(posted.preview?.journalEntryId, "cwj_test");
    assert.equal(posted.preview?.platformFeeMinor, fees.platformFeeMinor.toString());
    assert.equal(posted.preview?.totalDebitMinor, fees.totalDebitMinor.toString());
    assert.equal(posted.preview?.secondLedger, false);

    await assert.rejects(
      () =>
        runDocumentedSandboxInternalTransferPreview(request(), {
          env: BOTH_ON,
          postJournal: async () => ({
            transactionId: "cwtx_empty",
            journalEntryId: "",
            reference: "CW-SBX-EMPTY",
            status: "COMPLETED",
          }),
        }),
      /did not return a journal entry/
    );
  });

  it("does not write a journal when the request is invalid", async () => {
    const invalid = await runDocumentedSandboxInternalTransferPreview(
      request({ amountMinor: 0, senderUserId: "same", recipientUserId: "same" }),
      { env: BOTH_ON, postJournal: refusingPoster() }
    );
    assert.equal(invalid.decision, "validation_error");
    assert.equal(invalid.journalWritten, false);
    assert.equal(invalid.preview, null);
  });

  it("keeps the HTTP preview on the sandbox environment and the existing transfer writer", () => {
    const src = readFileSync(
      new URL("../../../app/api/v2/celewallet/transfer/preview/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(src, /runDocumentedSandboxInternalTransferPreview/);
    assert.match(src, /environment:\s*"SANDBOX"/);
    assert.match(src, /executeInternalWalletTransfer/);
    assert.equal(src.includes("settlementConfirmed: true"), false);
    assert.equal(src.includes("providerCalled: true"), false);
  });
});
