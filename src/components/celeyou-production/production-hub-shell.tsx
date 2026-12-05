"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Boxes,
  Cpu,
  CreditCard,
  HardDrive,
  Layers,
  LayoutDashboard,
  Monitor,
  Printer,
  RotateCcw,
  ScrollText,
  Settings,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CeleYouBrandMark } from "@/components/digital-business-card/celeyou-brand-mark";
import { Button } from "@/components/ui/button";

export type ProductionNavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
};

const NAV_ITEMS: ProductionNavItem[] = [
  { href: "/admin/celeyou/production", label: "Command Center", icon: LayoutDashboard, exact: true },
  { href: "/admin/celeyou/production/workstation", label: "NFC Workstation", icon: Cpu },
  { href: "/admin/celeyou/production/orders", label: "Orders & Batches", icon: Layers },
  { href: "/admin/celeyou/production/print", label: "Print Studio", icon: Printer },
  { href: "/admin/celeyou/production/qc", label: "Quality Control", icon: ShieldCheck },
  { href: "/admin/celeyou/production/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/celeyou/production/dispatch", label: "Dispatch", icon: Truck },
  { href: "/admin/celeyou/production/warranty", label: "Warranty & Track", icon: RotateCcw },
  { href: "/admin/celeyou/production/workstations", label: "Workstations", icon: Monitor },
  { href: "/admin/celeyou/production/devices", label: "Devices & Compat", icon: HardDrive },
  { href: "/admin/celeyou/production/registry", label: "Card Registry", icon: CreditCard },
  { href: "/admin/celeyou/production/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/celeyou/production/audit", label: "Audit Logs", icon: ScrollText },
  { href: "/admin/celeyou/production/settings", label: "Settings", icon: Settings },
];

export function ProductionHubShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <CeleYouBrandMark variant="chip" tone="light" markClassName="h-7 w-7" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B8A83]/30 bg-[#0B8A83]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B8A83]">
              <Activity className="h-3 w-3" />
              Production Hub
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/celecard">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              CeleYou Services
            </Link>
          </Button>
          {actions}
        </div>
      </header>

      <nav aria-label="CeleYou Production Hub modules" className="flex flex-wrap gap-2">
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                active
                  ? "border-[#0B8A83] bg-[#0B8A83] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
