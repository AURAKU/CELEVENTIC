"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard, Users, CreditCard, Settings, Shield,
  BarChart3, Palette, Globe, Key, ScrollText, Eye, Calendar, X,
  Mail, Layers, Star, FileText, Phone, RefreshCw, Store, Music, Sparkles, LogOut, BookOpen,
  Cpu, MessageSquare, Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { performLogout } from "@/lib/auth/logout";
import { CeleYouMarkIcon } from "@/components/digital-business-card/celeyou-brand-mark";
import { useLocale } from "@/components/i18n/locale-provider";
import { CELEPAY_PRODUCT_NAME, celepayCopy } from "@/lib/fintech/celepay-wallet";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };
type NavSection = { title: string; items: NavItem[] };

/** UX-1H — operational domains (all prior links preserved, regrouped). */
const adminSections: NavSection[] = [
  {
    title: "Executive Command Centre",
    items: [
      { href: "/admin", label: "Command Centre", icon: LayoutDashboard },
      { href: "/admin/services", label: "Service health", icon: Settings },
      { href: "/admin/analytics", label: "Analytics & reporting", icon: BarChart3 },
    ],
  },
  {
    title: "Identity and Users",
    items: [
      { href: "/admin/users", label: "CeleID / Users", icon: Users },
      { href: "/admin/security", label: "Security", icon: Shield },
    ],
  },
  {
    title: "Events and Experiences",
    items: [
      { href: "/admin/events", label: "Events", icon: Calendar },
      { href: "/admin/modules", label: "EventOS modules", icon: Layers },
      { href: "/admin/experience", label: "Experience engine", icon: Sparkles },
      { href: "/admin/guides", label: "Celeventic Guide", icon: BookOpen },
      { href: "/admin/guides/coverage", label: "Guide coverage", icon: BarChart3 },
    ],
  },
  {
    title: "Financial Services",
    items: [
      { href: "/admin/celewallet", label: "CeleWallet", icon: Shield },
      { href: "/admin/payments", label: "CelePay / Payments", icon: CreditCard },
      { href: "/admin/invitation-orders", label: "Orders", icon: Mail },
      { href: "/admin/commerce", label: "Packages & add-ons", icon: Settings },
      { href: "/admin/packages", label: "Event packages", icon: Layers },
    ],
  },
  {
    title: "Messaging and Communications",
    items: [
      { href: "/admin/contact", label: "Contact inbox", icon: Phone },
      { href: "/admin/integrations", label: "Comms providers", icon: MessageSquare },
    ],
  },
  {
    title: "Digital Identity and Accessories",
    items: [
      { href: "/admin/celecard", label: "CeleYou", icon: CeleYouMarkIcon },
      { href: "/admin/celeyou/production", label: "CeleYou Production", icon: Cpu },
      { href: "/admin/celecard/concierge", label: "CeleYou Concierge", icon: Sparkles },
    ],
  },
  {
    title: "AI and Personal Intelligence",
    items: [
      { href: "/admin/inspiration", label: "Inspiration / AI tools", icon: Bot },
    ],
  },
  {
    title: "Marketplace and Commerce",
    items: [
      { href: "/admin/vendors", label: "Vendors", icon: Store },
      { href: "/admin/music", label: "Music library", icon: Music },
      { href: "/admin/revisions", label: "Revisions", icon: RefreshCw },
      { href: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
  {
    title: "Studio and Content",
    items: [
      { href: "/admin/invitation-templates", label: "Templates", icon: Palette },
      { href: "/admin/templates", label: "Event templates", icon: Layers },
      { href: "/admin/pages", label: "CMS pages", icon: Eye },
      { href: "/admin/translations", label: "Languages", icon: Globe },
      { href: "/admin/legal", label: "Legal centre", icon: FileText },
    ],
  },
  {
    title: "Infrastructure and Integrations",
    items: [
      { href: "/admin/integrations", label: "Integrations & API", icon: Key },
    ],
  },
  {
    title: "Security and Compliance",
    items: [
      { href: "/admin/audit-logs", label: "Audit logs", icon: ScrollText },
      { href: "/admin/security", label: "Security controls", icon: Shield },
    ],
  },
];

interface AdminSidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function AdminSidebar({ mobileOpen = false, onClose }: AdminSidebarProps) {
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
      className={cn(
        "fixed lg:sticky top-0 z-50 flex w-72 max-w-[85vw] flex-col sidebar-gradient text-slate-300 h-screen border-r border-white/10 transition-transform duration-300 lg:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Logo variant="light" size="sm" />
          <p className="text-[10px] text-gold-400 mt-2 font-semibold tracking-wide uppercase">
            Ecosystem Command Centre
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-2 rounded-lg hover:bg-white/10 transition-colors shrink-0"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-5 overflow-y-auto">
        {adminSections.map((section) => (
          <div key={section.title}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400/90 px-3 mb-2">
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
                      "nav-item",
                      active ? "nav-active" : "text-slate-400 hover:text-white hover:bg-white/8"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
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
            Return to Organizer View
          </Button>
        </form>
        <Button
          type="button"
          variant="ghost"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="w-full min-h-[44px] justify-start text-slate-300 hover:text-red-300 hover:bg-red-500/10 touch-manipulation"
        >
          <LogOut className="h-4 w-4" />
          {loggingOut ? t("common.signing_out") : t("common.sign_out")}
        </Button>
      </div>
    </aside>
  );
}
