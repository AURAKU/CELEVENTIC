import { NextResponse } from "next/server";
import { CeleWalletError } from "@/lib/celewallet/pg-pool";

export function celeWalletErrorResponse(error: unknown) {
  if (error instanceof CeleWalletError) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
        code: error.code,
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
    },
    { status: isConnError ? 503 : 500 }
  );
}
