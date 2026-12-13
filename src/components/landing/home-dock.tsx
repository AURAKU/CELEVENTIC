"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Compass, House, QrCode, UserRound } from "lucide-react";
import { CeleMeMarkIcon } from "@/components/landing/celeme-mark-icon";
import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", key: "landing.home_dock_home", icon: "home" },
  { href: "/discover", key: "landing.home_dock_discover", icon: "discover" },
  { href: "/dashboard/scan", key: "landing.home_dock_scan", icon: "scan" },
  { href: "/dashboard/messages", key: "landing.home_dock_messages", icon: "messages" },
] as const;

export function HomeDock() {
  const pathname = usePathname();
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated" && Boolean(session?.user);
  const accountHref = signedIn ? "/dashboard" : "/auth/login?callbackUrl=/dashboard";

  if (pathname !== "/") return null;

  const items = [
    ...ITEMS,
    { href: accountHref, key: "landing.home_dock_account" as const, icon: "account" as const },
  ];

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:hidden"
      aria-label={t("landing.home_dock_home")}
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-end justify-around rounded-full border border-[#e4d5bf] bg-[#fbf8f3]/95 px-1 py-1 shadow-[0_10px_28px_rgba(20,14,8,0.18)] backdrop-blur-md">
        {items.map((item) => {
          const active = item.icon === "home" ? pathname === "/" : pathname === item.href;
          const label = t(item.key);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]",
                active ? "text-[#0B6E68]" : "text-[#5c5146]"
              )}
            >
              <DockIcon icon={item.icon} />
              <span className="max-w-[4.2rem] truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function DockIcon({ icon }: { icon: "home" | "discover" | "scan" | "messages" | "account" }) {
  if (icon === "messages") return <CeleMeMarkIcon className="h-5 w-5" />;
  if (icon === "discover") return <Compass className="h-5 w-5" aria-hidden />;
  if (icon === "scan") return <QrCode className="h-5 w-5" aria-hidden />;
  if (icon === "account") return <UserRound className="h-5 w-5" aria-hidden />;
  return <House className="h-5 w-5" aria-hidden />;
}
