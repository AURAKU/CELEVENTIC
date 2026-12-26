"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CeleventicIcon, type CeleventicIconId } from "@/components/icons/celeventic-icon";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

const LEGACY_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "ecosystem.nav_home", fallback: "Home", iconId: "nav-home" as CeleventicIconId, exact: true, prominent: false },
  { href: "/dashboard/events", labelKey: "dashboard.mobile_nav_events", fallback: "Events", iconId: "events-calendar" as CeleventicIconId, exact: false, prominent: false },
  { href: "/celemarket", labelKey: "dashboard.mobile_nav_marketplace", fallback: "CeleMarket", iconId: "marketplace-bag" as CeleventicIconId, exact: false, prominent: false },
  { href: "/dashboard/messages", labelKey: "ecosystem.nav_messages", fallback: "Messages", iconId: "celeme-bubble" as CeleventicIconId, exact: false, prominent: false },
  { href: "/dashboard/settings", labelKey: "dashboard.mobile_nav_profile", fallback: "Profile", iconId: "nav-you" as CeleventicIconId, exact: false, prominent: false },
] as const;

/**
 * Unified 5-pillar ecosystem navigation shell behind feature flag:
 * Home | Discover | Scan | Messages | You
 * Preserves legacy routes until regression acceptance completes.
 */
const UNIFIED_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "ecosystem.nav_home", fallback: "Home", iconId: "nav-home" as CeleventicIconId, exact: true, prominent: false },
  { href: "/dashboard/discover", labelKey: "ecosystem.nav_discover", fallback: "Discover", iconId: "nav-discover" as CeleventicIconId, exact: false, prominent: false },
  { href: "/dashboard/scan", labelKey: "ecosystem.nav_scan", fallback: "Scan", iconId: "scan-qr" as CeleventicIconId, exact: false, prominent: true },
  { href: "/dashboard/messages", labelKey: "ecosystem.nav_messages", fallback: "Messages", iconId: "celeme-bubble" as CeleventicIconId, exact: false, prominent: false },
  { href: "/dashboard/ecosystem", labelKey: "ecosystem.nav_you", fallback: "You", iconId: "nav-you" as CeleventicIconId, exact: false, prominent: false },
] as const;

function readScrollY() {
  return Math.max(window.scrollY, document.documentElement.scrollTop, 0);
}

export function MobileBottomNav({ unifiedNav }: { unifiedNav?: boolean } = {}) {
  const pathname = usePathname();
  const { t } = useLocale();
  const [tucked, setTucked] = useState(false);
  // Prefer server-passed prop (supports runtime ECOSYSTEM_UNIFIED_NAV + dev default).
  // Client NEXT_PUBLIC fallback remains for static/edge cases without layout prop.
  const useUnifiedShell =
    unifiedNav ??
    (process.env.NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV === "true" ||
      process.env.NODE_ENV === "development");
  const navItems = useUnifiedShell ? UNIFIED_NAV_ITEMS : LEGACY_NAV_ITEMS;

  const hidden =
    pathname.startsWith("/dashboard/getting-started") ||
    pathname.startsWith("/vendor/onboarding");

  useEffect(() => {
    setTucked(false);
  }, [pathname]);

  useEffect(() => {
    if (hidden) {
      delete document.documentElement.dataset.mobileDock;
      return;
    }
    document.documentElement.dataset.mobileDock = tucked ? "tucked" : "shown";
    return () => {
      delete document.documentElement.dataset.mobileDock;
    };
  }, [hidden, tucked]);

  useEffect(() => {
    if (hidden) return;
    let lastY = readScrollY();
    let ticking = false;

    function update() {
      ticking = false;
      const y = readScrollY();
      const delta = y - lastY;
      lastY = y;
      setTucked((isTucked) => {
        if (y < 24) return false;
        if (delta > 6) return true;
        if (delta < -6) return false;
        return isTucked;
      });
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [hidden]);

  if (hidden) return null;

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  }

  return (
    <nav
      className={cn(
        "md:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[70] px-2 transition-[transform,translate] duration-300 ease-out motion-reduce:transition-none",
        "pb-[max(0.35rem,env(safe-area-inset-bottom))]"
      )}
      style={{ transform: tucked ? "translateY(calc(100% + 0.5rem))" : "translateY(0)" }}
      aria-label={t("ecosystem.nav_main")}
      data-tour="nav-browse-mobile"
      data-tucked={tucked ? "true" : "false"}
      onFocusCapture={() => setTucked(false)}
    >
      <div className="pointer-events-auto mx-auto flex min-h-[72px] max-w-md items-end justify-around overflow-visible rounded-full border border-slate-300 bg-white px-1 pb-1 shadow-[0_8px_24px_rgba(15,23,42,0.12)] dark:border-slate-600 dark:bg-slate-950">
        {navItems.map((item) => {
          const active = isActive(item.href.split("#")[0], item.exact);
          const translated = t(item.labelKey);
          const label = translated && translated !== item.labelKey ? translated : item.fallback;
          const prominent = "prominent" in item && item.prominent;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[48px] min-w-[48px] flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[10px] font-semibold leading-tight transition-colors motion-reduce:transition-none touch-manipulation",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B8A83]",
                prominent && "-mt-3",
                active
                  ? "text-[#0B6E68] dark:text-[#5EEAD4]"
                  : "text-slate-800 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white"
              )}
              aria-current={active ? "page" : undefined}
              aria-label={label}
            >
              <span
                className={cn(
                  "flex items-center justify-center",
                  prominent
                    ? "h-12 w-12 rounded-full bg-[#0B6E68] text-white shadow-md"
                    : "h-7 w-7"
                )}
              >
                <CeleventicIcon
                  id={item.iconId}
                  size={prominent ? 26 : 24}
                  tone={prominent ? "inherit" : "duotone"}
                  motion={prominent}
                  className={cn(!prominent && active && "text-[#0B6E68] dark:text-[#5EEAD4]")}
                />
              </span>
              <span className="max-w-[4.4rem] whitespace-normal text-center" aria-hidden="true">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
