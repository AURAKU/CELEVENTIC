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
  consumeTransactionAuthTokenInTx,
} from "@/services/celewallet/payment-auth.service";
import {
  creditSandboxWallet,
  reconcileCeleWalletLedger,
} from "@/services/celewallet/ledger-engine.service";
import { executeInternalWalletTransfer } from "@/services/celewallet/transfer.service";
import { withCeleWalletTx } from "@/lib/celewallet/pg-pool";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";

void isolatedSqlite;

const RUN = `authz_${randomUUID().slice(0, 8)}`;
const USER_A = `usr_a_${RUN}`;
const USER_B = `usr_b_${RUN}`;
const USER_C = `usr_c_${RUN}`;
const PIN = "2580";
const pg = getCeleWalletPgClient(
  process.env.CELEWALLET_DATABASE_URL ||
    "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30"
);

before(async () => {
  process.env.CELEWALLET_DATABASE_URL =
    process.env.CELEWALLET_DATABASE_URL ||
    "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30";
  await setOrCreatePaymentPin(USER_A, PIN, pg);
  await setOrCreatePaymentPin(USER_B, PIN, pg);
  await creditSandboxWallet(
    {
      userId: USER_A,
      amountMinor: BigInt(5_000),
      currency: "GHS",
      idempotencyKey: `init:${USER_A}`,
      actorUserId: USER_A,
      correlationId: `corr-${RUN}`,
    },
    pg
  );
});

after(async () => {
  await disconnectAllCeleWalletPgClients();
  const { redis } = await import("@/lib/redis");
  redis?.disconnect();
});

test("incorrect PIN is refused and lockout engages after repeated failures", async () => {
  await assert.rejects(
    () =>
      authorizeTransactionWithPin(
        {
          userId: USER_B,
          pin: "2581",
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: USER_A,
          amountMinor: BigInt(100),
          currency: "GHS",
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "PIN_INVALID"
  );

  for (let i = 0; i < 4; i += 1) {
    await assert.rejects(() =>
      authorizeTransactionWithPin(
        {
          userId: USER_B,
          pin: "2581",
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: USER_A,
          amountMinor: BigInt(100),
          currency: "GHS",
        },
        pg
      )
    );
  }
  await assert.rejects(
    () =>
      authorizeTransactionWithPin(
        {
          userId: USER_B,
          pin: PIN,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: USER_A,
          amountMinor: BigInt(100),
          currency: "GHS",
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "PIN_LOCKED"
  );
});

test("changed amount, changed recipient, replay, and concurrent consumption are refused", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(400),
      currency: "GHS",
    },
    pg
  );

  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(401),
          currency: "GHS",
          idempotencyKey: `changed-amount:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError
  );

  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_C,
          amountMinor: BigInt(400),
          currency: "GHS",
          idempotencyKey: `changed-recipient:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) =>
      err instanceof CeleWalletError &&
      (err.code === "RECIPIENT_SUBSTITUTION_BLOCKED" || err.code === "AUTH_TOKEN_INVALID")
  );

  const transfer = await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: USER_A,
      recipientUserId: USER_B,
      amountMinor: BigInt(400),
      currency: "GHS",
      idempotencyKey: `ok:${RUN}`,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  assert.ok(transfer.transactionId);

  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(400),
          currency: "GHS",
          idempotencyKey: `replay:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "AUTH_TOKEN_REPLAYED"
  );

  const concurrentAuth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(150),
      currency: "GHS",
    },
    pg
  );
  const results = await Promise.allSettled([
    withCeleWalletTx(
      (tx) =>
        consumeTransactionAuthTokenInTx(tx, {
          userId: USER_A,
          authorizationToken: concurrentAuth.authorizationToken,
          expectedPurpose: "INTERNAL_TRANSFER",
          expectedRecipientUserId: USER_B,
          expectedAmountMinor: BigInt(150),
          expectedCurrency: "GHS",
          expectedDetailsHash: hashTransactionAuthorizationDetails({
            payerUserId: USER_A,
            recipientUserId: USER_B,
            amountMinor: "150",
            currency: "GHS",
            feeMinor: "0",
            paymentSource: "WALLET",
            action: "INTERNAL_TRANSFER",
            purpose: "INTERNAL_TRANSFER",
          }),
        }),
      { client: pg }
    ),
    withCeleWalletTx(
      (tx) =>
        consumeTransactionAuthTokenInTx(tx, {
          userId: USER_A,
          authorizationToken: concurrentAuth.authorizationToken,
          expectedPurpose: "INTERNAL_TRANSFER",
          expectedRecipientUserId: USER_B,
          expectedAmountMinor: BigInt(150),
          expectedCurrency: "GHS",
        }),
      { client: pg }
    ),
  ]);
  const fulfilled = results.filter((row) => row.status === "fulfilled");
  const rejected = results.filter((row) => row.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);

  const recon = await reconcileCeleWalletLedger("SANDBOX", pg);
  assert.equal(recon.unbalancedJournals, 0);
  assert.equal(recon.reconciled, true);
});

test("high-risk rate limiting refuses excess attempts", async () => {
  const key = `authz-rl-${RUN}`;
  for (let i = 0; i < 3; i += 1) {
    const allowed = await rateLimitHighRisk(key, 3, 60);
    assert.equal(allowed.success, true);
  }
  const blocked = await rateLimitHighRisk(key, 3, 60);
  assert.equal(blocked.success, false);
});
