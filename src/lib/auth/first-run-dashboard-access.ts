/**
 * Dashboard paths a signed-in consumer may open before first-run onboarding
 * is finished. Every other /dashboard path still goes to getting-started.
 * Session checks stay in middleware; this list does not admit anonymous users.
 */
const FIRST_RUN_DASHBOARD_PREFIXES = [
  "/dashboard/getting-started",
  "/dashboard/help",
  "/dashboard/events",
  "/dashboard/settings",
  "/dashboard/invitations",
  "/dashboard/messages",
  "/dashboard/guests",
  "/dashboard/design-studio",
  "/dashboard/business-card",
  "/dashboard/qr-admission",
  "/dashboard/scan",
] as const;

function pathnameOnly(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0] ?? pathname;
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/";
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function isFirstRunDashboardPath(pathname: string): boolean {
  const path = pathnameOnly(pathname);
  if (path === "/dashboard") return true;
  return FIRST_RUN_DASHBOARD_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

/**
 * Same decision as the general onboarding gate: account type is set, onboarding
 * is unfinished, and the path is not on the first-run list. Vendors and accounts
 * that still need an intent use their own redirects.
 */
export function incompleteOnboardingRedirectsToGettingStarted(input: {
  pathname: string;
  onboardingCompletedAt?: string | Date | null;
  isVendor: boolean;
  accountType?: string | null;
}): boolean {
  if (input.isVendor) return false;
  if (!input.accountType) return false;
  if (input.onboardingCompletedAt) return false;
  if (!input.pathname.startsWith("/dashboard")) return false;
  return !isFirstRunDashboardPath(input.pathname);
}
