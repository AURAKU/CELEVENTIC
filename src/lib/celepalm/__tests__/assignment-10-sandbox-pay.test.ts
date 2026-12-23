import { isolatedSqlite } from "@/services/celewallet/__tests__/isolated-sqlite-preload";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import {
  CeleWalletError,
  disconnectAllCeleWalletPgClients,
  getCeleWalletPgClient,
} from "@/lib/celewallet/pg-pool";
import {
  authorizeTransactionWithPin,
  setOrCreatePaymentPin,
} from "@/services/celewallet/payment-auth.service";
import { creditSandboxWallet } from "@/services/celewallet/ledger-engine.service";
import { executeInternalWalletTransfer } from "@/services/celewallet/transfer.service";
import { attemptCelePalmPaymentRecipientDiscovery } from "@/lib/celepalm/payment-journey";

void isolatedSqlite;

const RUN = `a10palm_${randomUUID().slice(0, 8)}`;
const PAYER = `usr_pay_${RUN}`;
const RECIPIENT = `usr_rcp_${RUN}`;
const PIN = "2580";
const pg = getCeleWalletPgClient(
  process.env.CELEWALLET_DATABASE_URL ||
    "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30"
);

before(async () => {
  process.env.CELEWALLET_DATABASE_URL =
    process.env.CELEWALLET_DATABASE_URL ||
    "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30";
  await setOrCreatePaymentPin(PAYER, PIN, pg);
  await creditSandboxWallet(
    {
      userId: PAYER,
      amountMinor: BigInt(5_000),
      currency: "GHS",
      idempotencyKey: `init:${PAYER}`,
      actorUserId: PAYER,
      correlationId: `corr-${RUN}`,
    },
    pg
  );
});

after(async () => {
  await disconnectAllCeleWalletPgClients();
});

test("palm match failure cannot settle; PIN path still authorizes a sandbox transfer", async () => {
  const palm = await attemptCelePalmPaymentRecipientDiscovery({
    signedIn: true,
    body: { captureAttempted: true },
  });
  assert.equal(palm.recipientResolved, false);
  assert.equal(palm.paymentCreated, false);
  assert.equal(palm.paymentExecuted, false);
  assert.equal(palm.debitAuthorized, false);

  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: PAYER,
          recipientUserId: RECIPIENT,
          amountMinor: BigInt(200),
          currency: "GHS",
          idempotencyKey: `palm-fail:${RUN}`,
          authorizationToken: "palm-recognition-is-not-a-token",
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError
  );

  const auth = await authorizeTransactionWithPin(
    {
      userId: PAYER,
      pin: PIN,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: RECIPIENT,
      amountMinor: BigInt(200),
      currency: "GHS",
    },
    pg
  );
  const transfer = await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: PAYER,
      recipientUserId: RECIPIENT,
      amountMinor: BigInt(200),
      currency: "GHS",
      idempotencyKey: `pin-ok:${RUN}`,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  assert.ok(transfer.transactionId);
});
