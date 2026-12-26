"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  CELEMARKET_BUSINESS_TYPES,
  celemarketCopy,
  type CeleMarketBusinessType,
} from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "@/components/celemarket/celemarket-chrome";

export default function CeleMarketOnboardingPage() {
  const { locale } = useLocale();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [businessType, setBusinessType] = useState<CeleMarketBusinessType>("retailer");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const res = await fetch("/api/celemarket/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, businessType, merchantKind: "BUSINESS" }),
    });
    const json = await res.json();
    if (!json.success) {
      setError(json.error || celemarketCopy("error", locale));
      return;
    }
    router.push("/dashboard/celemarket");
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <CeleMarketChrome mode="workspace" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5">
        <h1 className="text-2xl font-bold">{celemarketCopy("setupBusiness", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("verifiedNotQuality", locale)}</p>
        <input
          className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <select
          className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
          value={businessType}
          onChange={(event) => setBusinessType(event.target.value as CeleMarketBusinessType)}
        >
          {CELEMARKET_BUSINESS_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void submit()}
          className="min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
        >
          {celemarketCopy("setupBusiness", locale)}
        </button>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </main>
    </div>
  );
}
