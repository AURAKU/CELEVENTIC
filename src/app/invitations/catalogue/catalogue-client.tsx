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

const TIER_CHIPS = [
  { value: "all", label: "All tiers" },
  { value: "free", label: "Free" },
  { value: "premium", label: "Premium" },
];

/**
 * Gallery filters live in the URL (?eventType=&tier=&style=&q=&page=…).
 * The server counts the filtered catalogue and sends one page.
 */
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
    <div>
      <div className="mb-8 rounded-2xl border border-[#0B8A83]/20 bg-gradient-to-br from-[#0B8A83]/5 via-white to-[#D4A63A]/5 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#0B8A83] mb-2">
              Complete invitation experiences
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              Handcrafted templates, free to create, switch anytime
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every design includes RSVP, calendar save, maps, countdown, guest wishes, music, gallery, and gift QR.
              Change templates in the studio without losing your content.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { icon: Calendar, label: "Calendar" },
                { icon: MapPin, label: "Maps" },
                { icon: Heart, label: "Guest wishes" },
                { icon: RefreshCw, label: "Switch anytime" },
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
              Start free trial
            </Link>
          </Button>
        </div>
      </div>

      {highlightTemplate && (
        <div className="mb-8 rounded-2xl border-2 border-[#D4A63A]/60 bg-gradient-to-br from-[#D4A63A]/10 to-white p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#D4A63A] mb-3">
            The design you just experienced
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
              Building with {selectedPackage.name} · {formatInvitationPriceGhs(selectedPackage)}
            </p>
            <p className="text-sm text-slate-600 mt-0.5">
              Choose a template. After Paystack confirms, this package unlocks Studio
              {selectedPackage.teamChatAfterPay
                ? " and a chat with the Celeventic team."
                : "."}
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
          <option value="WEDDING">Wedding</option>
          <option value="ENGAGEMENT">Engagement</option>
          {EVENT_TYPES.filter((et) => et.value !== "WEDDING").map((et) => (
            <option key={et.value} value={et.value}>
              {et.label}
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
            {chip.label}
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
          Has motion
        </button>
      </div>

      <div className="mb-8 flex min-w-0 max-w-full flex-col gap-3 sm:grid sm:grid-cols-2 lg:flex lg:flex-row">
        <input
          type="search"
          placeholder="Search templates..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-11 min-w-0 w-full flex-1 rounded-xl border border-slate-200 px-4 text-sm focus:outline-none focus:border-[#0B8A83] focus:ring-2 focus:ring-[#0B8A83]/15 lg:min-w-[12rem]"
        />
        <select
          value={category}
          onChange={(e) => setParams({ category: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">All Categories</option>
          {INVITATION_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={style}
          onChange={(e) => setParams({ style: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">All Styles</option>
          {INVITATION_STYLES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={mood}
          onChange={(e) => setParams({ mood: e.target.value })}
          className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 px-3 text-sm"
        >
          <option value="all">All Moods</option>
          {INVITATION_MOODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <p className="text-sm text-slate-500 mb-6">
        {total === 1 ? "1 template" : `${total} templates`} · Preview live demos before you choose
      </p>

      {items.length === 0 ? (
        total > 0 ? (
          <p className="text-sm text-slate-500">No templates on this page.</p>
        ) : catalogueEmpty && !hasActiveFilters ? (
          <p className="text-sm text-slate-500">No templates in this catalogue yet.</p>
        ) : (
          <div className="text-center py-20 text-slate-500">
            <p>No templates match your filters.</p>
          </div>
        )
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((t) => (
            <div key={t.slug} className="relative">
              {isAdmin && hidden.has(t.slug) ? (
                <span className="absolute z-10 left-3 top-3 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                  Hidden from public
                </span>
              ) : null}
              <TemplateCard template={t} packageSlug={packageSlug} />
            </div>
          ))}
        </div>
      )}

      {pages > 1 ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            Page {page} of {pages}
            <span className="sr-only">{limit} per page</span>
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setParams({ page: page - 1 <= 1 ? null : String(page - 1) }, false)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= pages}
              onClick={() => setParams({ page: String(page + 1) }, false)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
