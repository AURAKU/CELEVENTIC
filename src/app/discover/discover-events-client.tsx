"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EVENT_TYPES } from "@/lib/constants";
import { PaginationBar } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { AnnouncementCard } from "@/components/discover/announcement-card";
import { discoverFilterChipClass, PublicEventTypeFilter } from "@/components/discover/public-event-type-filter";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import {
  discoverDateParts,
  discoverOfferLabel,
  discoverPlaceLabel,
  discoverTicketCta,
  guestPageHref,
  ticketPageHref,
  type PublicDiscoverEvent,
} from "@/lib/discovery/public-event";
import styles from "@/components/discover/billboard.module.css";

type WhenMode = "upcoming" | "all" | "date";

type Filters = {
  q: string;
  type: string;
  when: WhenMode;
  date: string;
  page: number;
};

type Listing = {
  events: PublicDiscoverEvent[];
  total: number;
  pages: number;
  announced: number;
  spotlight: PublicDiscoverEvent[];
};

const TYPE_LABELS = Object.fromEntries(EVENT_TYPES.map((item) => [item.value, item.label]));

function accraToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Accra",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function readFilters(): Filters {
  const params = new URLSearchParams(window.location.search);
  const whenParam = params.get("when");
  const when: WhenMode = whenParam === "all" || whenParam === "date" ? whenParam : "upcoming";
  return {
    q: params.get("q") ?? "",
    type: params.get("type") ?? "",
    when,
    date: params.get("date") ?? "",
    page: Math.max(1, Number(params.get("page") || "1") || 1),
  };
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return reduced;
}

export function DiscoverEventsClient() {
  const { t } = useLocale();
  const reduced = useReducedMotion();
  const [filters, setFilters] = useState<Filters | null>(null);
  const [qInput, setQInput] = useState("");
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [spot, setSpot] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const initial = readFilters();
    setFilters(initial);
    setQInput(initial.q);
  }, []);

  useEffect(() => {
    if (!filters) return;
    const handle = window.setTimeout(() => {
      setFilters((current) => {
        if (!current || current.q === qInput) return current;
        return { ...current, q: qInput, page: 1 };
      });
    }, 280);
    return () => window.clearTimeout(handle);
  }, [qInput, filters]);

  useEffect(() => {
    if (!filters) return;
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.type) params.set("type", filters.type);
    if (filters.when !== "upcoming") params.set("when", filters.when);
    if (filters.when === "date" && filters.date) params.set("date", filters.date);
    if (filters.page > 1) params.set("page", String(filters.page));
    const next = params.toString();
    const current = window.location.search.replace(/^\?/, "");
    if (next !== current) {
      const path = window.location.pathname;
      window.history.replaceState(null, "", next ? `${path}?${next}` : path);
    }
  }, [filters]);

  useEffect(() => {
    if (!filters) return;
    const controller = new AbortController();
    const params = new URLSearchParams({
      when: filters.when,
      page: String(filters.page),
      limit: String(PUBLIC_GRID_LIMIT),
    });
    if (filters.q) params.set("q", filters.q);
    if (filters.type) params.set("type", filters.type);
    if (filters.when === "date" && filters.date) params.set("date", filters.date);

    setLoading(true);
    setError(false);
    fetch(`/api/discovery?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) throw new Error("billboard");
        setListing({
          events: data.data.events ?? data.data.items ?? [],
          total: data.data.total ?? 0,
          pages: data.data.pages ?? 1,
          announced: data.data.announced ?? data.data.total ?? 0,
          spotlight: data.data.spotlight ?? [],
        });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [filters]);

  const slides = listing?.spotlight ?? [];
  const slideKey = slides.map((event) => event.id).join("|");
  useEffect(() => {
    setSpot(0);
  }, [slideKey]);

  useEffect(() => {
    if (reduced || paused || slides.length < 2) return;
    const id = window.setInterval(() => {
      setSpot((current) => (current + 1) % slides.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [reduced, paused, slides.length, slideKey]);

  const feature = slides[reduced ? 0 : spot] ?? null;
  const ticker = useMemo(() => {
    if (!slides.length) return t("discover.empty_title");
    return slides
      .map((event) => {
        const place = discoverPlaceLabel(event);
        return place ? `${event.title}  ·  ${place}` : event.title;
      })
      .join("     ·     ");
  }, [slides, t]);

  function patch(next: Partial<Filters>, resetPage = true) {
    setFilters((current) => (current ? { ...current, ...next, page: resetPage ? 1 : (next.page ?? current.page) } : current));
  }

  const announced = listing?.announced ?? 0;
  const featureId = slides[0]?.id;
  const boardEvents = (listing?.events ?? []).filter((event) => event.id !== featureId);
  const filtersActive = Boolean(
    filters && (filters.q || filters.type || filters.when !== "upcoming")
  );
  const chip = discoverFilterChipClass;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pb-16 lg:pt-6">
      {/* First viewport: one billboard composition — brand + live event, no extra marketing stack */}
      <section
        aria-label={t("discover.now_announcing")}
        className="overflow-hidden rounded-[1.75rem] bg-gradient-hero text-white shadow-[0_24px_60px_rgba(15,23,42,0.18)]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3 sm:px-8">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E8C27A]/95">
              Celeventic · {t("discover.open_public")}
            </p>
            <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {t("discover.events_join")}
            </h1>
          </div>
          {announced > 0 ? (
            <p className="shrink-0 text-xs font-semibold text-white/65">
              {announced} {announced === 1 ? t("discover.event_one") : t("discover.event_many")}
            </p>
          ) : null}
        </div>
        <div className={styles.ticker} aria-hidden="true">
          <div className={reduced ? styles.trackStill : styles.track}>
            <span>{ticker}</span>
            <span>{ticker}</span>
          </div>
        </div>
        {loading && !listing ? (
          <div className="px-6 py-16 sm:px-10">
            <div className="h-4 w-32 animate-pulse rounded bg-white/20" />
            <div className="mt-5 h-10 w-2/3 max-w-lg animate-pulse rounded bg-white/15" />
            <div className="mt-4 h-4 w-1/2 max-w-sm animate-pulse rounded bg-white/10" />
          </div>
        ) : error ? (
          <div className="px-6 py-16 sm:px-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E8C27A]">{t("discover.now_announcing")}</p>
            <h2 className="mt-3 font-display text-3xl font-bold">{t("discover.empty_title")}</h2>
            <p className="mt-3 max-w-xl text-white/80">The board could not load. Refresh the page to try again.</p>
          </div>
        ) : feature ? (
          <HeroSlide key={feature.id} event={feature} />
        ) : (
          <div className="px-6 py-16 sm:px-10 sm:py-20">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E8C27A]">{t("discover.now_announcing")}</p>
            <h2 className="mt-3 max-w-xl font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {filtersActive ? t("discover.no_match") : t("discover.empty_title")}
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">
              {filtersActive ? t("discover.events_join_body") : t("discover.empty_body")}
            </p>
          </div>
        )}
      </section>

      <section id="public-events" aria-labelledby="billboard-board-title">
        <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="billboard-board-title" className="font-display text-2xl font-bold tracking-tight text-[#0f172a]">
              {t("discover.on_the_board")}
            </h2>
            {announced > 0 ? (
              <p className="mt-1 text-sm font-semibold text-slate-500">
                {announced} {announced === 1 ? t("discover.event_one") : t("discover.event_many")}
              </p>
            ) : null}
          </div>
          <div className="w-full max-w-md">
            <label htmlFor="billboard-search" className="mb-1 block text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              {t("discover.search_label")}
            </label>
            <Input
              id="billboard-search"
              value={qInput}
              onChange={(event) => setQInput(event.target.value)}
              placeholder={t("discover.search_placeholder")}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className={chip(filters?.when === "upcoming")} onClick={() => patch({ when: "upcoming" })}>
            {t("discover.when_upcoming")}
          </button>
          <button type="button" className={chip(filters?.when === "all")} onClick={() => patch({ when: "all" })}>
            {t("discover.when_any")}
          </button>
          <button
            type="button"
            className={chip(filters?.when === "date")}
            onClick={() => patch({ when: "date", date: filters?.date || accraToday() })}
          >
            {t("discover.on_date")}
          </button>
          {filters?.when === "date" ? (
            <input
              type="date"
              aria-label={t("discover.on_date")}
              value={filters.date}
              onChange={(event) => patch({ when: "date", date: event.target.value })}
              className="h-10 rounded-full border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
            />
          ) : null}
        </div>

        <PublicEventTypeFilter value={filters?.type ?? ""} onChange={(type) => patch({ type })} />

        {loading && !listing ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={`${styles.announcement} pointer-events-none`}>
              <div className="aspect-[2.35/1] animate-pulse bg-slate-200" />
              <div className="space-y-3 p-4">
                <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
            <div className={`${styles.announcement} pointer-events-none`}>
              <div className="aspect-[2.35/1] animate-pulse bg-slate-200" />
              <div className="space-y-3 p-4">
                <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          </div>
        ) : listing && boardEvents.length > 0 ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              {boardEvents.map((event, index) => (
                <AnnouncementCard key={event.id} event={event} index={index} />
              ))}
            </div>
            <PaginationBar
              page={filters?.page ?? 1}
              pages={listing.pages}
              total={listing.total}
              limit={PUBLIC_GRID_LIMIT}
              onPageChange={(page) => patch({ page }, false)}
              className="mt-8"
            />
          </>
        ) : feature ? (
          <p className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-10 text-center text-base text-slate-600">
            {t("discover.only_one")}
          </p>
        ) : null}
      </section>
    </div>
  );
}

function HeroSlide({ event }: { event: PublicDiscoverEvent }) {
  const { t, locale } = useLocale();
  const date = discoverDateParts(event.startDate, event.endDate, {
    locale,
    hasClock: event.startHasClock,
    timeZone: event.timeZone,
  });
  const place = discoverPlaceLabel(event);
  const typeLabel = localizeEventTypeLabel(
    event.eventType,
    TYPE_LABELS[event.eventType] ?? event.eventType.replace(/_/g, " "),
    t
  );
  const detail = event.description || t("discover.detail_fallback");
  const offer = discoverOfferLabel(event, t);
  const ticketCta = discoverTicketCta(event, t);
  const selling = event.ticketsSelling;

  return (
    <div
      data-tickets-selling={selling ? "true" : "false"}
      className={`${styles.fade} grid gap-8 px-6 py-8 sm:px-10 sm:py-12 lg:grid-cols-[9rem_minmax(0,1fr)] lg:items-center`}
    >
      <div className="text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E8C27A]">{date.month}</p>
        <p className="font-display text-6xl font-bold leading-none">{date.day}</p>
        <p className="mt-2 text-sm text-white/75">{date.weekday} {date.year}</p>
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E8C27A]">{t("discover.now_announcing")}</p>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold">{typeLabel}</span>
          {event.status === "LIVE" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-2.5 py-1 text-xs font-semibold">
              <span className={`${styles.liveDot} h-1.5 w-1.5 rounded-full bg-white`} />
              Live
            </span>
          ) : null}
        </div>
        <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-5xl">{event.title}</h2>
        <p className="mt-4 text-base text-white/85">
          <span className="font-semibold text-white">{t("discover.time_label")}</span>
          <span className="mx-2 text-white/40">·</span>
          {date.time}
        </p>
        <p className="mt-1 text-base text-white/85">
          <span className="font-semibold text-white">{t("discover.location_label")}</span>
          <span className="mx-2 text-white/40">·</span>
          {place || t("discover.location_tbd")}
        </p>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">{detail}</p>
        {offer ? <p className="mt-3 text-base font-semibold text-[#E8C27A]">{offer}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {selling ? (
            <Link
              href={ticketPageHref(event)}
              aria-label={`${ticketCta} — ${event.title}`}
              className="inline-flex min-h-11 items-center rounded-xl bg-[#E8C27A] px-4 text-sm font-semibold text-[#0f172a] transition hover:bg-[#f0d08a]"
            >
              {ticketCta}
            </Link>
          ) : null}
          <Link
            href={guestPageHref(event)}
            aria-label={`${t("discover.guest_page")} — ${event.title}`}
            className={
              selling
                ? "inline-flex min-h-11 items-center rounded-xl border border-white/40 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                : "inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-[#0f172a] transition hover:bg-[#f6efe2]"
            }
          >
            {t("discover.guest_page")}
          </Link>
        </div>
      </div>
    </div>
  );
}
