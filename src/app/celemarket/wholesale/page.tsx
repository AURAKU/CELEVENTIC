"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "@/components/celemarket/celemarket-chrome";

export default function CeleMarketWholesalePage() {
  const { locale } = useLocale();
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    const res = await fetch("/api/celemarket/wholesale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, quantity }),
    });
    const json = await res.json();
    setMessage(json.success ? json.note : json.error);
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] dark:bg-slate-950">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5">
        <h1 className="text-2xl font-bold">{celemarketCopy("wholesale", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("honesty", locale)}</p>
        <input
          className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={celemarketCopy("search", locale)}
        />
        <input
          className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
          type="number"
          min={1}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
        />
        <button
          type="button"
          onClick={() => void submit()}
          className="min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
        >
          {celemarketCopy("wholesale", locale)}
        </button>
        {message ? <p className="text-sm">{message}</p> : null}
      </main>
    </div>
  );
}
