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
};

export default function CeleMarketGroupBuyPage() {
  const { locale } = useLocale();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    fetch("/api/celemarket/group-buy")
      .then((res) => res.json())
      .then((json) => setCampaigns(json.data ?? []));
  }, []);

  async function pledge(campaignId: string) {
    await fetch("/api/celemarket/group-buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, quantity: 1 }),
    });
    const res = await fetch("/api/celemarket/group-buy");
    const json = await res.json();
    setCampaigns(json.data ?? []);
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] dark:bg-slate-950">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        <h1 className="text-2xl font-bold">{celemarketCopy("groupBuy", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("groupBuyHold", locale)}</p>
        {campaigns.length === 0 ? <p className="text-sm text-slate-500">{celemarketCopy("empty", locale)}</p> : null}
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
              {celemarketCopy("groupBuy", locale)}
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
