import { getAppUrlFromEnv } from "@/lib/app-url";
import { CELEYOU_HARDWARE_PAYMENT_KIND } from "@/lib/celeyou-hardware/types";
import { minorToGhs } from "@/lib/celeyou-hardware/pricing";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { isCheckoutMethodId } from "@/lib/payments/checkout-methods";
import { paymentService, PaymentProviderError } from "@/services/payments/payment.service";
import {
  attachPaymentReference,
  confirmHardwarePayment,
  createOrderFromCart,
  findOrderById,
  markHardwarePaymentFailed,
} from "./commerce.service";
import type { DeliveryAddress, HardwareOrder } from "@/lib/celeyou-hardware/types";

export async function startHardwareCheckout(input: {
  userId?: string | null;
  guestToken?: string | null;
  email: string;
  phone?: string | null;
  kind: HardwareOrder["kind"];
  address: DeliveryAddress;
  method?: unknown;
  clientTotalMinor?: number;
  payWithWallet?: boolean;
  walletPin?: string | null;
}) {
  const created = await createOrderFromCart({
    userId: input.userId,
    guestToken: input.guestToken,
    email: input.email,
    phone: input.phone,
    kind: input.kind,
    address: input.address,
    clientTotalMinor: input.clientTotalMinor,
  });

  if (input.payWithWallet) {
    const wallet = await trySandboxWalletDebit({
      userId: input.userId ?? null,
      pin: input.walletPin ?? null,
      amountMinor: created.totalMinor,
      orderId: created.orderId,
    });
    if (!wallet.ok) {
      return {
        ...created,
        wallet,
        authorizationUrl: null as string | null,
        paymentReference: null as string | null,
      };
    }
    const paid = await confirmHardwarePayment({
      orderId: created.orderId,
      amountMinor: created.totalMinor,
      currency: "GHS",
      channel: "celewallet_sandbox",
      paymentId: wallet.journalId,
    });
    return {
      ...created,
      order: paid,
      wallet,
      authorizationUrl: null,
      paymentReference: wallet.journalId,
      paid: true,
    };
  }

  const method = isCheckoutMethodId(input.method) ? input.method : undefined;
  try {
    const result = await paymentService.initializePayment(
      input.userId ?? undefined,
      null,
      "ADVERTISING",
      {
        amount: minorToGhs(created.totalMinor),
        amountMinor: created.totalMinor,
        currency: "GHS",
        email: input.email,
        purpose: "ADVERTISING",
        method,
        callbackUrl: `${getAppUrlFromEnv()}/celeyou/shop/orders/${created.order.reference}?payment=callback`,
        metadata: {
          kind: CELEYOU_HARDWARE_PAYMENT_KIND,
          orderId: created.orderId,
          reference: created.order.reference,
          userId: input.userId ?? null,
          totalMinor: created.totalMinor,
          currency: "GHS",
        },
      },
      { idempotencyKey: `celeyou-hardware-${created.orderId}` }
    );
    await attachPaymentReference(created.orderId, result.reference);
    return {
      ...created,
      wallet: null,
      authorizationUrl: result.authorizationUrl ?? null,
      paymentReference: result.reference,
      paid: false,
    };
  } catch (error) {
    const failed = await markHardwarePaymentFailed(created.orderId);
    return {
      ...created,
      order: failed,
      wallet: null,
      authorizationUrl: null,
      paymentReference: null,
      paid: false,
      paymentError:
        error instanceof PaymentProviderError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Checkout could not start.",
    };
  }
}

async function trySandboxWalletDebit(input: {
  userId: string | null;
  pin: string | null;
  amountMinor: number;
  orderId: string;
}): Promise<
  | { ok: true; journalId: string; environment: "SANDBOX"; liveMoney: false }
  | { ok: false; reason: string; liveMoney: false }
> {
  if (!input.userId) {
    return { ok: false, reason: "Guests pay with card, mobile money, or bank transfer.", liveMoney: false };
  }
  if (isEcosystemFeatureEnabled("liveMerchantCollections") || isEcosystemFeatureEnabled("liveWallet")) {
    return {
      ok: false,
      reason: "Live CeleWallet merchant collections stay locked. Use Paystack or fund methods that are already authorized.",
      liveMoney: false,
    };
  }
  if (!isEcosystemFeatureEnabled("sandboxWallet")) {
    return {
      ok: false,
      reason: "CeleWallet checkout is unavailable until the sandbox or live wallet gate is open. Pay with Paystack.",
      liveMoney: false,
    };
  }
  if (!input.pin) {
    return { ok: false, reason: "Enter your Payment PIN to use the sandbox CeleWallet balance.", liveMoney: false };
  }
  try {
    const { verifyPaymentPin } = await import("@/services/celewallet/payment-auth.service");
    const { ensureSystemLedgerAccount, ensureUserWalletBuckets, postJournalEntry } = await import(
      "@/services/celewallet/ledger-engine.service"
    );
    await verifyPaymentPin(input.userId, input.pin);
    const buckets = await ensureUserWalletBuckets("SANDBOX", input.userId, "GHS");
    if (buckets.availableMinor < BigInt(input.amountMinor)) {
      return {
        ok: false,
        reason: "Sandbox wallet balance is insufficient. Choose Paystack or add sandbox funds.",
        liveMoney: false,
      };
    }
    const platform = await ensureSystemLedgerAccount("SANDBOX", "PLATFORM_OPERATIONS", "GHS");
    const amountMinor = BigInt(input.amountMinor);
    const posted = await postJournalEntry({
      environment: "SANDBOX",
      idempotencyKey: `celeyou-hardware-${input.orderId}`,
      currency: "GHS",
      entryType: "MERCHANT_PAYMENT",
      reference: input.orderId,
      correlationId: input.orderId,
      actorUserId: input.userId,
      description: "CeleYou hardware sandbox wallet debit. Not live money.",
      lines: [
        {
          accountId: buckets.accountIds.available,
          direction: "DEBIT",
          amountMinor,
          currency: "GHS",
          memo: "Sandbox CeleYou hardware purchase",
        },
        {
          accountId: platform.id,
          direction: "CREDIT",
          amountMinor,
          currency: "GHS",
          memo: "Sandbox platform collection",
        },
      ],
    });
    return {
      ok: true,
      journalId: posted.journalEntryId,
      environment: "SANDBOX",
      liveMoney: false,
    };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "CeleWallet ledger is unavailable.",
      liveMoney: false,
    };
  }
}

export async function confirmHardwareCheckoutReference(reference: string) {
  const payment = await paymentService.confirmCheckoutReference(reference);
  if (payment.status !== "SUCCESSFUL") {
    return { paymentStatus: payment.status, order: null };
  }
  const meta = payment.metadata as Record<string, unknown> | null;
  if (meta?.kind !== CELEYOU_HARDWARE_PAYMENT_KIND) {
    return { paymentStatus: payment.status, order: null };
  }
  const amountMinor =
    typeof meta.totalMinor === "number" ? meta.totalMinor : Math.round(Number(payment.amount) * 100);
  const order = await confirmHardwarePayment({
    paymentReference: reference,
    orderId: typeof meta.orderId === "string" ? meta.orderId : undefined,
    paymentId: payment.id,
    amountMinor,
    currency: payment.currency,
    channel: "paystack",
  });
  return { paymentStatus: payment.status, order };
}

export async function markHardwarePaidFromVerifiedPayment(payment: {
  id: string;
  reference: string;
  amount: unknown;
  currency: string;
  metadata: unknown;
}) {
  const meta = payment.metadata as Record<string, unknown> | null;
  if (meta?.kind !== CELEYOU_HARDWARE_PAYMENT_KIND) return;
  const orderId = typeof meta.orderId === "string" ? meta.orderId : "";
  const existing = orderId ? await findOrderById(orderId) : null;
  const amountMinor =
    typeof meta.totalMinor === "number"
      ? meta.totalMinor
      : existing?.totalMinor ?? Math.round(Number(payment.amount) * 100);
  await confirmHardwarePayment({
    orderId: orderId || undefined,
    paymentReference: payment.reference,
    paymentId: payment.id,
    amountMinor,
    currency: payment.currency || "GHS",
    channel: "paystack",
  });
}
