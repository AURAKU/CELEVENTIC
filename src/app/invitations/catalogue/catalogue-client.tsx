"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sparkles, RefreshCw, Calendar, MapPin, Heart } from "lucide-react";
import { TemplateCard } from "@/components/invitation-mvp/template-card";
import { DesignAdvisorBanner } from "@/components/invitation-os/design-advisor-banner";
import { Button } from "@/components/ui/button";
import { resolveCatalogueBrowse } from "@/lib/invitation-mvp/catalogue-query";
import {
  INVITATION_CATEGORIES,
  INVITATION_STYLES,
  INVITATION_MOODS,
  getCatalogTemplate,
  type CatalogTemplate,
} from "@/lib/invitation-mvp/catalogue";
import { EVENT_TYPES } from "@/lib/constants";
import { formatInvitationPriceGhs, getInvitationPackage } from "@/lib/invitation-mvp/packages";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  Wedding: "catalog.cat_wedding",
  Engagement: "catalog.cat_engagement",
  Birthday: "catalog.cat_birthday",
  Funeral: "catalog.cat_funeral",
  Church: "catalog.cat_church",
  Corporate: "catalog.cat_corporate",
  Lunch: "catalog.cat_lunch",
  Conference: "catalog.cat_conference",
  Concert: "catalog.cat_concert",
  "Private Event": "catalog.cat_private",
};

const TIER_CHIPS = [
  { value: "all", labelKey: "catalogue.tier_all" },
  { value: "free", labelKey: "catalogue.tier_free" },
  { value: "premium", labelKey: "catalogue.tier_premium" },
];

/**
 * Gallery filters live in the URL (?eventType=&tier=&style=&q=&page=…).
 * The server counts the filtered catalogue and sends one page.
 */
export function CataloguePageHeading() {
  const { t } = useLocale();
  return (
    <div className="text-center mb-10">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A]">{t("catalogue.page_title")}</h1>
      <p className="mt-3 text-slate-600 max-w-2xl mx-auto">{t("catalogue.page_lede")}</p>
    </div>
  );
}

export function CatalogueClient({
  items,
  page,
  pages,
  total,
  limit,
  catalogueEmpty = false,
  isAdmin = false,
  hiddenSlugs = [],
}: {
  items: CatalogTemplate[];
  page: number;
  pages: number;
  total: number;
  limit: number;
  catalogueEmpty?: boolean;
  isAdmin?: boolean;
  hiddenSlugs?: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useLocale();
  const browse = resolveCatalogueBrowse({
    eventType: searchParams.get("eventType"),
    category: searchParams.get("category"),
    style: searchParams.get("style"),
    mood: searchParams.get("mood"),
    tier: searchParams.get("tier"),
    parallax: searchParams.get("parallax"),
    search: searchParams.get("q"),
  });
  const { eventType, category, style, mood, tier, hasParallax: parallaxOnly, search: urlSearch } = browse;
  const highlightSlug = searchParams.get("template");
  const packageSlug = searchParams.get("package") ?? undefined;
  const selectedPackage = packageSlug ? getInvitationPackage(packageSlug) : undefined;
  const returned = page;
  const requestedPage = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);

  const setParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams.toString());
      if (resetPage) next.delete("page");
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "" || value === "all") next.delete(key);
        else next.set(key, value);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  const [searchInput, setSearchInput] = useState(urlSearch);
  useEffect(() => {
    if (searchInput === urlSearch) return;
    const id = setTimeout(() => setParams({ q: searchInput }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    if (requestedPage === returned) return;
    setParams({ page: returned <= 1 ? null : String(returned) }, false);
  }, [requestedPage, returned, setParams]);

  useEffect(() => {
    const ref = searchParams.get("ref");
    if (!ref) return;
    try {
      window.sessionStorage.setItem("celeventic:referrer-invite", ref);
    } catch {
      // storage unavailable, attribution silently skipped
    }
  }, [searchParams]);

  useEffect(() => {
    fetch("/api/invitation-os/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "TEMPLATE_VIEW", templateSlug: "catalogue" }),
    }).catch(() => {});
  }, []);

  const highlightTemplate = highlightSlug ? getCatalogTemplate(highlightSlug) : undefined;
  const hidden = new Set(hiddenSlugs);
  const hasActiveFilters =
    eventType !== "WEDDING" ||
    Boolean(browse.urlCategory) ||
    style !== "all" ||
    mood !== "all" ||
    tier !== "all" ||
    parallaxOnly ||
    Boolean(urlSearch.trim());

  return (
    <div className="pb-24 md:pb-8">
      <div className="mb-8 rounded-2xl border border-[#0B8A83]/20 bg-gradient-to-br from-[#0B8A83]/5 via-white to-[#D4A63A]/5 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#0B8A83] mb-2">
              {t("catalogue.kicker")}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              {t("catalogue.title")}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {t("catalogue.lede")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { icon: Calendar, label: t("catalogue.chip_calendar") },
                { icon: MapPin, label: t("catalogue.chip_maps") },
                { icon: Heart, label: t("catalogue.chip_wishes") },
                { icon: RefreshCw, label: t("catalogue.chip_switch") },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/80 border border-slate-200/80 text-slate-700"
                >
                  <Icon className="h-3.5 w-3.5 text-[#0B8A83]" />
                  {label}
                </span>
              ))}
            </div>
          </div>
          <Button asChild className="bg-[#0B8A83] hover:bg-[#097068] shrink-0">
            <Link href="/invitations/create/start">
              <Sparkles className="h-4 w-4 mr-2" />
              {t("catalogue.start_trial")}
            </Link>
          </Button>
        </div>
      </div>

      {highlightTemplate && (
        <div className="mb-8 rounded-2xl border-2 border-[#D4A63A]/60 bg-gradient-to-br from-[#D4A63A]/10 to-white p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#D4A63A] mb-3">
            {t("catalogue.highlight")}
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <TemplateCard template={highlightTemplate} packageSlug={packageSlug} />
          </div>
        </div>
      )}

      {selectedPackage ? (
        <div className="mb-6 rounded-2xl border border-[#0B8A83]/30 bg-[#0B8A83]/8 px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="text-sm font-semibold text-[#0F172A]">
              {t("catalogue.package_building", {
                name: selectedPackage.name,
                price: formatInvitationPriceGhs(selectedPackage),
              })}
            </p>
            <p className="text-sm text-slate-600 mt-0.5">
              {t("catalogue.package_choose")}
              {selectedPackage.teamChatAfterPay ? t("catalogue.package_chat") : "."}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mb-6 space-y-4">
        <select
          value={eventType}
          onChange={(e) => {
            const next = e.target.value;
            setParams({ eventType: next === "WEDDING" ? null : next, category: null });
          }}
          className="h-10 rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="WEDDING">{localizeEventTypeLabel("WEDDING", "Wedding", t)}</option>
          <option value="ENGAGEMENT">{t("catalog.cat_engagement")}</option>
          {EVENT_TYPES.filter((et) => et.value !== "WEDDING").map((et) => (
            <option key={et.value} value={et.value}>
              {localizeEventTypeLabel(et.value, et.label, t)}
            </option>
          ))}
        </select>
        <DesignAdvisorBanner eventType={eventType} />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {TIER_CHIPS.map((chip) => (
          <button
            key={chip.value}
            type="button"
            onClick={() => setParams({ tier: chip.value })}
            aria-pressed={tier === chip.value}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              tier === chip.value
                ? "bg-[#0B8A83] text-white border-[#0B8A83]"
                : "bg-white text-slate-600 border-slate-200 hover:border-[#0B8A83]/50"
            }`}
          >
            {t(chip.labelKey)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setParams({ parallax: parallaxOnly ? null : "true" })}
          aria-pressed={parallaxOnly}
          className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            parallaxOnly
              ? "bg-[#D4A63A] text-[#0F172A] border-[#D4A63A]"
              : "bg-white text-slate-600 border-slate-200 hover:border-[#D4A63A]/60"
          }`}
        >
          <Sparkles className="h-3 w-3" aria-hidden />
          {t("catalogue.has_motion")}
        </button>
      </div>

      <div className="mb-8 flex min-w-0 max-w-full flex-col gap-3 sm:grid sm:grid-cols-2 lg:flex lg:flex-row">
        <input
          type="search"
          placeholder={t("catalogue.search")}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-11 min-w-0 w-full flex-1 rounded-xl border border-slate-200 px-4 text-sm focus:outline-none focus:border-[#0B8A83] focus:ring-2 focus:ring-[#0B8A83]/15 lg:min-w-[12rem]"
        />
        <select
          value={category}
          onChange={(e) => setParams({ category: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">{t("catalogue.all_categories")}</option>
          {INVITATION_CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL_KEYS[c] ? t(CATEGORY_LABEL_KEYS[c]) : c}</option>
          ))}
        </select>
        <select
          value={style}
          onChange={(e) => setParams({ style: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">{t("catalogue.all_styles")}</option>
          {INVITATION_STYLES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={mood}
          onChange={(e) => setParams({ mood: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">{t("catalogue.all_moods")}</option>
          {INVITATION_MOODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <p className="text-sm text-slate-500 mb-6">
        {total === 1 ? t("catalogue.count_one") : t("catalogue.count_many", { count: total })} · {t("catalogue.preview_hint")}
      </p>

      {items.length === 0 ? (
        total > 0 ? (
          <p className="text-sm text-slate-500">{t("catalogue.empty_page")}</p>
        ) : catalogueEmpty && !hasActiveFilters ? (
          <p className="text-sm text-slate-500">{t("catalogue.empty_catalogue")}</p>
        ) : (
          <div className="text-center py-20 text-slate-500">
            <p>{t("catalogue.empty_filters")}</p>
          </div>
        )
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((template) => (
            <div key={template.slug} className="relative">
              {isAdmin && hidden.has(template.slug) ? (
                <span className="absolute z-10 left-3 top-3 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                  {t("catalogue.hidden")}
                </span>
              ) : null}
              <TemplateCard template={template} packageSlug={packageSlug} />
            </div>
          ))}
        </div>
      )}

      {pages > 1 ? (
        <div className="relative z-20 mt-8 flex flex-wrap items-center justify-between gap-3 pb-4">
          <p className="text-sm text-slate-500">
            {t("catalogue.page_of", { page, pages })}
            <span className="sr-only">{t("catalogue.per_page", { limit })}</span>
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setParams({ page: page - 1 <= 1 ? null : String(page - 1) }, false)}
            >
              {t("catalogue.previous")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= pages}
              onClick={() => setParams({ page: String(page + 1) }, false)}
            >
              {t("catalogue.next")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
