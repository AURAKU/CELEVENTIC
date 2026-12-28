"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "@/components/celemarket/celemarket-chrome";

type Campaign = {
  id: string;
  title: string;
  thresholdQty: number;
  committedQty: number;
  deadlineAt: string;
  status: string;
  chargeAllowed: boolean;
  unitPriceMinor: number;
  currency: string;
  verifiedPrice: boolean;
};

function defaultDeadlineLocal() {
  const next = new Date(Date.now() + 86_400_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}

export default function CeleMarketGroupBuyPage() {
  const { locale } = useLocale();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [title, setTitle] = useState("");
  const [thresholdQty, setThresholdQty] = useState(10);
  const [unitPrice, setUnitPrice] = useState("20.00");
  const [deadlineAt, setDeadlineAt] = useState(defaultDeadlineLocal);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/celemarket/group-buy");
    const json = await res.json();
    setCampaigns(json.data ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createCampaign() {
    const unitPriceMinor = Math.round(Number(unitPrice) * 100);
    const res = await fetch("/api/celemarket/group-buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        title,
        thresholdQty,
        unitPriceMinor,
        deadlineAt: new Date(deadlineAt).toISOString(),
      }),
    });
    const json = await res.json();
    setMessage(json.success ? celemarketCopy("groupBuyCreated", locale) : json.error);
    if (json.success) {
      setTitle("");
      await load();
    }
  }

  async function pledge(campaignId: string) {
    const res = await fetch("/api/celemarket/group-buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, quantity: 1 }),
    });
    const json = await res.json();
    if (!res.ok) setMessage(json.error ?? "Pledge failed");
    await load();
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] dark:bg-slate-950">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5 pb-24">
        <h1 className="text-2xl font-bold">{celemarketCopy("groupBuy", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("groupBuyHold", locale)}</p>
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">{celemarketCopy("groupBuyCreate", locale)}</h2>
          <label className="block space-y-1 text-sm">
            <span>{celemarketCopy("groupBuyTitle", locale)}</span>
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{celemarketCopy("groupBuyThreshold", locale)}</span>
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
              type="number"
              min={2}
              value={thresholdQty}
              onChange={(event) => setThresholdQty(Number(event.target.value))}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{celemarketCopy("groupBuyPrice", locale)}</span>
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
              inputMode="decimal"
              value={unitPrice}
              onChange={(event) => setUnitPrice(event.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{celemarketCopy("groupBuyDeadline", locale)}</span>
            <input
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
              type="datetime-local"
              value={deadlineAt}
              onChange={(event) => setDeadlineAt(event.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => void createCampaign()}
            className="min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
          >
            {celemarketCopy("groupBuyCreate", locale)}
          </button>
          {message ? <p className="text-sm">{message}</p> : null}
        </section>
        {campaigns.length === 0 ? (
          <p className="text-sm text-slate-500">{celemarketCopy("groupBuyEmpty", locale)}</p>
        ) : null}
        {campaigns.map((campaign) => (
          <section key={campaign.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">{campaign.title}</h2>
            <p className="text-sm">
              {campaign.committedQty}/{campaign.thresholdQty} · {campaign.status}
            </p>
            <p className="text-sm">
              {(campaign.unitPriceMinor / 100).toFixed(2)} {campaign.currency}
            </p>
            <p className="text-xs text-slate-500">{campaign.deadlineAt}</p>
            <button
              type="button"
              disabled={campaign.status !== "OPEN" && campaign.status !== "THRESHOLD_MET"}
              onClick={() => void pledge(campaign.id)}
              className="mt-3 min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {celemarketCopy("groupBuyPledge", locale)}
            </button>
            {campaign.chargeAllowed ? (
              <p className="mt-2 text-xs">{celemarketCopy("unpaid", locale)}</p>
            ) : (
              <p className="mt-2 text-xs">{celemarketCopy("groupBuyHold", locale)}</p>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
