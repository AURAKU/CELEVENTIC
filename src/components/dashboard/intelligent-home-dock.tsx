"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  CeleYouIcon,
  EventsIcon,
  InviteIcon,
  MessagesIcon,
  PocketIcon,
  ScanIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  TicketingIcon,
  WalletIcon,
} from "@/components/icons/shell-icon";
import type { CeleventicIconId } from "@/components/icons/celeventic-icon";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import { useLocale } from "@/components/i18n/locale-provider";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import {
  CELEPOCKET_PRODUCT_NAME,
  celepocketCopy,
} from "@/lib/ecosystem/celepocket-identity";
import {
  getTimeOfDayGreeting,
  INTELLIGENT_HOME_QUICK_ACTIONS,
  resolvePinnedQuickActions,
  type IntelligentHomeSummary,
} from "@/lib/ecosystem/intelligent-home";
import {
  EcosystemBottomSheet,
  EcosystemEmptyState,
  EcosystemErrorState,
  EcosystemSkeleton,
  EcosystemStatusBadge,
  EcosystemTouchButton,
} from "@/components/ecosystem/ecosystem-primitives";

interface SearchHit {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  href: string;
}

const PINNED_STORAGE_KEY = "celeventic.home.pinnedActions.v1";

export function IntelligentHomeDock({
  summary,
  featureFlags,
}: {
  summary: IntelligentHomeSummary;
  featureFlags: Record<EcosystemFeatureKey, boolean>;
}) {
  const { locale } = useLocale();
  const [greeting, setGreeting] = useState("Welcome back");
  const [pinnedIds, setPinnedIds] = useState<string[]>(() =>
    INTELLIGENT_HOME_QUICK_ACTIONS.filter((a) => a.defaultPinned).map((a) => a.id)
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // Universal search state (wired to /api/v2/ecosystem/search)
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchHits, setSearchHits] = useState<SearchHit[] | null>(null);

  useEffect(() => {
    setGreeting(getTimeOfDayGreeting(new Date().getHours()));
    try {
      const saved = window.localStorage.getItem(PINNED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((x) => typeof x === "string")) {
          setPinnedIds(parsed);
        }
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  function togglePinnedAction(id: string) {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  async function runUniversalSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchHits(null);
      setSearchError(null);
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(
        `/api/v2/ecosystem/search?q=${encodeURIComponent(trimmed)}&limit=8`,
        { credentials: "same-origin" }
      );
      if (!res.ok) throw new Error("Unable to complete search right now.");
      const json = (await res.json()) as { data?: { items?: SearchHit[] } };
      setSearchHits(json.data?.items ?? []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Network error while searching.");
      setSearchHits(null);
    } finally {
      setSearching(false);
    }
  }

  const visibleActions = resolvePinnedQuickActions(pinnedIds);

  return (
    <section
      aria-label="Intelligent Home Foundation"
      className="space-y-5 rounded-3xl border border-slate-200/80 bg-[color:var(--cele-surface,#fff)] p-4 shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      {/* Greeting + Quick Customize */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83] dark:text-[#2DD4BF]">
            Intelligent Home
          </p>
          <h2 className="mt-0.5 truncate text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            {greeting}, {summary.firstName}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/scan"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0B8A83] px-4 py-2 text-sm font-semibold text-white hover:bg-[#097068] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2"
          >
            <ScanIcon className="h-4 w-4" aria-hidden="true" />
            Scan QR
          </Link>
          <EcosystemTouchButton
            variant="secondary"
            onClick={() => setCustomizeOpen(true)}
            aria-label="Customize quick actions"
          >
            <SettingsIcon className="h-4 w-4" aria-hidden="true" />
            Customize
          </EcosystemTouchButton>
        </div>
      </div>

      {/* Universal Search Bar */}
      <form onSubmit={runUniversalSearch} role="search" aria-label="Universal ecosystem search" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="ecosystem-universal-search" className="sr-only">
            Search events, services, businesses, people, or quick actions
          </label>
          <div className="relative flex-1">
            <SearchIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="ecosystem-universal-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events, services, businesses, people, or actions..."
              className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0B8A83] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A83]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <EcosystemTouchButton type="submit" loading={searching} className="sm:w-auto">
            Search
          </EcosystemTouchButton>
        </div>

        {searching ? <EcosystemSkeleton className="h-16 w-full" label="Searching ecosystem" /> : null}
        {searchError ? (
          <EcosystemErrorState message={searchError} onRetry={() => void runUniversalSearch({ preventDefault() {} } as React.FormEvent)} />
        ) : null}
        {searchHits !== null && !searching ? (
          searchHits.length === 0 ? (
            <EcosystemEmptyState
              title="No matching authorized results"
              description="Try searching an event title, vendor name, CeleYou profile handle, or service name."
            />
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
              {searchHits.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <Link
                    href={hit.href}
                    className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-3 hover:bg-white dark:hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B8A83]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </p>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                        {hit.subtitle}
                      </p>
                    </div>
                    <EcosystemStatusBadge tone="info" className="shrink-0 uppercase">
                      {hit.kind}
                    </EcosystemStatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </form>

      {/* Configurable Quick Actions Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {visibleActions.map((action) => (
          <Link
            key={action.id}
            href={action.href}
            className="flex min-h-[68px] flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-[#0B8A83]/50 hover:bg-teal-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-700"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {(() => {
                const iconId = {
                  "scan-qr": "scan-qr",
                  "celeyou-card": "contact-card",
                  "celeme-messages": "celeme-bubble",
                  "create-event": "events-calendar",
                  invitations: "invitation-envelope",
                  tickets: "ticketing-ticket",
                  marketplace: "marketplace-bag",
                  studio: "studio-pen",
                  memory: "memory-vault",
                  "rsvp-guests": "rsvp-reply",
                  workspace: "workspace-board",
                }[action.id] as CeleventicIconId | undefined;
                return iconId ? <CeleventicIcon id={iconId} size={20} tone="duotone" /> : null;
              })()}
              {action.label}
            </span>
            <span className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
              {action.description}
            </span>
          </Link>
        ))}
      </div>

      {/* Live Modular Service Cards (Strictly Real Data — Zero Fabricated Figures) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {/* Upcoming Events / Invitations / Tickets */}
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <EventsIcon className="h-4 w-4 text-[#0B8A83]" aria-hidden="true" />
              Events & Passes
            </span>
            <Link href="/dashboard/events" className="text-xs font-semibold text-[#0B8A83] hover:underline">
              Open
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <InviteIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {summary.invitationCount} invitations
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <TicketingIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {summary.ticketOrderCount} ticket orders
            </span>
          </div>
          {summary.upcomingEvents.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {summary.upcomingEvents.slice(0, 3).map((ev) => (
                <li key={ev.id}>
                  <Link
                    href={`/dashboard/events/${ev.id}`}
                    className="flex min-h-[36px] items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span className="truncate">{ev.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              No upcoming events yet. Create one in EventOS anytime.
            </p>
          )}
        </div>

        {/* CeleYou Identity & CeleMe Messages */}
        <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <CeleYouIcon className="h-4 w-4 text-[#0B8A83]" aria-hidden="true" />
              CeleYou & CeleMe
            </span>
            <EcosystemStatusBadge tone="success">Active</EcosystemStatusBadge>
          </div>
          {summary.primaryCard ? (
            <div className="mt-3 space-y-2">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {summary.primaryCard.displayName}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={summary.primaryCard.publicUrl}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  View Public Card
                </Link>
                <Link
                  href="/dashboard/messages"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-200"
                >
                  <MessagesIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  CeleMe
                  {summary.unreadMessageCount !== null ? ` (${summary.unreadMessageCount})` : ""}
                </Link>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              Set up your CeleYou digital identity card to share via Smart QR, NFC, or CelePalm (premium add-on).
            </p>
          )}
        </div>

        {/* Registered Accessories (Capability-Aware) & Gated Modules */}
        <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ShieldIcon className="h-4 w-4 text-[#0B8A83]" aria-hidden="true" />
              Accessories & Gated Services
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Registered physical cards:{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {summary.registeredAccessories.length}
            </strong>{" "}
            (capability-aware — passive NFC cards never simulate GPS or battery).
          </p>
          <div className="flex flex-wrap gap-2">
            <EcosystemStatusBadge tone="gated">
              <WalletIcon className="h-3 w-3" aria-hidden="true" />
              CelePay wallet: {featureFlags.sandboxWallet ? "Sandbox" : "Restricted"}
            </EcosystemStatusBadge>
            <EcosystemStatusBadge tone="gated">
              <PocketIcon className="h-3 w-3" aria-hidden="true" />
              {CELEPOCKET_PRODUCT_NAME}:{" "}
              {celepocketCopy(
                featureFlags.celeaiPreview ? "availabilityEarlyAccess" : "availabilityGated",
                locale
              )}
            </EcosystemStatusBadge>
          </div>
        </div>
      </div>

      {/* Customize Quick Actions Sheet */}
      <EcosystemBottomSheet
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Quick Actions"
        description="Choose which Celeventic services appear on your Intelligent Home."
      >
        <div className="space-y-2">
          {INTELLIGENT_HOME_QUICK_ACTIONS.map((item) => {
            const checked = pinnedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.label}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{item.description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePinnedAction(item.id)}
                  className="h-5 w-5 rounded border-slate-300 text-[#0B8A83] focus:ring-[#0B8A83]"
                />
              </label>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end">
          <EcosystemTouchButton onClick={() => setCustomizeOpen(false)}>Done</EcosystemTouchButton>
        </div>
      </EcosystemBottomSheet>
    </section>
  );
}
