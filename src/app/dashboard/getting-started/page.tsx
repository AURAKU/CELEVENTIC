"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PrimaryAction } from "@/components/layout/primary-action";
import { trackUsability } from "@/lib/navigation/usability-analytics";
import { markPendingWelcomeTour } from "@/lib/celeventic-guide/tour-storage";
import { findOnboardingIntent } from "@/lib/auth/onboarding-intents";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeOnboardingIntentCopy } from "@/lib/dashboard/organizer-chrome-i18n";
import {
  ArrowRight,
  CalendarHeart,
  CheckCircle2,
  Compass,
  Mail,
  QrCode,
  Sparkles,
  Users,
} from "lucide-react";
import type { AccountType } from "@prisma/client";

const HOW_IT_WORKS = [
  {
    icon: CalendarHeart,
    titleKey: "dashboard.start_how1_title",
    bodyKey: "dashboard.start_how1_body",
  },
  {
    icon: Mail,
    titleKey: "dashboard.start_how2_title",
    bodyKey: "dashboard.start_how2_body",
  },
  {
    icon: Users,
    titleKey: "dashboard.start_how3_title",
    bodyKey: "dashboard.start_how3_body",
  },
  {
    icon: QrCode,
    titleKey: "dashboard.start_how4_title",
    bodyKey: "dashboard.start_how4_body",
  },
];

function extractInvitePath(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = value.includes("://") ? new URL(value) : new URL(value, "https://www.celeventic.com");
    const invite = url.pathname.match(/\/invite\/([^/?#]+)/);
    if (invite?.[1]) return `/invite/${invite[1]}`;
  } catch {
    /* fall through */
  }
  if (/^[a-zA-Z0-9_-]{8,}$/.test(value)) return `/invite/${value}`;
  return null;
}

function GettingStartedContent() {
  const { t } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, update: updateSession } = useSession();
  const [completing, setCompleting] = useState(false);
  const [inviteInput, setInviteInput] = useState("");
  const [inviteError, setInviteError] = useState("");

  const intentParam = searchParams.get("intent");
  const accountType = (session?.user as { accountType?: AccountType })?.accountType;
  const joinIntent = intentParam === "join" || intentParam === "guest";
  const option = findOnboardingIntent(accountType ?? "EVENT_OWNER", joinIntent);
  const firstName = session?.user?.name?.split(" ")[0] ?? t("dashboard.start_there");
  const isVendor = accountType === "VENDOR";
  const isGuest = joinIntent;

  const primaryHref = useMemo(() => {
    if (isVendor) return "/vendor/onboarding";
    if (isGuest) return "/dashboard/invitations/workspace";
    return option?.primaryHref ?? "/dashboard/events/create";
  }, [isVendor, isGuest, option]);

  const primaryCta = isVendor
    ? t("dashboard.start_vendor_cta")
    : isGuest
      ? t("dashboard.start_guest_cta")
      : option
        ? localizeOnboardingIntentCopy(option.queryKey, "primaryCta", option.primaryCta, t)
        : t("dashboard.start_first_event_cta");

  async function finishAndGo(href: string, opts: { skipped?: boolean; tour?: boolean } = {}) {
    setCompleting(true);
    trackUsability(opts.skipped ? "onboarding_skipped" : "onboarding_completed", {
      startTour: opts.tour ? 1 : 0,
    });
    try {
      await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType: accountType ?? "EVENT_OWNER",
          skipped: Boolean(opts.skipped),
        }),
      });
      try {
        await updateSession();
      } catch {
        /* JWT refresh is best-effort; first-run routes are already allowlisted. */
      }
      if (opts.tour) markPendingWelcomeTour();
      router.push(href);
      router.refresh();
    } finally {
      setCompleting(false);
    }
  }

  function openInvite() {
    const path = extractInvitePath(inviteInput);
    if (!path) {
      setInviteError(t("dashboard.start_invite_error"));
      return;
    }
    setInviteError("");
    void finishAndGo(path);
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-10">
      <div className="text-center space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">
          {t("dashboard.start_you_are_in")}
        </p>
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900">
          {t("dashboard.start_welcome", { name: firstName })}
        </h1>
        <p className="text-slate-700 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
          {option
            ? localizeOnboardingIntentCopy(option.queryKey, "next", option.next, t)
            : t("dashboard.start_ready")}
        </p>
        {option ? (
          <p className="inline-flex items-center rounded-full bg-brand-50 text-brand-800 text-xs font-semibold px-3 py-1">
            {localizeOnboardingIntentCopy(option.queryKey, "title", option.title, t)}
          </p>
        ) : null}
      </div>

      {isGuest ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-sm">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">{t("dashboard.start_find_invite")}</h2>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">
              {t("dashboard.start_find_invite_lede")}
            </p>
          </div>
          <div className="action-row">
            <Input
              value={inviteInput}
              onChange={(e) => {
                setInviteInput(e.target.value);
                setInviteError("");
              }}
              placeholder="https://www.celeventic.com/invite/…"
              aria-label={t("dashboard.start_invite_aria")}
            />
            <Button onClick={openInvite} disabled={completing} className="shrink-0">
              {t("dashboard.start_open_invite")}
            </Button>
          </div>
          {inviteError ? <p className="text-sm text-red-600">{inviteError}</p> : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-brand-100 bg-white p-5 sm:p-7 shadow-[0_12px_40px_rgba(11,138,131,0.08)] space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">{t("dashboard.start_next_step")}</h2>
          <p className="text-sm text-slate-700 mt-1 leading-relaxed">
            {isGuest
              ? t("dashboard.start_guest_next")
              : isVendor
                ? t("dashboard.start_vendor_next")
                : t("dashboard.start_owner_next")}
          </p>
        </div>
        <div className="action-row">
          <PrimaryAction
            onClick={() => void finishAndGo(primaryHref, { tour: false })}
            disabled={completing}
            className="min-h-12"
          >
            {completing ? t("dashboard.start_opening") : primaryCta}
            <ArrowRight className="h-4 w-4" />
          </PrimaryAction>
          {!isVendor && !isGuest ? (
            <Button
              variant="outline"
              disabled={completing}
              className="min-h-12"
              onClick={() => void finishAndGo("/invitations/catalogue")}
            >
              {t("dashboard.start_from_template")}
            </Button>
          ) : null}
        </div>
      </div>

      {!isGuest ? (
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
            {t("dashboard.start_how")}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {HOW_IT_WORKS.map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.titleKey}
                  className="rounded-2xl border border-slate-200 bg-white p-4 flex gap-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 font-bold text-sm">
                    {i + 1}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 flex items-center gap-2">
                      <Icon className="h-4 w-4 text-brand-600" />
                      {t(item.titleKey)}
                    </p>
                    <p className="text-sm text-slate-700 mt-1 leading-relaxed">{t(item.bodyKey)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-2">
        <p className="font-semibold text-slate-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-brand-600" />
          {t("dashboard.start_finding")}
        </p>
        <p>
          {t("dashboard.start_finding_body")}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={() => void finishAndGo("/dashboard", { skipped: true, tour: false })}
          disabled={completing}
          className="min-h-11 text-slate-700 hover:text-slate-900 underline-offset-2 hover:underline"
        >
          {t("dashboard.start_explore")}
        </button>
        <Button
          variant="ghost"
          disabled={completing}
          onClick={() => void finishAndGo("/dashboard?tour=welcome", { tour: true })}
        >
          <Compass className="h-4 w-4" />
          {t("dashboard.start_tour")}
        </Button>
        <Link
          href="/legal/faq"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 text-brand-700 font-semibold hover:underline"
        >
          <Sparkles className="h-4 w-4" />
          {t("dashboard.start_need_help")}
        </Link>
      </div>
    </div>
  );
}

export default function GettingStartedPage() {
  const { t } = useLocale();
  return (
    <Suspense
      fallback={
        <div className="max-w-2xl mx-auto py-16 text-center text-sm text-slate-500">
          {t("dashboard.start_preparing")}
        </div>
      }
    >
      <GettingStartedContent />
    </Suspense>
  );
}
