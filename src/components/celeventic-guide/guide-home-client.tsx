"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GuideCard, type GuideCardData } from "./guide-card";
import { StartHereJourneys } from "./start-here-journeys";
import { FirstTimeHelpBanner } from "./first-time-help-banner";
import { GuestQuickActions } from "./guest-quick-actions";
import { GuestFirstTimeIntro } from "./guest-first-time-intro";
import { PUBLIC_GUIDE_ROLES } from "@/lib/celeventic-guide/types";
import type { GuideCategory, GuideRole } from "@/lib/celeventic-guide/types";
import { trackGuideEvent } from "@/lib/celeventic-guide/analytics";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeGuestGuideCard } from "@/lib/celeventic-guide/guest-article-i18n";
import {
  localizeGuideCategoryLabel,
  localizeGuideRoleLabel,
} from "@/lib/celeventic-guide/guide-chrome-i18n";

export function GuideHomeClient({
  initialGuides,
  initialPage,
  initialPages,
  initialTotal,
  initialQuery = "",
  initialRole,
  initialCategory = "ALL",
  categories,
  preferredRole,
}: {
  initialGuides: GuideCardData[];
  initialPage: number;
  initialPages: number;
  initialTotal: number;
  initialQuery?: string;
  initialRole: GuideRole | "ALL";
  initialCategory?: GuideCategory | "ALL";
  categories: GuideCategory[];
  preferredRole?: GuideRole | null;
}) {
  const { t, locale } = useLocale();
  const [forceGuestTour, setForceGuestTour] = useState(false);
  const [q, setQ] = useState(initialQuery);
  const [debouncedQ, setDebouncedQ] = useState(initialQuery.trim());
  const [role, setRole] = useState<GuideRole | "ALL">(initialRole);
  const [category, setCategory] = useState<GuideCategory | "ALL">(initialCategory);
  const [guides, setGuides] = useState<GuideCardData[]>(initialGuides);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(initialPage);
  const [pages, setPages] = useState(initialPages);
  const [total, setTotal] = useState(initialTotal);
  const filterKey = `${debouncedQ}\0${role}\0${category}`;
  const filterKeyRef = useRef(filterKey);
  const initialLocaleRef = useRef(locale);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q")?.toLowerCase() ?? "";
    setForceGuestTour(qParam.includes("show me around") || params.get("tour") === "1");
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q.trim()), 220);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    if (filterKeyRef.current === filterKey) return;
    filterKeyRef.current = filterKey;
    setPage(1);
  }, [filterKey]);

  useEffect(() => {
    const filters = new URLSearchParams();
    if (debouncedQ) filters.set("q", debouncedQ);
    if (role !== "ALL") filters.set("role", role);
    if (category !== "ALL") filters.set("category", category);
    if (page > 1) filters.set("page", String(page));
    const next = filters.toString();
    const path = window.location.pathname;
    const current = window.location.search.replace(/^\?/, "");
    if (current !== next) {
      window.history.replaceState(null, "", next ? `${path}?${next}` : path);
    }
  }, [debouncedQ, role, category, page]);

  useEffect(() => {
    const matchesInitial =
      debouncedQ === initialQuery.trim() &&
      role === initialRole &&
      category === initialCategory &&
      page === initialPage &&
      reloadKey === 0 &&
      locale === initialLocaleRef.current;
    if (matchesInitial) {
      setGuides(initialGuides);
      setPages(initialPages);
      setTotal(initialTotal);
      setSearching(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setError(null);
    const filters = new URLSearchParams();
    if (debouncedQ) filters.set("q", debouncedQ);
    if (role !== "ALL") filters.set("role", role);
    if (category !== "ALL") filters.set("category", category);
    filters.set("locale", locale);
    const extra = filters.toString();
    const suffix = extra ? `&${extra}` : "";
    void fetch(`/api/guides/search?page=${page}&limit=${PUBLIC_GRID_LIMIT}${suffix}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !Array.isArray(data.items)) {
          setError(t("guide.load_error"));
          setGuides([]);
          return;
        }
        const items = data.items as GuideCardData[];
        setGuides(items);
        setPages(typeof data.pages === "number" ? data.pages : 1);
        setTotal(typeof data.total === "number" ? data.total : 0);
        const returned = Number(data.page);
        if (Number.isFinite(returned)) {
          setPage((current) => (current === returned ? current : returned));
        }
        if (debouncedQ || role !== "ALL" || category !== "ALL") {
          trackGuideEvent(items.length ? "guide_search" : "guide_search_no_result", {
            q: debouncedQ.slice(0, 80),
            results: typeof data.total === "number" ? data.total : items.length,
            role,
            page,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(t("guide.load_error"));
          setGuides([]);
          setSearching(false);
        }
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    page,
    debouncedQ,
    role,
    category,
    reloadKey,
    initialGuides,
    initialPage,
    initialPages,
    initialTotal,
    initialQuery,
    initialRole,
    initialCategory,
    locale,
    t,
  ]);

  return (
    <div className="space-y-8">
      <FirstTimeHelpBanner />
      <StartHereJourneys preferredRole={preferredRole} />
      {(role === "GUEST" || preferredRole === "GUEST") && (
        <div className="space-y-4">
          <GuestFirstTimeIntro
            invitationId="celeventic-guide-hub"
            guestId="guide-visitor"
            forceOpen={forceGuestTour}
          />
          <GuestQuickActions />
        </div>
      )}

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("guide.search_placeholder")}
          className="pl-10 h-12 rounded-xl bg-white/90 border-slate-200"
          aria-label={t("guide.search_aria")}
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("guide.filter_role")}>
        <FilterChip active={role === "ALL"} onClick={() => setRole("ALL")}>
          {t("guide.all_roles")}
        </FilterChip>
        {PUBLIC_GUIDE_ROLES.map((r) => (
          <FilterChip key={r} active={role === r} onClick={() => setRole(r)}>
            {localizeGuideRoleLabel(r, t)}
          </FilterChip>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("guide.filter_category")}>
        <FilterChip active={category === "ALL"} onClick={() => setCategory("ALL")}>
          {t("guide.all_topics")}
        </FilterChip>
        {categories.map((c) => (
          <FilterChip key={c} active={category === c} onClick={() => setCategory(c)}>
            {localizeGuideCategoryLabel(c, t)}
          </FilterChip>
        ))}
      </div>

      <div aria-live="polite">
        {searching ? (
          <p className="text-sm text-slate-500" role="status">
            {t("guide.searching")}
          </p>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="font-display text-lg text-slate-800">{error}</p>
          <Button type="button" className="mt-4" onClick={() => setReloadKey((current) => current + 1)}>
            {t("guide.try_again")}
          </Button>
        </div>
      ) : !searching && guides.length === 0 ? (
        total > 0 ? (
          <p className="text-sm text-slate-500">{t("guide.empty_page")}</p>
        ) : debouncedQ || role !== "ALL" || category !== "ALL" ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
            <p className="font-display text-lg text-slate-800">{t("guide.empty_matched")}</p>
            <p className="text-sm text-slate-500 mt-2">{t("guide.empty_hint")}</p>
            <Link href="/legal/contact" className="inline-block mt-4 text-sm text-brand-700 hover:underline">
              {t("guide.empty_contact")}
            </Link>
          </div>
        ) : (
          <p className="text-sm text-slate-500">{t("guide.empty_directory")}</p>
        )
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {guides.map((g) => (
            <GuideCard key={g.slug} guide={localizeGuestGuideCard(g, t)} />
          ))}
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label={t("guide.pages_aria")} className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {t("guide.pages_label", { page, pages })}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              {t("invite.previous")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              disabled={page >= pages}
              onClick={() => setPage((current) => current + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
        active
          ? "bg-brand-700 text-white shadow-sm"
          : "bg-white/80 text-slate-600 border border-slate-200 hover:border-brand-300"
      )}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}
