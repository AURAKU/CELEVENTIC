"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  CELEMARKET_CELEYOU_STORE_PATH,
  CELEMARKET_DISCOVERY_MODES,
  celemarketCopy,
  localizeCeleMarketAvailability,
  type CeleMarketDiscoveryMode,
} from "@/lib/ecosystem/celemarket-identity";
import type { DiscoveryItem } from "@/lib/celemarket/types";
import { CeleMarketChrome } from "./celemarket-chrome";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

const MODE_COPY: Record<CeleMarketDiscoveryMode, "shop" | "book" | "reserve" | "hire" | "wholesale" | "groupBuy" | "rent"> = {
  SHOP: "shop",
  BOOK: "book",
  RESERVE: "reserve",
  HIRE: "hire",
  WHOLESALE: "wholesale",
  GROUP_BUY: "groupBuy",
  RENT: "rent",
};

export function CeleMarketDiscoveryClient({ initialMode }: { initialMode?: string }) {
  const { locale } = useLocale();
  const { data: session } = useSession();
  const [mode, setMode] = useState<CeleMarketDiscoveryMode | "ALL">(
    CELEMARKET_DISCOVERY_MODES.includes(initialMode as CeleMarketDiscoveryMode)
      ? (initialMode as CeleMarketDiscoveryMode)
      : "ALL"
  );
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (mode !== "ALL") params.set("mode", mode);
    if (q.trim()) params.set("q", q.trim());
    if (city.trim()) params.set("city", city.trim());
    try {
      const res = await fetch(`/api/celemarket/discovery?${params}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "load failed");
      setItems(Array.isArray(json.data.items) ? json.data.items : []);
    } catch {
      setError(celemarketCopy("error", locale));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [mode, q, city, locale]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 220);
    return () => window.clearTimeout(timer);
  }, [load]);

  const compared = useMemo(() => items.filter((item) => compare.includes(item.id)), [items, compare]);

  async function addRetail(item: DiscoveryItem) {
    if (!session?.user) {
      window.location.href = `/auth/login?callbackUrl=${encodeURIComponent("/celemarket")}`;
      return;
    }
    if (item.kind === "hardware") {
      window.location.href = item.href;
      return;
    }
    if (item.kind !== "product" || item.priceMinor == null) {
      window.location.href = item.href;
      return;
    }
    await fetch("/api/celemarket/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "retail",
        merchantKey: item.merchantKey,
        merchantName: item.merchantName,
        title: item.title,
        quantity: 1,
        unitPriceMinor: item.priceMinor,
        currency: item.currency || "GHS",
        productId: item.id.replace(/^product:/, ""),
        href: item.href,
        checkoutOwner: "commerce_unpaid_order",
      }),
    });
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-5 pb-24">
        <AppFamilyNav family="commerce" />
        <section className="cele-card p-5">
          <h1 className="text-2xl font-bold tracking-tight">{celemarketCopy("product", locale)}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {celemarketCopy("honesty", locale)}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {celemarketCopy("vendorsPreserved", locale)}
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
            <input
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              placeholder={celemarketCopy("search", locale)}
              value={q}
              onChange={(event) => setQ(event.target.value)}
            />
            <input
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              placeholder={celemarketCopy("city", locale)}
              value={city}
              onChange={(event) => setCity(event.target.value)}
            />
            <button
              type="button"
              className="min-h-11 rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white"
              onClick={() => void load()}
            >
              {celemarketCopy("search", locale)}
            </button>
          </div>
        </section>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setMode("ALL")}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${mode === "ALL" ? "bg-[#0B8A83] text-white" : "bg-white dark:bg-slate-900"}`}
          >
            {celemarketCopy("all", locale)}
          </button>
          {CELEMARKET_DISCOVERY_MODES.map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => setMode(entry)}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${mode === entry ? "bg-[#0B8A83] text-white" : "bg-white dark:bg-slate-900"}`}
            >
              {celemarketCopy(MODE_COPY[entry], locale)}
            </button>
          ))}
        </div>

        <Link
          href={CELEMARKET_CELEYOU_STORE_PATH}
          className="block rounded-3xl border border-teal-200 bg-teal-50 p-4 dark:border-teal-900 dark:bg-teal-950/40"
        >
          <p className="text-sm font-semibold text-teal-900 dark:text-teal-200">
            {celemarketCopy("officialStore", locale)}
          </p>
          <p className="mt-1 text-sm text-teal-800 dark:text-teal-300">
            {celemarketCopy("officialStoreBody", locale)}
          </p>
        </Link>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/marketplace" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
            {celemarketCopy("eventVendors", locale)}
          </Link>
          <Link href="/shop" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
            {celemarketCopy("retailCatalogue", locale)}
          </Link>
          <Link href="/shop/saved" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
            {celemarketCopy("saved", locale)}
          </Link>
          <Link href="/dashboard/quotes" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
            {celemarketCopy("quotesBookings", locale)}
          </Link>
        </div>

        {loading ? <p className="text-sm text-slate-500">{celemarketCopy("loading", locale)}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {!loading && !error && items.length === 0 ? (
          <p className="text-sm text-slate-500">{celemarketCopy("empty", locale)}</p>
        ) : null}

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
              {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- merchant media is an upload path, not a static import
                <img src={item.imageUrl} alt="" className="h-40 w-full object-cover" />
              ) : (
                <div className="h-28 bg-gradient-to-br from-teal-50 to-[#faf8f4] dark:from-teal-950 dark:to-slate-900" aria-hidden />
              )}
              <div className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0B8A83]">
                {celemarketCopy(MODE_COPY[item.mode], locale)}
              </p>
              <Link href={item.href} className="mt-1 block text-base font-semibold">
                {item.title}
              </Link>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.subtitle}</p>
              {item.priceMinor != null ? (
                <p className="mt-2 text-sm font-bold">
                  {(item.priceMinor / 100).toFixed(2)} {item.currency}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-slate-500">
                {localizeCeleMarketAvailability(item.availability, locale)}
                {item.verified ? ` · ${celemarketCopy("verifiedNotQuality", locale)}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white dark:bg-white dark:text-slate-900"
                  onClick={() => void addRetail(item)}
                >
                  {item.kind === "product" ? celemarketCopy("cart", locale) : celemarketCopy("open", locale)}
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700"
                  onClick={() =>
                    setCompare((prev) =>
                      prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id].slice(-3)
                    )
                  }
                >
                  {celemarketCopy("compare", locale)}
                </button>
              </div>
              </div>
            </li>
          ))}
        </ul>

        {compared.length > 1 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">{celemarketCopy("comparison", locale)}</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {compared.map((item) => (
                <li key={item.id}>
                  {item.title} · {item.merchantName} · {localizeCeleMarketAvailability(item.availability, locale)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-xs leading-relaxed text-slate-500">
          {celemarketCopy("liveVideoOff", locale)} {celemarketCopy("crossBorderOff", locale)}
        </p>
      </main>
    </div>
  );
}
