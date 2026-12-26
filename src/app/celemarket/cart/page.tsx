"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "@/components/celemarket/celemarket-chrome";

type Allocation = {
  merchantKey: string;
  merchantName: string;
  checkoutOwner: string;
  subtotalMinor: number;
  lines: Array<{ id: string; title: string; quantity: number; href: string }>;
};

export default function CeleMarketCartPage() {
  const { locale } = useLocale();
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [handoffs, setHandoffs] = useState<Array<{ href: string; error: string }>>([]);

  useEffect(() => {
    fetch("/api/celemarket/cart")
      .then((res) => res.json())
      .then((json) => {
        if (json.error === "Unauthorized") {
          window.location.href = `/auth/login?callbackUrl=${encodeURIComponent("/celemarket/cart")}`;
          return;
        }
        if (!json.success) throw new Error(json.error);
        setAllocations(json.data.allocations ?? []);
      })
      .catch(() => setError(celemarketCopy("error", locale)));
  }, [locale]);

  async function checkout() {
    const res = await fetch("/api/celemarket/cart", { method: "PUT" });
    const json = await res.json();
    setNote(celemarketCopy("unpaid", locale));
    if (!json.success) setError(json.error || celemarketCopy("error", locale));
    const results = Array.isArray(json.results) ? json.results : [];
    const pending = results
      .filter((row: { ok?: boolean; href?: string; error?: string }) => row.ok === false && row.href && row.error)
      .map((row: { href: string; error: string }) => ({ href: row.href, error: row.error }));
    setHandoffs(pending);
    const hardware = results.find(
      (row: { checkoutOwner?: string; href?: string; ok?: boolean }) => row.checkoutOwner === "celeyou_hardware" && row.ok
    );
    if (hardware?.href && pending.length === 0) window.location.href = hardware.href;
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] dark:bg-slate-950">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        <h1 className="text-2xl font-bold">{celemarketCopy("cart", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("unpaid", locale)}</p>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {allocations.length === 0 ? <p className="text-sm text-slate-500">{celemarketCopy("empty", locale)}</p> : null}
        {allocations.map((group) => (
          <section key={group.merchantKey} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">{group.merchantName}</h2>
            <p className="text-xs text-slate-500">{group.checkoutOwner}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {group.lines.map((line) => (
                <li key={line.id}>
                  <Link href={line.href}>
                    {line.title} × {line.quantity}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm font-bold">{(group.subtotalMinor / 100).toFixed(2)} GHS</p>
          </section>
        ))}
        <button
          type="button"
          onClick={() => void checkout()}
          className="min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
        >
          {celemarketCopy("cart", locale)}
        </button>
        {note ? <p className="text-sm text-slate-600">{note}</p> : null}
        {handoffs.map((row) => (
          <p key={`${row.href}-${row.error}`} className="text-sm text-amber-800">
            {celemarketCopy("hardwarePersonalize", locale)}{" "}
            <Link href={row.href} className="font-semibold text-teal-700">
              {celemarketCopy("officialStore", locale)}
            </Link>
          </p>
        ))}
      </main>
    </div>
  );
}
