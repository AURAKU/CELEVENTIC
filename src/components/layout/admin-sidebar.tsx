"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { performLogout } from "@/lib/auth/logout";
import {
  WorkspaceIcon, SettingsIcon, AnalyticsIcon, PeopleIcon, ShieldIcon, EventsIcon,
  LayersIcon, InspirationIcon, HelpIcon, WalletIcon, PayIcon, PackageIcon, InboxIcon,
  MessagesIcon, CeleYouIcon, NfcIcon, PocketIcon, VendorsIcon, MusicIcon, RefreshIcon,
  StarIcon, StudioIcon, FlyerIcon, DiscoverIcon, PlugIcon, ReceiptIcon, CloseIcon, LogoutIcon,
} from "@/components/icons/shell-icon";
import { useLocale } from "@/components/i18n/locale-provider";
import { Eye } from "lucide-react";
import { CELEPAY_PRODUCT_NAME, celepayCopy } from "@/lib/fintech/celepay-wallet";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
type NavSection = { title: string; items: NavItem[] };

/** UX-1H — operational domains (all prior links preserved, regrouped). */
const adminSections: NavSection[] = [
  {
    title: "Executive Command Centre",
    items: [
      { href: "/admin", label: "Command Centre", icon: WorkspaceIcon },
      { href: "/admin/services", label: "Service health", icon: SettingsIcon },
      { href: "/admin/analytics", label: "Analytics & reporting", icon: AnalyticsIcon },
      { href: "/admin/commercial-readiness", label: "Commercial readiness", icon: AnalyticsIcon },
    ],
  },
  {
    title: "Identity and Users",
    items: [
      { href: "/admin/users", label: "Users & accounts", icon: PeopleIcon },
      { href: "/admin/security", label: "Security", icon: ShieldIcon },
    ],
  },
  {
    title: "Events and Experiences",
    items: [
      { href: "/admin/events", label: "Events", icon: EventsIcon },
      { href: "/admin/modules", label: "EventOS modules", icon: LayersIcon },
      { href: "/admin/experience", label: "Experience engine", icon: InspirationIcon },
      { href: "/admin/guides", label: "Celeventic Guide", icon: HelpIcon },
      { href: "/admin/guides/coverage", label: "Guide coverage", icon: AnalyticsIcon },
    ],
  },
  {
    title: "Financial Services",
    items: [
      { href: "/admin/celewallet", label: "CelePay ledger", icon: WalletIcon },
      { href: "/admin/payments", label: "CelePay / Payments", icon: PayIcon },
      { href: "/admin/invitation-orders", label: "Orders", icon: PackageIcon },
      { href: "/admin/commerce", label: "Packages & add-ons", icon: PackageIcon },
      { href: "/admin/packages", label: "Event packages", icon: LayersIcon },
    ],
  },
  {
    title: "Messaging and Communications",
    items: [
      { href: "/admin/contact", label: "Contact inbox", icon: InboxIcon },
      { href: "/admin/celeme", label: "CeleMe reports", icon: MessagesIcon },
      { href: "/admin/integrations", label: "Comms providers", icon: MessagesIcon },
    ],
  },
  {
    title: "Digital Identity and Accessories",
    items: [
      { href: "/admin/celecard", label: "CeleYou", icon: CeleYouIcon },
      { href: "/admin/celepalm", label: "CelePalm consent", icon: ShieldIcon },
      { href: "/admin/celefind", label: "CeleFind devices", icon: DiscoverIcon },
      { href: "/admin/ecosystem", label: "Ecosystem capabilities", icon: LayersIcon },
      { href: "/admin/celeyou/production", label: "CeleYou Production", icon: NfcIcon },
      { href: "/admin/celeyou/commerce", label: "CeleYou hardware commerce", icon: NfcIcon },
      { href: "/admin/celecard/concierge", label: "CeleYou Concierge", icon: InspirationIcon },
    ],
  },
  {
    title: "AI and Personal Intelligence",
    items: [
      { href: "/admin/inspiration", label: "Inspiration / AI tools", icon: PocketIcon },
    ],
  },
  {
    title: "Marketplace and Commerce",
    items: [
      { href: "/admin/celemarket", label: "CeleMarket", icon: VendorsIcon },
      { href: "/admin/vendors", label: "Vendors", icon: VendorsIcon },
      { href: "/admin/music", label: "Music library", icon: MusicIcon },
      { href: "/admin/revisions", label: "Revisions", icon: RefreshIcon },
      { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
    ],
  },
  {
    title: "Studio and Content",
    items: [
      { href: "/admin/invitation-templates", label: "Templates", icon: StudioIcon },
      { href: "/admin/templates", label: "Event templates", icon: LayersIcon },
      { href: "/admin/pages", label: "CMS pages", icon: FlyerIcon },
      { href: "/admin/translations", label: "Languages", icon: DiscoverIcon },
      { href: "/admin/legal", label: "Legal centre", icon: HelpIcon },
    ],
  },
  {
    title: "Infrastructure and Integrations",
    items: [
      { href: "/admin/integrations", label: "Integrations & API", icon: PlugIcon },
      { href: "/admin/celeai", label: "CeleAI operations", icon: PocketIcon },
      { href: "/admin/icons", label: "Product icons", icon: StudioIcon },
    ],
  },
  {
    title: "Security and Compliance",
    items: [
      { href: "/admin/audit-logs", label: "Audit logs", icon: ReceiptIcon },
      { href: "/admin/security", label: "Security controls", icon: ShieldIcon },
    ],
  },
];

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
  compact?: boolean;
}

export function AdminSidebar({ mobileOpen = false, onClose, compact = false }: AdminSidebarProps) {
  const pathname = usePathname();
  const { t, locale } = useLocale();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    onClose?.();
    await performLogout("/");
  }

  return (
    <aside
      id="admin-sidebar"
      data-state={mobileOpen ? "open" : "closed"}
      data-compact={compact ? "true" : undefined}
      className={cn(
        "dashboard-drawer fixed top-0 left-0 z-50 flex h-[100dvh] max-h-[100dvh] w-[min(18rem,calc(100vw-2.75rem))] max-w-[18rem] flex-col sidebar-gradient text-slate-200 border-r border-white/10",
        "lg:sticky lg:z-30 lg:w-72 lg:max-w-none lg:shrink-0"
      )}
    >
      <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Logo variant="light" size="sm" />
            <p className="nav-section-label text-[10px] text-gold-400 mt-2 font-semibold tracking-wide uppercase">
            Ecosystem Command Centre
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-white/10 transition-colors shrink-0"
          aria-label="Close menu"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-5 overflow-y-auto">
        {adminSections.map((section) => (
          <div key={section.title}>
            <p className="nav-section-label text-[10px] font-semibold uppercase tracking-wider text-slate-200 px-3 mb-2">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href));
                const label =
                  item.href === "/admin/celewallet"
                    ? celepayCopy("walletProductLabel", locale, { product: CELEPAY_PRODUCT_NAME })
                    : item.href === "/admin/payments"
                      ? celepayCopy("adminNavPayments", locale, { product: CELEPAY_PRODUCT_NAME })
                      : item.label;
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={onClose}
                    title={label}
                    className={cn(
                      "nav-item min-h-11",
                      active ? "nav-active" : "text-slate-200 hover:text-white hover:bg-white/8"
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="nav-copy truncate">{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <form action="/api/admin/switch-view" method="POST">
          <Button type="submit" variant="secondary" className="w-full min-h-[44px]">
            <Eye className="h-4 w-4" />
            <span className="nav-copy">Return to Organizer View</span>
          </Button>
        </form>
        <Button
          type="button"
          variant="ghost"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="w-full min-h-[44px] justify-start text-slate-300 hover:text-red-300 hover:bg-red-500/10 touch-manipulation"
        >
          <LogoutIcon className="h-4 w-4" />
          <span className="nav-copy">{loggingOut ? t("common.signing_out") : t("common.sign_out")}</span>
        </Button>
      </div>
    </aside>
  );
}
