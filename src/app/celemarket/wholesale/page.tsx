"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "@/components/celemarket/celemarket-chrome";

type Rfq = {
  id: string;
  title: string;
  quantity: number;
  status: string;
};

export default function CeleMarketWholesalePage() {
  const { locale } = useLocale();
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [message, setMessage] = useState<string | null>(null);
  const [rfqs, setRfqs] = useState<Rfq[]>([]);

  async function load() {
    const res = await fetch("/api/celemarket/wholesale");
    if (res.status === 401) {
      setRfqs([]);
      return;
    }
    const json = await res.json();
    setRfqs(Array.isArray(json.data) ? json.data : []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit() {
    const res = await fetch("/api/celemarket/wholesale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, quantity }),
    });
    const json = await res.json();
    setMessage(json.success ? json.note : json.error);
    if (json.success) {
      setTitle("");
      await load();
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f1e8] dark:bg-slate-950">
      <CeleMarketChrome mode="shopping" />
      <main className="mx-auto max-w-lg space-y-4 px-4 py-5 pb-24">
        <h1 className="text-2xl font-bold">{celemarketCopy("wholesale", locale)}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("honesty", locale)}</p>
        <label className="block space-y-1 text-sm">
          <span>{celemarketCopy("rfqTitle", locale)}</span>
          <input
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>{celemarketCopy("rfqQuantity", locale)}</span>
          <input
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 dark:border-slate-700 dark:bg-slate-950"
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          onClick={() => void submit()}
          className="min-h-11 rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
        >
          {celemarketCopy("rfqSubmit", locale)}
        </button>
        {message ? <p className="text-sm">{message}</p> : null}
        <section className="space-y-2">
          <h2 className="font-semibold">{celemarketCopy("rfqOpen", locale)}</h2>
          {rfqs.length === 0 ? (
            <p className="text-sm text-slate-500">{celemarketCopy("rfqEmpty", locale)}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {rfqs.map((rfq) => (
                <li key={rfq.id} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  {rfq.title} · {rfq.quantity} · {rfq.status}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
