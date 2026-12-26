import Link from "next/link";
import { getSession } from "@/lib/auth";
import { invitationAdminService } from "@/services/admin/invitation-admin.service";
import { SystemHealthCard } from "@/components/admin/system-health-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Shield, Mail, CreditCard, Palette, Package, BarChart3, Star, RefreshCw,
  FileText, Phone, TrendingUp, Clock, Music, Key, Store, Sparkles,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { CeleYouMarkIcon } from "@/components/digital-business-card/celeyou-brand-mark";

export default async function AdminDashboardPage() {
  const session = await getSession();
  const analytics = await invitationAdminService.getInvitationAnalytics();

  const quickLinks = [
    { href: "/admin/invitation-orders", label: "Invitation Orders", icon: Mail, desc: "Assign designers, update production" },
    { href: "/admin/invitation-templates", label: "Catalog Templates", icon: Palette, desc: "Create, feature, enable templates" },
    { href: "/admin/ticket-templates", label: "Ticket Templates", icon: Palette, desc: "Premium ticket catalogue inventory and review" },
    { href: "/admin/commerce", label: "Packages & Add-ons", icon: Package, desc: "Pricing, currencies, exchange rates" },
    { href: "/admin/music", label: "Music Library", icon: Music, desc: "Invitation audio tracks for organizers" },
    { href: "/admin/vendors", label: "Vendor Marketplace", icon: Store, desc: "Approve, verify, and manage global vendors" },
    { href: "/admin/marketplace/escrow", label: "Marketplace Escrow", icon: Shield, desc: "Held funds, payouts, and dispute freezes" },
    { href: "/admin/security", label: "Workspace & Roles", icon: Shield, desc: "Collaboration permissions and role templates" },
    { href: "/admin/experience", label: "Event Blueprints", icon: Sparkles, desc: "Event-type modules, entitlements, and navigation" },
    { href: "/admin/payments", label: "Payments", icon: CreditCard, desc: "Logs, webhooks, export reports" },
    { href: "/admin/celewallet", label: "CeleWallet Financial Command", icon: Shield, desc: "Double-entry ledger explorer, reconciliation & maker-checker" },
    { href: "/admin/celepalm", label: "CelePalm consent ledger", icon: Shield, desc: "Consent records only — no biometric templates" },
    { href: "/admin/celefind", label: "CeleFind devices", icon: Shield, desc: "Registered accessories and lost marks — no live map" },
    { href: "/admin/ecosystem", label: "Ecosystem capabilities", icon: BarChart3, desc: "Honest hardware, identity, and payment lanes" },
    { href: "/admin/celeai", label: "CeleAI operations", icon: Sparkles, desc: "Local tools only — no paid remote model" },
    { href: "/admin/icons", label: "Product icons", icon: Palette, desc: "Original registry silhouettes and SVG export" },
    { href: "/admin/celeme", label: "CeleMe safety reports", icon: Mail, desc: "Abuse reports without private message bodies" },
    { href: "/admin/commercial-readiness", label: "Commercial readiness", icon: BarChart3, desc: "CeleMe, CelePay, and CelePalm evidence counts" },
    { href: "/admin/celecard", label: "CeleYou Command Center", icon: CeleYouMarkIcon, desc: "Cards, activations, invitations, entitlements" },
    { href: "/admin/integrations", label: "Integrations & API", icon: Key, desc: "Paystack, email, SMS, WhatsApp, AWS storage, and custom APIs" },
    { href: "/admin/growth", label: "Growth intelligence", icon: TrendingUp, desc: "SEO metadata preview, GSC/GA connection status, metadata audit" },
    { href: "/admin/corporate-identity", label: "Corporate identity", icon: FileText, desc: "Founder bio, press kit, honesty flags, JSON-LD source" },
    { href: "/admin/analytics", label: "Analytics", icon: BarChart3, desc: "Revenue, funnel, best sellers" },
    { href: "/admin/revisions", label: "Revisions", icon: RefreshCw, desc: "Track and approve revisions" },
    { href: "/admin/reviews", label: "Reviews", icon: Star, desc: "Moderate and feature reviews" },
    { href: "/admin/legal", label: "Legal Center", icon: FileText, desc: "Policies in EN/FR" },
    { href: "/admin/contact", label: "Contact Settings", icon: Phone, desc: "Phone, email, hours" },
    { href: "/admin/translations", label: "Languages", icon: TrendingUp, desc: "EN/FR translations & emails" },
  ];

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl sidebar-gradient p-6 sm:p-8 text-white shadow-[0_12px_40px_rgba(15,23,42,0.4)] border border-white/10">
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E8C27A]">Celeventic</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Admin Command Center</h1>
          <p className="mt-1 text-white">Welcome, {session?.user?.name}. Control orders, templates, commerce, and content, no code required.</p>
        </div>
      </div>

      <SystemHealthCard />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold">{analytics.totalOrders}</p><p className="text-xs text-slate-700">Total Orders</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold text-[#0B8A83]">{formatCurrency(analytics.totalRevenue)}</p><p className="text-xs text-slate-700">Revenue (GHS)</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold">{formatCurrency(analytics.averageOrderValue)}</p><p className="text-xs text-slate-700">Avg Order Value</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold text-amber-800">{analytics.pendingProduction}</p><p className="text-xs text-slate-700 flex items-center justify-center gap-1"><Clock className="h-3 w-3" /> Pending Production</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold">{analytics.paymentSuccessRate}%</p><p className="text-xs text-slate-700">Payment Success</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold capitalize">{analytics.bestPackage?.slug ?? ", "}</p><p className="text-xs text-slate-700">Best Package</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold">{analytics.paidOrders}</p><p className="text-xs text-slate-700">Paid Orders</p></CardContent></Card>
        <Card><CardContent className="pt-5 text-center"><p className="text-3xl font-bold">{analytics.conversionFunnel.published}</p><p className="text-xs text-slate-700">Published Invites</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Quick Management</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="p-4 rounded-xl border hover:border-[#0B8A83] hover:bg-[#0B8A83]/5 transition-all group"
            >
              <div className="flex items-center gap-2 mb-1">
                <item.icon className="h-4 w-4 text-[#0B8A83]" />
                <span className="font-medium text-sm group-hover:text-[#0B8A83]">{item.label}</span>
              </div>
              <p className="text-xs text-slate-700">{item.desc}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
