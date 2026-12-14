"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import { CeleYouFeatureTile } from "@/components/landing/celeyou-feature-tile";
import {
  HOME_MORE_IDS,
  HOME_PRIMARY_IDS,
  LANDING_DIRECTORY,
  serviceOpenHref,
  type LandingService,
} from "@/components/landing/service-catalog";

const RECENT_LIMIT = 4;

function servicesFor(ids: readonly string[]): LandingService[] {
  return ids
    .map((id) => LANDING_DIRECTORY.find((item) => item.id === id))
    .filter((item): item is LandingService => Boolean(item));
}

function matches(item: LandingService, query: string, t: (key: string) => string) {
  if (!query) return true;
  return t(item.nameKey).toLocaleLowerCase().includes(query);
}

function recentStorageKey(userId: string) {
  return `celeventic-home-recent:${userId}`;
}

function readRecent(userId: string): string[] {
  try {
    const raw = window.localStorage.getItem(recentStorageKey(userId));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string").slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

function AppTile({
  item,
  signedIn,
  t,
  onOpen,
}: {
  item: LandingService;
  signedIn: boolean;
  t: (key: string) => string;
  onOpen: (id: string) => void;
}) {
  const href = serviceOpenHref(item, signedIn);
  const name = t(item.nameKey);
  const restriction = item.detailKey ? t(item.detailKey) : "";
  const aria = restriction ? `${name}. ${restriction}` : name;
  const className =
    "flex min-h-11 w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-1 text-center transition-colors motion-reduce:transition-none hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f0e8]";
  const inner = (
    <>
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-[1.25rem] border border-[#e7dcc8] bg-white text-[#0B6E68] shadow-[0_8px_18px_rgba(48,32,12,0.08)]">
        <item.icon className={item.iconClassName ?? "h-6 w-6"} aria-hidden />
      </span>
      <span className="block w-full break-words text-[12px] font-semibold leading-tight text-[#1c1612]">
        {name}
      </span>
    </>
  );

  if (!href) {
    return (
      <div className={className} aria-label={aria}>
        {inner}
      </div>
    );
  }

  return (
    <Link href={href} className={className} aria-label={aria} onClick={() => onOpen(item.id)}>
      {inner}
    </Link>
  );
}

export function Features() {
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated" && Boolean(session?.user);
  const userId = signedIn && session?.user?.id ? session.user.id : "";
  const [query, setQuery] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const primary = useMemo(() => servicesFor(HOME_PRIMARY_IDS), []);
  const more = useMemo(() => servicesFor(HOME_MORE_IDS), []);
  const needle = query.trim().toLocaleLowerCase();
  const shownPrimary = primary.filter((item) => matches(item, needle, t));
  const shownMore = more.filter((item) => matches(item, needle, t));
  const moreVisible = needle.length > 0 || moreOpen;
  const recent = recentIds
    .map((id) => LANDING_DIRECTORY.find((item) => item.id === id))
    .filter((item): item is LandingService => Boolean(item));

  useEffect(() => {
    if (!userId) {
      setRecentIds([]);
      return;
    }
    setRecentIds(readRecent(userId));
  }, [userId]);

  function remember(id: string) {
    if (!userId) return;
    const next = [id, ...recentIds.filter((item) => item !== id)].slice(0, RECENT_LIMIT);
    setRecentIds(next);
    try {
      window.localStorage.setItem(recentStorageKey(userId), JSON.stringify(next));
    } catch {
      // Recent services are a convenience. A full store must not block navigation.
    }
  }

  return (
    <section id="services" className="scroll-mt-24 bg-mesh pb-8 pt-5 sm:pt-7">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-4 text-center sm:mb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">Celeventic</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl">
            {t("landing.svc_title")}
          </h1>
        </div>

        <div className="mb-4">
          <CeleYouFeatureTile />
        </div>

        <div className="mx-auto max-w-3xl sm:max-w-5xl">
        <label className="block">
          <span className="sr-only">{t("landing.home_search_label")}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("landing.home_search_placeholder")}
            className="h-12 w-full rounded-full border border-[#d7e6e4] bg-white/90 px-5 text-base text-[#1c1612] shadow-[0_8px_24px_rgba(11,138,131,0.08)] outline-none placeholder:text-[#6b7c79] focus-visible:ring-2 focus-visible:ring-[#0B8A83]"
          />
        </label>

        {recent.length > 0 ? (
          <div className="mt-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a7b6a]">
              {t("landing.home_recent")}
            </h2>
            <ul className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-8">
              {recent.map((item) => (
                <li key={`recent-${item.id}`}>
                  <AppTile item={item} signedIn={signedIn} t={t} onOpen={remember} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <ul className="mt-5 grid grid-cols-4 gap-x-1 gap-y-4 sm:grid-cols-8" aria-label={t("landing.svc_title")}>
          {shownPrimary.map((item) => (
            <li key={item.id} id={`service-${item.id}`}>
              <AppTile item={item} signedIn={signedIn} t={t} onOpen={remember} />
            </li>
          ))}
        </ul>

        {shownMore.length > 0 ? (
          <div className="mt-4">
            <button
              type="button"
              className="inline-flex min-h-11 items-center rounded-full border border-[#e4d5bf] bg-white px-4 text-sm font-semibold text-[#1c1612] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]"
              aria-expanded={moreVisible}
              onClick={() => setMoreOpen((open) => !open)}
            >
              {moreVisible && !needle ? t("landing.home_fewer_services") : t("landing.home_all_services")}
            </button>
            {moreVisible ? (
              <ul className="mt-4 grid grid-cols-4 gap-x-1 gap-y-4 sm:grid-cols-8">
                {shownMore.map((item) => (
                  <li key={item.id} id={`service-${item.id}`}>
                    <AppTile item={item} signedIn={signedIn} t={t} onOpen={remember} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {needle && shownPrimary.length === 0 && shownMore.length === 0 ? (
          <p className="mt-6 text-sm text-[#5c5146]">
            {t("landing.home_no_match")}{" "}
            <Link
              href="/discover"
              className="font-semibold text-[#0B6E68] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]"
            >
              {t("landing.home_search_events")}
            </Link>
          </p>
        ) : null}
        </div>
      </div>
    </section>
  );
}
