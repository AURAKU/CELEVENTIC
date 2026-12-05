import { NextResponse } from "next/server";
import { CeleWalletError } from "@/lib/celewallet/pg-pool";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";

/** Operator-facing readiness — never a blank page when ledger infra is missing. */
export function buildCeleWalletInfraReadiness() {
  const hasDatabaseUrl = Boolean(process.env.CELEWALLET_DATABASE_URL?.trim());
  const hasRedis = Boolean(process.env.REDIS_URL?.trim());
  const sandboxFlag = isEcosystemFeatureEnabled("sandboxWallet");
  const liveWallet = isEcosystemFeatureEnabled("liveWallet");
  return {
    environment: hasDatabaseUrl ? "CONFIGURED" : "NOT_CONFIGURED",
    liveFinancialGate: liveWallet ? "LIVE_FLAG_ON" : "BLOCKED_REGULATORY_GATE",
    regulatoryLock: liveWallet ? "REQUIRES_REVIEW" : "LOCKED",
    checks: {
      celewalletDatabaseUrl: hasDatabaseUrl ? "PRESENT" : "MISSING",
      redisUrl: hasRedis ? "PRESENT" : "MISSING",
      sandboxWalletFlag: sandboxFlag ? "ENABLED" : "DISABLED",
      liveWalletFlag: liveWallet ? "ENABLED" : "DISABLED",
      hostingerSqliteProductDb: "SEPARATE — does not host CeleWallet ledger",
    },
    operatorGuidance: [
      "Keep the regulatory / live-money gate locked until written BoG/PSP approval.",
      "CeleWallet ledger requires an isolated PostgreSQL 16 database (CELEWALLET_DATABASE_URL).",
      "High-risk PIN/transfer rate limits require Redis (REDIS_URL) in production.",
      "Do not point CeleWallet at the Hostinger SQLite production.db file.",
      "Prefer AWS staging / AWS-1 for CeleWallet sandbox operations before any live enablement.",
    ],
  };
}

export function celeWalletErrorResponse(error: unknown) {
  const readiness = buildCeleWalletInfraReadiness();
  if (error instanceof CeleWalletError) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        code: error.code,
        readiness,
        ...(error.details ? { details: error.details } : {}),
      },
      { status: error.httpStatus }
    );
  }
  const message = error instanceof Error ? error.message : "Financial operation failed";
  const isConnError =
    /ECONNREFUSED|Can't reach database server|CELEWALLET_DATABASE_URL/i.test(message);
  return NextResponse.json(
    {
      success: false,
      error: isConnError
        ? "Isolated CeleWallet PostgreSQL ledger database is currently unavailable."
        : "Unable to process financial request safely.",
      code: isConnError ? "DATABASE_UNAVAILABLE" : "INTERNAL_ERROR",
      readiness,
    },
    { status: isConnError ? 503 : 500 }
  );
}
