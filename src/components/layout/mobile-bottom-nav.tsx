"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Calendar, Store, MessageSquare, UserCircle, Compass, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

const LEGACY_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "dashboard.mobile_nav_home", fallback: "Home", icon: Home, exact: true },
  { href: "/dashboard/events", labelKey: "dashboard.mobile_nav_events", fallback: "Events", icon: Calendar, exact: false },
  { href: "/marketplace", labelKey: "dashboard.mobile_nav_marketplace", fallback: "Market", icon: Store, exact: false },
  { href: "/dashboard/messages", labelKey: "dashboard.mobile_nav_messages", fallback: "Messages", icon: MessageSquare, exact: false },
  { href: "/dashboard/settings", labelKey: "dashboard.mobile_nav_profile", fallback: "Profile", icon: UserCircle, exact: false },
] as const;

/**
 * Unified 5-pillar ecosystem navigation shell behind feature flag:
 * Home | Discover | Scan | Messages | You
 * Preserves legacy routes until regression acceptance completes.
 */
const UNIFIED_NAV_ITEMS = [
  { href: "/dashboard", labelKey: "dashboard.mobile_nav_home", fallback: "Home", icon: Home, exact: true },
  { href: "/dashboard/discover", labelKey: "ecosystem.nav_discover", fallback: "Discover", icon: Compass, exact: false },
  { href: "/dashboard/scan", labelKey: "ecosystem.nav_scan", fallback: "Scan", icon: ScanLine, exact: false },
  { href: "/dashboard/messages", labelKey: "dashboard.mobile_nav_messages", fallback: "Messages", icon: MessageSquare, exact: false },
  { href: "/dashboard/ecosystem", labelKey: "ecosystem.nav_you", fallback: "You", icon: UserCircle, exact: false },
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
        "lg:hidden pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 transition-[transform,translate] duration-300 ease-out motion-reduce:transition-none",
        "pb-[max(0.35rem,env(safe-area-inset-bottom))]"
      )}
      style={{ transform: tucked ? "translateY(calc(100% + 0.5rem))" : "translateY(0)" }}
      aria-label="Main navigation"
      data-tour="nav-browse-mobile"
      data-tucked={tucked ? "true" : "false"}
      onFocusCapture={() => setTucked(false)}
    >
      <div className="pointer-events-auto mx-auto flex min-h-[56px] max-w-md items-stretch justify-around overflow-hidden rounded-full border border-slate-200/80 bg-white/95 shadow-[0_8px_24px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95">
        {navItems.map((item) => {
          const active = isActive(item.href.split("#")[0], item.exact);
          const Icon = item.icon;
          const translated = t(item.labelKey);
          const label = translated && translated !== item.labelKey ? translated : item.fallback;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                // Phase 10.2G: keep dock targets ≥44×44 CSS px (use 48 for thumb comfort).
                "flex min-h-[48px] min-w-[48px] flex-1 flex-col items-center justify-center gap-0.5 px-1.5 py-1 text-[11px] font-semibold leading-none transition-colors motion-reduce:transition-none touch-manipulation",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B8A83]",
                active
                  ? "text-[#0B8A83] dark:text-[#2DD4BF]"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              )}
              aria-current={active ? "page" : undefined}
              aria-label={label}
            >
              <Icon className={cn("h-5 w-5 shrink-0", active && "text-[#0B8A83] dark:text-[#2DD4BF]")} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              <span className="max-w-full truncate whitespace-nowrap" aria-hidden="true">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
