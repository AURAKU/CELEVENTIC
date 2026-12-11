/**
 * Stops automated tests and the local integration database from opening a
 * live card, mobile-money, or bank checkout. A production host with its own
 * database and public URL is unchanged.
 */
export function livePaymentNetworkRefusal(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.CELEVENTIC_ALLOW_LIVE_PAYMENTS === "1") return null;
  if (env.NODE_TEST_CONTEXT) {
    return "Automated tests cannot open a live payment.";
  }
  const database = env.DATABASE_URL ?? "";
  if (database.includes("integration-test.db") || /\/tmp\/[^/]+\.db/.test(database)) {
    return "This database is a local copy. Live provider checkout is refused.";
  }
  const appUrl = `${env.NEXTAUTH_URL ?? ""} ${env.NEXT_PUBLIC_APP_URL ?? ""}`;
  if (appUrl.includes("127.0.0.1:3025") || appUrl.includes("localhost:3025")) {
    return "The integration preview cannot open a live payment.";
  }
  return null;
}
