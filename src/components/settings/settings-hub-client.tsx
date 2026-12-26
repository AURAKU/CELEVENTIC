"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  IdCard,
  KeyRound,
  Loader2,
  Palette,
  Plug,
  Receipt,
  Shield,
  UserRound,
  Users,
  Wallet,
  Banknote,
} from "lucide-react";
import { SettingsTabs, type SettingsTab } from "@/components/settings/settings-tabs";
import { TwoFactorSettings } from "@/components/settings/two-factor-settings";
import { SecurityCentre } from "@/components/settings/security-centre";
import { DashboardPageShell } from "@/components/dashboard/dashboard-page-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageLoader } from "@/components/ui/page-loader";
import { useEventContext } from "@/hooks/use-event-context";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { CountrySelect } from "@/components/ui/country-select";
import { AvatarPicker } from "@/components/settings/avatar-picker";
import { CeleYouUsernameSettings } from "@/components/digital-business-card/celeyou-username-settings";
import { CROP_PRESETS } from "@/lib/image/crop-utils";
import { isAdminRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { UserRole } from "@prisma/client";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeSettingsRole,
  localizeSettingsStatus,
  settingsDateLocale,
} from "@/lib/dashboard/organizer-chrome-i18n";

const VALID_TABS: SettingsTab[] = [
  "account",
  "organization",
  "team",
  "permissions",
  "branding",
  "integrations",
  "privacy",
  "security",
  "billing",
];

type Translate = (key: string, params?: Record<string, string | number>) => string;

const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: [
    "dashboard.setf_perm_full",
    "dashboard.setf_perm_admin_int",
    "dashboard.setf_perm_all_events",
    "dashboard.setf_perm_team_bill",
  ],
  ADMIN: [
    "dashboard.setf_perm_admin_panel",
    "dashboard.setf_perm_all_ev",
    "dashboard.setf_perm_team_mgmt",
    "dashboard.setf_perm_integrations",
  ],
  ORGANIZER: [
    "dashboard.setf_perm_create_events",
    "dashboard.setf_perm_invite_guests",
    "dashboard.setf_perm_memory_gifts",
    "dashboard.setf_perm_wallet_qr",
  ],
  AGENCY: ["dashboard.setf_perm_multi", "dashboard.setf_perm_collab", "dashboard.setf_perm_production"],
  VENDOR: ["dashboard.setf_perm_vendor_portal", "dashboard.setf_perm_bookings", "dashboard.setf_perm_earnings"],
  STAFF: ["dashboard.setf_perm_assigned", "dashboard.setf_perm_qr", "dashboard.setf_perm_checkin"],
  GUEST: ["dashboard.setf_perm_rsvp", "dashboard.setf_perm_memories"],
};

function displayOrUnset(value: string | null | undefined, t: Translate) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : t("dashboard.setf_not_set");
}

function formatWhen(value: string | Date | null | undefined, t: Translate, locale: string) {
  if (!value) return t("dashboard.setf_never");
  try {
    return new Intl.DateTimeFormat(settingsDateLocale(locale), {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return t("dashboard.setf_none");
  }
}

const PAYMENT_PURPOSE_KEYS: Record<string, string> = {
  EVENT_PACKAGE: "dashboard.setf_purpose_package",
  TICKET_PURCHASE: "dashboard.setf_purpose_ticket",
  BULK_MESSAGING: "dashboard.setf_purpose_msg",
  ADVERTISING: "dashboard.setf_purpose_ads",
  VENDOR_BOOKING: "dashboard.setf_purpose_booking",
  CONTRIBUTION: "dashboard.setf_purpose_contrib",
  INVITATION_ORDER: "dashboard.setf_purpose_invite",
  INVITATION_REVISION: "dashboard.setf_purpose_rev",
  EVENT_GIFT: "dashboard.setf_purpose_gift",
};

const PAYMENT_STATUS_KEYS: Record<string, string> = {
  SUCCESSFUL: "dashboard.setf_pay_ok",
  PENDING: "dashboard.setf_pay_pending",
  FAILED: "dashboard.setf_pay_failed",
  REFUNDED: "dashboard.setf_pay_refunded",
  DISPUTED: "dashboard.setf_pay_disputed",
};

function purposeLabel(purpose: string, t: Translate) {
  const mapped = PAYMENT_PURPOSE_KEYS[purpose];
  return mapped ? t(mapped) : purpose.replace(/_/g, " ").toLowerCase();
}

function paymentStatusLabel(status: string, t: Translate) {
  const mapped = PAYMENT_STATUS_KEYS[status];
  return mapped ? t(mapped) : status;
}

function celeYouStatusLabel(status: string, t: Translate) {
  switch (status) {
    case "ACTIVE":
      return t("dashboard.setf_cy_active");
    case "TRIAL":
      return t("dashboard.setf_cy_trial");
    case "EXPIRED":
      return t("dashboard.setf_cy_expired");
    case "INACTIVE":
      return t("dashboard.setf_cy_inactive");
    case "FREE":
    default:
      return t("dashboard.setf_cy_free");
  }
}

const SALES_MAILTO =
  "mailto:support@celeventic.com?subject=Celeventic%20plan%20upgrade&body=Hi%20Celeventic%20team%2C%0A%0AI%27d%20like%20to%20upgrade%20my%20organization%20plan.%0A%0A";

function collaboratorInviteHref(eventId: string) {
  return eventId
    ? `/dashboard/events/${eventId}/workspace?tab=team`
    : "/dashboard/events";
}

function SectionMessage({
  tone,
  children,
}: {
  tone: "success" | "error" | "info";
  children: string;
}) {
  return (
    <p
      className={cn(
        "text-sm rounded-xl px-3 py-2",
        tone === "success" && "bg-emerald-50 text-emerald-800",
        tone === "error" && "bg-red-50 text-red-700",
        tone === "info" && "bg-slate-50 text-slate-600"
      )}
      role="status"
    >
      {children}
    </p>
  );
}

function QuickLink({
  href,
  title,
  description,
  icon: Icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: typeof Wallet;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 transition hover:border-[#0B8A83]/35 hover:bg-[#0B8A83]/5"
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#0B8A83]/15 group-hover:text-[#0B8A83]">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-sm font-semibold text-slate-900">
          {title}
          <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
        </span>
        <span className="block text-xs text-slate-500 mt-0.5">{description}</span>
      </span>
    </Link>
  );
}

function SettingsHubContent() {
  const { t } = useLocale();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();
  const isAdmin = Boolean(session?.user?.role && isAdminRole(session.user.role as UserRole));
  const upgradeParam = searchParams.get("upgrade");
  const rawTab = searchParams.get("tab") ?? (upgradeParam ? "billing" : "account");
  const requested: SettingsTab = VALID_TABS.includes(rawTab as SettingsTab)
    ? (rawTab as SettingsTab)
    : "account";
  // Integrations is admin-only. Deep links from non-admins fall back to Account
  const tab: SettingsTab =
    requested === "integrations" && status !== "loading" && !isAdmin ? "account" : requested;

  const isBilling = tab === "billing";

  return (
    <DashboardPageShell
      title={isBilling ? t("dashboard.set_billing_title") : t("dashboard.set_page_title")}
      description={
        isBilling
          ? t("dashboard.set_billing_lede")
          : t("dashboard.set_page_lede")
      }
      className="max-w-5xl"
    >
      <SettingsTabs active={tab} isAdmin={isAdmin} />
      <div className="mt-6 space-y-6">
        {tab === "account" && <AccountSection />}
        {tab === "organization" && <OrganizationSection />}
        {tab === "team" && <TeamSection />}
        {tab === "permissions" && <PermissionsSection />}
        {tab === "branding" && <BrandingSection />}
        {tab === "integrations" && isAdmin && <IntegrationsSection />}
        {tab === "privacy" && <PrivacySection />}
        {tab === "security" && <SecuritySection />}
        {tab === "billing" && <BillingSection upgradeHighlight={upgradeParam} />}
      </div>
    </DashboardPageShell>
  );
}

function AccountSection() {
  const { t, locale } = useLocale();
  const { data: session, update } = useSession();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [lastLoginAt, setLastLoginAt] = useState<string | null>(null);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/account")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d.success || !d.data?.user) return;
        const user = d.data.user;
        setName(user.name ?? "");
        setPhone(user.phone ?? "");
        setEmail(user.email);
        setRole(user.role);
        setStatus(user.status);
        setLastLoginAt(user.lastLoginAt);
        setTwoFactorEnabled(Boolean(user.twoFactorEnabled));
        setOrgName(d.data.organizationName);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() || null }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ tone: "error", text: d.error ?? t("dashboard.setf_profile_fail") });
        return;
      }
      setMessage({ tone: "success", text: t("dashboard.setf_profile_saved") });
      await update?.({ name: d.data?.name });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
        <CardHeader className="border-b border-slate-100 bg-gradient-to-br from-[#0B8A83]/8 via-white to-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserRound className="h-5 w-5 text-[#0B8A83]" />
                {t("dashboard.setf_acct_title")}
              </CardTitle>
              <CardDescription className="mt-1">
                {t("dashboard.setf_acct_lede")}
              </CardDescription>
            </div>
            <Badge className="bg-[#0B8A83]/12 text-[#0B8A83] hover:bg-[#0B8A83]/12">
              {localizeSettingsRole(role ?? session?.user?.role, t)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{t("dashboard.setf_email")}</p>
              <p className="mt-1 text-sm font-medium text-slate-900 break-all">
                {displayOrUnset(email ?? session?.user?.email, t)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{t("dashboard.setf_workspace")}</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {displayOrUnset(orgName, t)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{t("dashboard.setf_status")}</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{localizeSettingsStatus(status ?? "ACTIVE", t)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{t("dashboard.setf_last_login")}</p>
              <p className="mt-1 text-sm font-medium text-slate-900">{formatWhen(lastLoginAt, t, locale)}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">{t("dashboard.setf_display_name")}</Label>
              <Input
                id="settings-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("dashboard.setf_your_name")}
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-phone">{t("dashboard.setf_phone")}</Label>
              <Input
                id="settings-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+233…"
                autoComplete="tel"
              />
              <p className="text-xs text-slate-500">
                {t("dashboard.setf_phone_hint")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={twoFactorEnabled ? "default" : "secondary"}>
              {twoFactorEnabled ? t("dashboard.setf_2fa_on") : t("dashboard.setf_2fa_off")}
            </Badge>
            <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-[#0B8A83]">
              <Link href="/dashboard/settings?tab=security">{t("dashboard.setf_manage_security")}</Link>
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={saving || name.trim().length < 2} className="bg-[#0B8A83]">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("dashboard.setf_save_profile")}
            </Button>
            <Button asChild variant="outline" size="default">
              <Link href="/dashboard/settings?tab=privacy">{t("dashboard.setf_privacy_center")}</Link>
            </Button>
          </div>
          {message && <SectionMessage tone={message.tone}>{message.text}</SectionMessage>}
        </CardContent>
      </Card>

      <CeleYouUsernameSettings displayName={name} />

      <div className="grid sm:grid-cols-2 gap-3">
        <QuickLink
          href="/dashboard/messages"
          title={t("dashboard.setf_messages")}
          description={t("dashboard.setf_messages_hint")}
          icon={Users}
        />
        <QuickLink
          href="/dashboard/settings?tab=security"
          title={t("dashboard.setf_security")}
          description={t("dashboard.setf_security_hint")}
          icon={Shield}
        />
      </div>
    </div>
  );
}

function OrganizationSection() {
  const { t } = useLocale();
  const [org, setOrg] = useState<{
    name: string;
    country: string;
    plan: string;
    slug: string;
    logoUrl?: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/organization")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setOrg(d.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!org) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: org.name,
          country: org.country,
          logoUrl: org.logoUrl || null,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMessage({ tone: "error", text: d.error ?? t("dashboard.setf_update_fail") });
        return;
      }
      setOrg(d.data);
      setMessage({ tone: "success", text: t("dashboard.setf_org_updated") });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader />;
  if (!org) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-slate-500">
          {t("dashboard.setf_org_fail_load")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-[#0B8A83]" />
          {t("dashboard.setf_org_title")}
        </CardTitle>
        <CardDescription>
          {t("dashboard.setf_org_lede")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void save(e)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{t("dashboard.setf_org_name")}</Label>
              <Input
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
                required
                minLength={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-country">{t("dashboard.setf_country")}</Label>
              <CountrySelect
                id="org-country"
                value={org.country || "GH"}
                onChange={(code) => setOrg({ ...org, country: code })}
              />
              <p className="text-xs text-slate-500">
                {t("dashboard.setf_country_hint")}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("dashboard.setf_org_logo")}</Label>
            <p className="text-xs text-slate-500">
              {t("dashboard.setf_org_logo_hint")}
            </p>
            <ImageUploadCropper
              hint={t("dashboard.setf_logo_crop")}
              buttonLabel={t("dashboard.setf_upload_logo")}
              enableCamera
              defaultAspect="1:1"
              allowedAspects={CROP_PRESETS.logo}
              previewUrl={org.logoUrl}
              onUploaded={(result) => {
                void (async () => {
                  setOrg({ ...org, logoUrl: result.url });
                  setSaving(true);
                  setMessage(null);
                  try {
                    const res = await fetch("/api/settings/organization", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ logoUrl: result.url }),
                    });
                    const d = await res.json();
                    if (!res.ok) {
                      setMessage({ tone: "error", text: d.error ?? t("dashboard.setf_logo_fail") });
                      return;
                    }
                    setOrg(d.data);
                    setMessage({ tone: "success", text: t("dashboard.setf_logo_saved") });
                  } finally {
                    setSaving(false);
                  }
                })();
              }}
              onClear={() => {
                void (async () => {
                  setOrg({ ...org, logoUrl: null });
                  setSaving(true);
                  setMessage(null);
                  try {
                    const res = await fetch("/api/settings/organization", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ logoUrl: null }),
                    });
                    const d = await res.json();
                    if (!res.ok) {
                      setMessage({ tone: "error", text: d.error ?? t("dashboard.setf_logo_remove_fail") });
                      return;
                    }
                    setOrg(d.data);
                    setMessage({ tone: "success", text: t("dashboard.setf_logo_removed") });
                  } finally {
                    setSaving(false);
                  }
                })();
              }}
              onError={(text) => setMessage({ tone: "error", text })}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">{t("dashboard.setf_plan")}</span>
            <Badge variant="secondary">{org.plan}</Badge>
            <span className="text-slate-400">· {t("dashboard.setf_slug", { slug: org.slug })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving} className="bg-[#0B8A83]">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("dashboard.setf_save_org")}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/settings?tab=billing">{t("dashboard.setf_view_billing")}</Link>
            </Button>
          </div>
          {message && <SectionMessage tone={message.tone}>{message.text}</SectionMessage>}
        </form>
      </CardContent>
    </Card>
  );
}

function TeamSection() {
  const { t, locale } = useLocale();
  const { eventId } = useEventContext();
  const inviteHref = collaboratorInviteHref(eventId);
  const [members, setMembers] = useState<
    Array<{
      id: string;
      name: string;
      email: string | null;
      role: string;
      status: string;
      lastLoginAt?: string | null;
    }>
  >([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings/team")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setMembers(d.data.members ?? []);
          setCanManage(Boolean(d.data.canManage));
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#0B8A83]" />
              {t("dashboard.setf_team_title")}
            </CardTitle>
            <CardDescription>
              {t("dashboard.setf_team_lede")}
            </CardDescription>
          </div>
          {canManage && (
            <Button asChild size="sm" className="bg-[#0B8A83] shrink-0">
              <Link href={inviteHref}>{t("dashboard.setf_invite_collab")}</Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {!eventId && (
            <SectionMessage tone="info">
              {t("dashboard.setf_team_pick")}
            </SectionMessage>
          )}
          {members.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
              <p className="text-sm text-slate-600">{t("dashboard.setf_team_empty")}</p>
              <p className="text-xs text-slate-500 mt-1">
                {t("dashboard.setf_team_empty_hint")}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={inviteHref}>
                    {eventId ? t("dashboard.setf_open_team") : t("dashboard.setf_choose_event")}
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link href="/dashboard/invitations/workspace">{t("dashboard.setf_pending_invites")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            members.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm text-slate-900">{m.name}</p>
                  <p className="text-xs text-slate-500 truncate">{displayOrUnset(m.email, t)}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {t("dashboard.setf_last_login_at", { when: formatWhen(m.lastLoginAt, t, locale) })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{localizeSettingsRole(m.role, t)}</Badge>
                  <Badge variant={m.status === "ACTIVE" ? "secondary" : "destructive"}>
                    {localizeSettingsStatus(m.status, t)}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-xs text-slate-500">
          {t("dashboard.setf_team_note")}
        </p>
        <Link
          href="/dashboard/invitations/workspace"
          className="text-xs font-medium text-[#0B8A83] hover:underline shrink-0"
        >
          {t("dashboard.setf_pending_invites")}
        </Link>
      </div>
    </div>
  );
}

function PermissionsSection() {
  const { t } = useLocale();
  const { data: session } = useSession();
  const role = session?.user?.role ?? "ORGANIZER";
  const perms = ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS.ORGANIZER;

  return (
    <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#0B8A83]" />
          {t("dashboard.setf_perm_title")}
        </CardTitle>
        <CardDescription>
          {t("dashboard.setf_perm_lede", { role: localizeSettingsRole(role, t) })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2.5">
          {perms.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-slate-700">
              <CheckCircle2 className="h-4 w-4 mt-0.5 text-[#0B8A83] shrink-0" />
              {t(p)}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          {isAdminRole(role as UserRole) && (
            <Button asChild size="sm" className="bg-[#0B8A83]">
              <Link href="/admin">{t("dashboard.setf_open_admin")}</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/getting-started">{t("dashboard.setf_getting_started")}</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BrandingSection() {
  const { t } = useLocale();
  const { update: updateSession } = useSession();
  const [avatarUrl, setAvatarUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [orgName, setOrgName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings/account").then((r) => r.json()),
      fetch("/api/settings/organization").then((r) => r.json()),
    ])
      .then(([account, org]) => {
        if (account.success) {
          setAvatarUrl(account.data.user?.avatarUrl ?? "");
          setOrgName(account.data.organizationName);
        }
        if (org.success) {
          setLogoUrl(org.data.logoUrl ?? "");
          setOrgName((prev) => prev ?? org.data.name);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const [accountRes, orgRes] = await Promise.all([
        fetch("/api/settings/account", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatarUrl: avatarUrl || null }),
        }),
        fetch("/api/settings/organization", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logoUrl: logoUrl || null }),
        }),
      ]);
      const accountData = await accountRes.json().catch(() => ({}));
      const orgData = await orgRes.json().catch(() => ({}));
      if (!accountRes.ok || !orgRes.ok) {
        setMessage({
          tone: "error",
          text: accountData.error ?? orgData.error ?? t("dashboard.setf_brand_fail"),
        });
        return;
      }
      // Refresh JWT picture so chrome (header, messages) picks up the new avatar.
      await updateSession();
      setMessage({
        tone: "success",
        text: t("dashboard.setf_brand_saved"),
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[#0B8A83]" />
            {t("dashboard.setf_brand_title")}
          </CardTitle>
          <CardDescription>
            {t("dashboard.setf_brand_lede")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {orgName && (
            <p className="text-sm text-slate-600">
              {t("dashboard.setf_org_label", { name: orgName })}
            </p>
          )}
          <div className="space-y-2">
            <Label>{t("dashboard.setf_avatar")}</Label>
            <p className="text-xs text-slate-500">
              {t("dashboard.setf_avatar_hint")}
            </p>
            <AvatarPicker
              value={avatarUrl}
              onChange={setAvatarUrl}
              onError={(text) => setMessage({ tone: "error", text })}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("dashboard.setf_org_logo")}</Label>
            <p className="text-xs text-slate-500">
              {t("dashboard.setf_logo_gallery")}
            </p>
            <ImageUploadCropper
              hint={t("dashboard.setf_logo_crop_short")}
              buttonLabel={t("dashboard.setf_upload_logo")}
              enableCamera
              defaultAspect="1:1"
              allowedAspects={CROP_PRESETS.logo}
              previewUrl={logoUrl || null}
              onUploaded={(result) => setLogoUrl(result.url)}
              onClear={() => setLogoUrl("")}
              onError={(text) => setMessage({ tone: "error", text })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={saving} className="bg-[#0B8A83]">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("dashboard.setf_save_brand")}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/design-studio">{t("dashboard.setf_design_studio")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/qr-admission">{t("dashboard.setf_qr_branding")}</Link>
            </Button>
          </div>
          {message && <SectionMessage tone={message.tone}>{message.text}</SectionMessage>}
        </CardContent>
      </Card>
    </div>
  );
}

function IntegrationsSection() {
  const { t } = useLocale();
  const [items, setItems] = useState<
    Array<{
      provider: string;
      label: string;
      category: string;
      description: string;
      configured: boolean;
      docsUrl?: string;
      isCustom?: boolean;
    }>
  >([]);
  const [manageUrl, setManageUrl] = useState("/admin/integrations");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    fetch("/api/settings/integrations")
      .then(async (r) => {
        if (r.status === 403) {
          setForbidden(true);
          setLoading(false);
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        if (d.success) {
          setItems(d.data.integrations ?? d.data);
          if (d.data.manageUrl) setManageUrl(d.data.manageUrl);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const connected = useMemo(() => items.filter((i) => i.configured), [items]);
  const pending = useMemo(() => items.filter((i) => !i.configured), [items]);

  if (loading) return <PageLoader />;
  if (forbidden) return null;

  return (
    <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
      <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-[#0B8A83]" />
            {t("dashboard.setf_int_title")}
          </CardTitle>
          <CardDescription>
            {t("dashboard.setf_int_lede")}
          </CardDescription>
        </div>
        <Button asChild size="sm" className="shrink-0 bg-[#0B8A83]">
          <Link href={manageUrl}>{t("dashboard.setf_manage_apis")}</Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="secondary">{t("dashboard.setf_connected_n", { count: connected.length })}</Badge>
          <Badge variant="outline">{t("dashboard.setf_pending_n", { count: pending.length })}</Badge>
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.provider}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5"
            >
              <div className="min-w-0">
                <p className="font-medium text-sm">{item.label}</p>
                <p className="text-slate-500 text-xs mt-0.5">{item.description}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  <Badge variant="outline" className="text-[10px]">
                    {item.isCustom && item.category === "Custom" ? t("dashboard.setf_custom") : item.category}
                  </Badge>
                  {item.isCustom && (
                    <Badge variant="outline" className="text-[10px]">
                      {t("dashboard.setf_custom")}
                    </Badge>
                  )}
                </div>
              </div>
              <Badge
                className={cn(
                  "shrink-0",
                  item.configured
                    ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-100"
                )}
              >
                {item.configured ? t("dashboard.setf_connected") : t("dashboard.setf_not_configured")}
              </Badge>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {t("dashboard.setf_int_note")}
        </p>
      </CardContent>
    </Card>
  );
}

function PrivacySection() {
  const { t } = useLocale();
  return (
    <Card className="border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.05)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#0B8A83]" />
          {t("dashboard.setf_priv_title")}
        </CardTitle>
        <CardDescription>
          {t("dashboard.setf_priv_lede")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600 leading-relaxed">
          {t("dashboard.setf_priv_body")}
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <QuickLink
            href="/dashboard/privacy-center"
            title={t("dashboard.setf_open_privacy")}
            description={t("dashboard.setf_priv_open_hint")}
            icon={Shield}
          />
          <QuickLink
            href="/legal/privacy"
            title={t("dashboard.setf_priv_policy")}
            description={t("dashboard.setf_priv_policy_hint")}
            icon={ExternalLink}
          />
        </div>
        <Button asChild className="bg-[#0B8A83]">
          <Link href="/dashboard/privacy-center">{t("dashboard.setf_go_privacy")}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function SecuritySection() {
  const { t } = useLocale();
  return (
    <div className="space-y-4">
      <TwoFactorSettings />
      <SecurityCentre />
      <Card className="border-slate-200/80">
        <CardHeader>
          <CardTitle className="text-base">{t("dashboard.setf_sessions")}</CardTitle>
          <CardDescription>{t("dashboard.setf_sessions_lede")}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-slate-600 space-y-2">
          <p>{t("dashboard.setf_sessions_expire")}</p>
          <p>
            {t("dashboard.setf_sessions_password")}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link href="/auth/forgot-password">{t("dashboard.setf_reset_password")}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

const PAYMENT_STATUS_TONE: Record<string, string> = {
  SUCCESSFUL: "bg-emerald-100 text-emerald-800",
  PENDING: "bg-amber-100 text-amber-900",
  FAILED: "bg-rose-100 text-rose-800",
  REFUNDED: "bg-slate-100 text-slate-700",
  DISPUTED: "bg-orange-100 text-orange-900",
};

type BillingHubData = {
  currentPlan: string;
  currentPlanName: string;
  currentPlanGuestLimit: number | null;
  currentPlanInvitationLimit: number | null;
  eventCount: number;
  organizationName?: string | null;
  adminFullAccess?: boolean;
  packages: Array<{
    name: string;
    slug: string;
    price: number;
    guestLimit: number;
    invitationLimit?: number;
  }>;
  invitationPackages: Array<{
    slug: string;
    name: string;
    priceGhs: number;
    guestCapacity: number | null;
    quoteOnly: boolean;
    ctaLabel: string | null;
    popular: boolean;
  }>;
  payments: Array<{
    id: string;
    purpose: string;
    status: string;
    amount: number;
    currency: string;
    reference: string;
    createdAt: string;
  }>;
  statusCounts: {
    SUCCESSFUL: number;
    PENDING: number;
    FAILED: number;
    REFUNDED: number;
    DISPUTED: number;
  };
  paymentTotal: number;
  celeYou: {
    cardCount: number;
    cards: Array<{
      id: string;
      displayName: string;
      slug: string;
      subscriptionStatus: string;
      subscriptionExpiresAt: string | null;
      isPublished: boolean;
    }>;
  };
  wallets: {
    eventWalletCount: number;
    balanceTotal: number;
    revenueTotal: number;
  };
};

function BillingSection({ upgradeHighlight }: { upgradeHighlight?: string | null }) {
  const { t, locale } = useLocale();
  const billingRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<BillingHubData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/settings/billing")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!upgradeHighlight || loading) return;
    billingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [upgradeHighlight, loading]);

  if (loading) return <PageLoader />;
  if (!data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-slate-500">
          {t("dashboard.setf_bill_load_fail")}
        </CardContent>
      </Card>
    );
  }

  const statusStrip: Array<{ key: keyof BillingHubData["statusCounts"]; label: string }> = [
    { key: "SUCCESSFUL", label: t("dashboard.setf_pay_ok") },
    { key: "PENDING", label: t("dashboard.setf_pay_pending") },
    { key: "FAILED", label: t("dashboard.setf_pay_failed") },
    { key: "REFUNDED", label: t("dashboard.setf_pay_refunded") },
  ];

  return (
    <div ref={billingRef} className="space-y-6">
      {upgradeHighlight && (
        <SectionMessage tone="info">
          {t("dashboard.setf_upgrade", { feature: upgradeHighlight.replace(/_/g, " ").toLowerCase() })}
        </SectionMessage>
      )}

      {/* Current platform plan */}
      <section
        className={cn(
          "rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0B8A83]/8 via-white to-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(15,23,42,0.05)]",
          upgradeHighlight && "ring-2 ring-[#0B8A83]/40"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0B8A83]">
              {t("dashboard.setf_current_plan")}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900">
              {data.currentPlanName}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {data.organizationName ? `${data.organizationName} · ` : ""}
              {data.eventCount === 1
                ? t("dashboard.setf_event_one", { count: data.eventCount })
                : t("dashboard.setf_event_many", { count: data.eventCount })}
              {data.currentPlanGuestLimit != null
                ? ` · ${t("dashboard.setf_up_to_guests", { count: data.currentPlanGuestLimit.toLocaleString() })}`
                : ""}
              {data.currentPlanInvitationLimit != null
                ? ` · ${t("dashboard.setf_invites_n", { count: data.currentPlanInvitationLimit.toLocaleString() })}`
                : ""}
              {data.adminFullAccess ? ` · ${t("dashboard.setf_all_unlocked")}` : ""}
            </p>
          </div>
          <Badge className="bg-[#0B8A83] text-white hover:bg-[#0B8A83]">
            {data.adminFullAccess ? t("dashboard.setf_admin_access") : t("dashboard.setf_active_plan")}
          </Badge>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild size="sm" className="bg-[#0B8A83] gap-1.5">
            <Link href="/pricing">
              <CreditCard className="h-4 w-4" /> {t("dashboard.setf_compare")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/dashboard/celepay">
              <Banknote className="h-4 w-4" /> {t("dashboard.setf_celepay")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/dashboard/wallet">
              <Wallet className="h-4 w-4" /> {t("dashboard.setf_wallets")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/dashboard/business-card/billing">
              <IdCard className="h-4 w-4" /> {t("dashboard.setf_celeyou_bill")}
            </Link>
          </Button>
          {upgradeHighlight && (
            <Button asChild variant="outline" size="sm">
              <a href={SALES_MAILTO}>{t("dashboard.setf_contact_sales")}</a>
            </Button>
          )}
        </div>
      </section>

      {/* Payment status across the platform */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t("dashboard.setf_bill_status")}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("dashboard.setf_bill_status_lede")}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statusStrip.map(({ key, label }) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3"
            >
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                {label}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {data.statusCounts[key]}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Linked product billing */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <QuickLink
          href="/dashboard/celepay"
          title={t("dashboard.setf_celepay")}
          description={t("dashboard.setf_celepay_lede")}
          icon={Banknote}
        />
        <QuickLink
          href="/dashboard/wallet"
          title={t("dashboard.setf_wallets")}
          description={
            data.wallets.eventWalletCount > 0
              ? data.wallets.eventWalletCount === 1
                ? t("dashboard.setf_wallet_one", {
                    count: data.wallets.eventWalletCount,
                    amount: data.wallets.balanceTotal.toLocaleString(),
                  })
                : t("dashboard.setf_wallet_many", {
                    count: data.wallets.eventWalletCount,
                    amount: data.wallets.balanceTotal.toLocaleString(),
                  })
              : t("dashboard.setf_wallet_empty")
          }
          icon={Wallet}
        />
        <QuickLink
          href="/dashboard/business-card/billing"
          title={t("dashboard.setf_celeyou_bill")}
          description={
            data.celeYou.cardCount > 0
              ? data.celeYou.cardCount === 1
                ? t("dashboard.setf_card_one", { count: data.celeYou.cardCount })
                : t("dashboard.setf_card_many", { count: data.celeYou.cardCount })
              : t("dashboard.setf_celeyou_empty")
          }
          icon={IdCard}
        />
        <QuickLink
          href="/pricing"
          title={t("dashboard.setf_public_pricing")}
          description={t("dashboard.setf_public_pricing_hint")}
          icon={Receipt}
        />
      </section>

      {/* Recent charges */}
      <section className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-4 py-3 sm:px-5">
          <h3 className="text-sm font-semibold text-slate-900">{t("dashboard.setf_recent")}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {data.paymentTotal === 0
              ? t("dashboard.setf_no_payments")
              : data.paymentTotal === 1
                ? t("dashboard.setf_pay_total_one", { count: data.paymentTotal, shown: data.payments.length })
                : t("dashboard.setf_pay_total_many", { count: data.paymentTotal, shown: data.payments.length })}
          </p>
        </div>
        {data.payments.length === 0 ? (
          <p className="px-4 py-8 sm:px-5 text-sm text-slate-500 text-center">
            {t("dashboard.setf_pay_empty")}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.payments.map((payment) => {
              const toneClass = PAYMENT_STATUS_TONE[payment.status] ?? "bg-slate-100 text-slate-700";
              return (
                <li
                  key={payment.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {purposeLabel(payment.purpose, t)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatWhen(payment.createdAt, t, locale)}
                      {" · "}
                      <span className="break-all">{payment.reference}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold tabular-nums text-slate-900">
                      {payment.currency} {payment.amount.toLocaleString()}
                    </span>
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        toneClass
                      )}
                    >
                      {paymentStatusLabel(payment.status, t)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* CeleYou snapshot */}
      {data.celeYou.cards.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{t("dashboard.setf_cy_plans")}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t("dashboard.setf_cy_plans_lede")}
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/business-card/billing">{t("dashboard.setf_manage_cy")}</Link>
            </Button>
          </div>
          <ul className="grid sm:grid-cols-2 gap-3">
            {data.celeYou.cards.map((card) => (
              <li
                key={card.id}
                className="rounded-xl border border-slate-200/80 bg-white px-4 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {card.displayName}
                    </p>
                    <p className="text-xs text-slate-500">/{card.slug}</p>
                  </div>
                  <Badge variant="outline">{celeYouStatusLabel(card.subscriptionStatus, t)}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {card.subscriptionExpiresAt
                    ? t("dashboard.setf_term_ends", { when: formatWhen(card.subscriptionExpiresAt, t, locale) })
                    : card.isPublished
                      ? t("dashboard.setf_published_free")
                      : t("dashboard.setf_draft")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Event packages */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{t("dashboard.setf_packages")}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("dashboard.setf_packages_lede")}
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {data.packages.map((pkg) => {
            const current = data.adminFullAccess || pkg.slug === data.currentPlan;
            return (
              <div
                key={pkg.slug}
                className={cn(
                  "rounded-xl border border-slate-200/80 bg-white p-4",
                  current && "ring-2 ring-[#0B8A83]/35 shadow-[0_8px_24px_rgba(11,138,131,0.1)]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{pkg.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {pkg.slug === "starter" || pkg.price === 0
                        ? t("dashboard.setf_tasting")
                        : t("dashboard.setf_guests_n", { count: pkg.guestLimit.toLocaleString() })}
                      {" · "}
                      {data.adminFullAccess
                        ? t("dashboard.setf_included_admin")
                        : pkg.price === 0
                          ? t("dashboard.setf_no_charge")
                          : t("dashboard.setf_ghs_event", { price: pkg.price })}
                    </p>
                  </div>
                  {data.adminFullAccess ? (
                    <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                      {t("dashboard.setf_unlocked")}
                    </Badge>
                  ) : pkg.slug === data.currentPlan ? (
                    <Badge className="bg-[#0B8A83]/12 text-[#0B8A83] hover:bg-[#0B8A83]/12">
                      {t("dashboard.setf_current")}
                    </Badge>
                  ) : null}
                </div>
                {!data.adminFullAccess && pkg.slug !== data.currentPlan && (
                  <Button variant="outline" size="sm" className="mt-3" asChild>
                    <Link href={pkg.price === 0 ? "/dashboard/events/create" : "/pricing"}>
                      {pkg.price === 0 ? t("dashboard.setf_stay_tasting") : t("dashboard.setf_unlock_pkg")}
                    </Link>
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Invitation catalogue */}
      {data.invitationPackages.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{t("dashboard.setf_invite_cat")}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {t("dashboard.setf_invite_cat_lede")}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {data.invitationPackages.map((pkg) => (
              <div
                key={pkg.slug}
                className="rounded-xl border border-slate-200/80 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{pkg.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {pkg.guestCapacity
                        ? t("dashboard.setf_up_to_guests_plain", { count: pkg.guestCapacity.toLocaleString() })
                        : t("dashboard.setf_custom_cap")}
                      {" · "}
                      {pkg.quoteOnly
                        ? t("dashboard.setf_quote_only")
                        : t("dashboard.setf_from_ghs", { price: pkg.priceGhs.toLocaleString() })}
                    </p>
                  </div>
                  {pkg.popular && (
                    <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100">
                      {t("dashboard.setf_popular")}
                    </Badge>
                  )}
                </div>
                <Button variant="outline" size="sm" className="mt-3" asChild>
                  <Link href="/invitations/catalogue">
                    {pkg.ctaLabel ?? (pkg.quoteOnly ? t("dashboard.setf_request_quote") : t("dashboard.setf_view_pkg"))}
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function SettingsHubClient() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SettingsHubContent />
    </Suspense>
  );
}
