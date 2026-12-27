import { NextResponse } from "next/server";
import { CeleWalletError } from "@/lib/celewallet/pg-pool";
import { customerWalletMessage } from "@/lib/celewallet/customer-messages";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CELEPAY_PRODUCT_NAME, celepayApiProduct, celepayCopy } from "@/lib/fintech/celepay-wallet";

/** Operator-facing readiness — never a blank page when ledger infra is missing. */
export function buildCeleWalletInfraReadiness() {
  const hasDatabaseUrl = Boolean(process.env.CELEWALLET_DATABASE_URL?.trim());
  const hasRedis = Boolean(process.env.REDIS_URL?.trim());
  const sandboxFlag = isEcosystemFeatureEnabled("sandboxWallet");
  const liveWallet = isEcosystemFeatureEnabled("liveWallet");
  return {
    product: celepayApiProduct(),
    environment: hasDatabaseUrl ? "CONFIGURED" : "NOT_CONFIGURED",
    liveFinancialGate: liveWallet ? "LIVE_FLAG_ON" : "BLOCKED_REGULATORY_GATE",
    regulatoryLock: liveWallet ? "REQUIRES_REVIEW" : "LOCKED",
    checks: {
      celewalletDatabaseUrl: hasDatabaseUrl ? "PRESENT" : "MISSING",
      redisUrl: hasRedis ? "PRESENT" : "MISSING",
      sandboxWalletFlag: sandboxFlag ? "ENABLED" : "DISABLED",
      liveWalletFlag: liveWallet ? "ENABLED" : "DISABLED",
      hostingerSqliteProductDb: celepayCopy("hostingerLedgerCheck", "en", {
        product: CELEPAY_PRODUCT_NAME,
      }),
    },
    operatorGuidance: [
      celepayCopy("operatorKeepLocked", "en"),
      celepayCopy("operatorLedgerLine", "en", { product: CELEPAY_PRODUCT_NAME }),
      celepayCopy("operatorRedis", "en"),
      celepayCopy("operatorNoSqlite", "en", { product: CELEPAY_PRODUCT_NAME }),
      celepayCopy("operatorPreferStaging", "en", { product: CELEPAY_PRODUCT_NAME }),
    ],
  };
}

export function celeWalletErrorResponse(
  error: unknown,
  audience: "customer" | "operator" = "customer"
) {
  const readiness = audience === "operator" ? buildCeleWalletInfraReadiness() : undefined;
  if (error instanceof CeleWalletError) {
    return NextResponse.json(
      {
        success: false,
        error:
          audience === "operator"
            ? error.message
            : customerWalletMessage(error.code, error.message),
        code: error.code,
        ...(readiness ? { readiness } : {}),
        ...(audience === "operator" && error.details ? { details: error.details } : {}),
      },
      { status: error.httpStatus }
    );
  }
  const message = error instanceof Error ? error.message : "Financial operation failed";
  const isConnError =
    /ECONNREFUSED|Can't reach database server|CELEWALLET_DATABASE_URL|denied access on the database|database `.+`|P1000|P1001|P1017/i.test(
      message
    );
  const code = isConnError ? "DATABASE_UNAVAILABLE" : "INTERNAL_ERROR";
  return NextResponse.json(
    {
      success: false,
      error:
        audience === "operator"
          ? isConnError
            ? celepayCopy("ledgerUnavailable", "en", { product: CELEPAY_PRODUCT_NAME })
            : "Unable to process financial request safely."
          : customerWalletMessage(code, message),
      code,
      ...(readiness ? { readiness } : {}),
    },
    { status: isConnError ? 503 : 500 }
  );
}
