"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { House, QrCode, UserRound, Wallet } from "lucide-react";
import { CeleMeMarkIcon } from "@/components/landing/celeme-mark-icon";
import { useLocale } from "@/components/i18n/locale-provider";
import { shouldShowPublicGuestDock } from "@/lib/landing/public-guest-dock-paths";
import { cn } from "@/lib/utils";

type DockIconId = "home" | "celepay" | "scan" | "messages" | "account";

type DockItem = {
  href: string;
  key: string;
  icon: DockIconId;
};

function isDockItemActive(icon: DockIconId, pathname: string, href: string): boolean {
  if (icon === "home") return pathname === "/";
  if (icon === "celepay") {
    return pathname.startsWith("/dashboard/celepay") || pathname.startsWith("/dashboard/wallet");
  }
  if (icon === "scan") return pathname === "/qr/scan" || pathname === "/dashboard/scan";
  if (icon === "messages") return pathname.startsWith("/dashboard/messages");
  if (icon === "account") {
    return (
      pathname.startsWith("/dashboard/ecosystem") ||
      pathname === "/dashboard" ||
      (pathname.startsWith("/auth/login") && href.includes("/dashboard"))
    );
  }
  return pathname === href;
}

function buildDockItems(celepayHref: string, messagesHref: string, accountHref: string): DockItem[] {
  return [
    { href: "/", key: "landing.home_dock_home", icon: "home" },
    { href: celepayHref, key: "landing.home_dock_celepay", icon: "celepay" },
    { href: "/qr/scan", key: "landing.home_dock_scan", icon: "scan" },
    { href: messagesHref, key: "landing.home_dock_messages", icon: "messages" },
    { href: accountHref, key: "landing.home_dock_account", icon: "account" },
  ];
}

/** Public guest super-app dock — mobile bottom pill + desktop companion. */
export function HomeDock() {
  const pathname = usePathname();
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated" && Boolean(session?.user);
  const show = shouldShowPublicGuestDock(pathname);

  const celepayHref = signedIn
    ? "/dashboard/celepay"
    : "/auth/login?callbackUrl=%2Fdashboard%2Fcelepay";
  const messagesHref = signedIn
    ? "/dashboard/messages"
    : "/auth/login?callbackUrl=%2Fdashboard%2Fmessages";
  const accountHref = signedIn
    ? "/dashboard/ecosystem"
    : "/auth/login?callbackUrl=%2Fdashboard%2Fecosystem";

  const items = buildDockItems(celepayHref, messagesHref, accountHref);
  const navLabel = t("ecosystem.nav_main");

  useEffect(() => {
    if (!show) {
      delete document.documentElement.dataset.publicGuestDock;
      return;
    }
    document.documentElement.dataset.publicGuestDock = "shown";
    return () => {
      delete document.documentElement.dataset.publicGuestDock;
    };
  }, [show]);

  if (!show) return null;

  const pillClass =
    "pointer-events-auto rounded-full border border-[#e4d5bf] bg-[#fbf8f3]/95 shadow-[0_10px_28px_rgba(20,14,8,0.18)] backdrop-blur-md";

  const linkClass = (active: boolean, compact?: boolean) =>
    cn(
      "flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-full font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] motion-reduce:transition-none touch-manipulation",
      compact ? "px-2 py-1.5 text-[11px]" : "flex-1 px-1 py-1 text-[10px]",
      active ? "text-[#0B6E68]" : "text-[#5c5146]"
    );

  return (
    <>
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:hidden"
        aria-label={navLabel}
        data-public-guest-dock="mobile"
      >
        <div className={cn(pillClass, "mx-auto flex max-w-md items-end justify-around px-1 py-1")}>
          {items.map((item) => {
            const active = isDockItemActive(item.icon, pathname, item.href);
            const label = t(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={linkClass(active)}
              >
                <DockIcon icon={item.icon} />
                <span className="max-w-[4.2rem] truncate">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <nav
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] hidden justify-center px-4 md:flex"
        aria-label={navLabel}
        data-public-guest-dock="desktop"
      >
        <div
          className={cn(
            pillClass,
            "pointer-events-auto flex max-w-3xl items-center justify-center gap-0.5 px-2 py-1.5"
          )}
        >
          {items.map((item) => {
            const active = isDockItemActive(item.icon, pathname, item.href);
            const label = t(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={linkClass(active, true)}
              >
                <DockIcon icon={item.icon} />
                <span className="max-w-[5.5rem] truncate">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

function DockIcon({ icon }: { icon: DockIconId }) {
  if (icon === "messages") return <CeleMeMarkIcon className="h-5 w-5" />;
  if (icon === "celepay") return <Wallet className="h-5 w-5" aria-hidden />;
  if (icon === "scan") return <QrCode className="h-5 w-5" aria-hidden />;
  if (icon === "account") return <UserRound className="h-5 w-5" aria-hidden />;
  return <House className="h-5 w-5" aria-hidden />;
}