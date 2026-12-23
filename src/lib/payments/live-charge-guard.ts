/**
 * Decides whether this process may open a live card, mobile-money, or bank checkout.
 * A test runner, an explicit non-production class, a local database file, and the
 * integration preview are refused even if CELEVENTIC_ALLOW_LIVE_PAYMENTS=1.
 * An unset class still allows a public Postgres host so current production
 * checkouts keep working until that host sets CELEVENTIC_PAYMENT_ENV=production.
 */
export function livePaymentNetworkRefusal(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string | null {
  if (env.NODE_TEST_CONTEXT || env.VITEST) {
    return "Automated tests cannot open a live payment.";
  }
  const paymentEnv = (env.CELEVENTIC_PAYMENT_ENV ?? "").trim().toLowerCase();
  if (paymentEnv === "test" || paymentEnv === "integration" || paymentEnv === "sandbox") {
    return `Payment environment ${paymentEnv} cannot open a live payment.`;
  }
  const database = env.DATABASE_URL ?? "";
  if (database.includes("integration-test.db") || /\/tmp\/[^/]+\.db/.test(database) || database.startsWith("file:")) {
    return "This database is a local copy. Live provider checkout is refused.";
  }
  const appUrl = `${env.NEXTAUTH_URL ?? ""} ${env.NEXT_PUBLIC_APP_URL ?? ""}`;
  if (appUrl.includes("127.0.0.1") || appUrl.includes("localhost")) {
    return "A local app URL cannot open a live payment.";
  }
  if (paymentEnv === "production") return null;
  if (env.CELEVENTIC_ALLOW_LIVE_PAYMENTS === "1") {
    return "CELEVENTIC_ALLOW_LIVE_PAYMENTS does not open a live payment. Set CELEVENTIC_PAYMENT_ENV=production on the production host.";
  }
  const publicHost = /https:\/\/([a-z0-9.-]*\.)?celeventic\.com/i.test(appUrl);
  const postgres = database.startsWith("postgres");
  if (publicHost && postgres) return null;
  return "Live provider checkout requires CELEVENTIC_PAYMENT_ENV=production on a public database.";
}
