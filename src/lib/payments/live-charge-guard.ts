/**
 * Decides whether this process may open a live card, mobile-money, or bank checkout.
 * Automated tests, explicit non-production classes, ephemeral sqlite files, and
 * local app URLs are refused even if CELEVENTIC_ALLOW_LIVE_PAYMENTS=1.
 *
 * Production after the sqlite cutover stores the live book at a `file:` URL
 * whose basename is `production.db`. That file is the live merchant book, not a
 * local copy. Preview databases, /tmp files, and any other sqlite name stay
 * refused even when the public origin is configured.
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
  const appUrl = `${env.NEXTAUTH_URL ?? ""} ${env.NEXT_PUBLIC_APP_URL ?? ""}`;
  if (appUrl.includes("127.0.0.1") || appUrl.includes("localhost")) {
    return "A local app URL cannot open a live payment.";
  }
  const database = env.DATABASE_URL ?? "";
  if (isLocalCopySqliteUrl(database)) {
    return "This database is a local copy. Live provider checkout is refused.";
  }
  if (paymentEnv === "production") return null;
  if (env.CELEVENTIC_ALLOW_LIVE_PAYMENTS === "1") {
    return "CELEVENTIC_ALLOW_LIVE_PAYMENTS does not open a live payment. Set CELEVENTIC_PAYMENT_ENV=production on the production host.";
  }
  const publicHost = /https:\/\/([a-z0-9.-]*\.)?celeventic\.com/i.test(appUrl);
  const postgres = database.startsWith("postgres");
  const liveSqlite = isLiveProductionSqliteUrl(database);
  const productionRuntime = (env.NODE_ENV ?? "").trim() === "production";
  if (publicHost && postgres) return null;
  if (publicHost && liveSqlite && productionRuntime) return null;
  return "Live provider checkout requires CELEVENTIC_PAYMENT_ENV=production on a public database.";
}

/** Disposable or non-production sqlite — never a live merchant book. */
export function isEphemeralSqliteUrl(database: string): boolean {
  if (!database) return false;
  if (database.includes("integration-test.db")) return true;
  if (/\/tmp\/[^/?]+\.db/.test(database)) return true;
  if (database.includes(":memory:")) return true;
  return false;
}

export function isLiveProductionSqliteUrl(database: string): boolean {
  if (!database.startsWith("file:")) return false;
  if (isEphemeralSqliteUrl(database)) return false;
  const path = database.slice("file:".length).split("?")[0];
  return /(^|[\\/])production\.db$/.test(path);
}

export function isLocalCopySqliteUrl(database: string): boolean {
  if (!database.startsWith("file:")) return false;
  return !isLiveProductionSqliteUrl(database);
}
