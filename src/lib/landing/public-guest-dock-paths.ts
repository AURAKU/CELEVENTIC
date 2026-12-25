/**
 * Routes where the public guest dock (Home / Discover / Scan / Messages / Account) is shown.
 * Excludes dashboard, admin, auth, and immersive guest flows (invite portal, cards, etc.).
 */
const DENY_PREFIXES = [
  "/dashboard",
  "/admin",
  "/auth",
  "/invite/",
  "/memory",
  "/gift",
  "/card/",
  "/vendor-pass",
  "/vendor/",
  "/shop/",
  "/tickets/orders",
  "/scan/palm",
] as const;

const ALLOW_PREFIXES = [
  "/pricing",
  "/guide",
  "/legal/",
  "/invitations",
  "/templates",
  "/marketplace",
  "/experience",
  "/digital-cards",
  "/tickets/catalogue",
  "/celemarket",
] as const;

export function shouldShowPublicGuestDock(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname.startsWith("/qr/") && pathname !== "/qr/scan") return false;
  for (const prefix of DENY_PREFIXES) {
    const exact = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
    if (pathname === exact || pathname.startsWith(prefix)) return false;
  }
  if (pathname === "/" || pathname === "/discover" || pathname === "/qr/scan") return true;
  return ALLOW_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}