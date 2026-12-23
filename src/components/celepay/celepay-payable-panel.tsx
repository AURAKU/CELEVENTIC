"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type CelePayPayableRow = {
  id: string;
  namespace: string;
  amountLabel: string;
  ownerLabel: string;
  expiresLabel: string;
};

/** Recipient pays a sandbox request or invoice with PIN. Live money stays off. */
export function CelePayPayablePanel({
  items,
  labels,
}: {
  items: CelePayPayableRow[];
  labels: { pin: string; pay: string; failed: string; sandbox: string };
}) {
  const router = useRouter();
  const [pins, setPins] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pay(intentId: string) {
    setPendingId(intentId);
    setError(null);
    const response = await fetch(`/api/v2/celepay/intents/${encodeURIComponent(intentId)}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pins[intentId] ?? "" }),
    });
    setPendingId(null);
    if (!response.ok) {
      setError(labels.failed);
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-2.5">
      <p className="text-xs text-slate-500">{labels.sandbox}</p>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3 dark:border-slate-700 dark:bg-slate-900/60"
          >
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.amountLabel}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{item.ownerLabel}</p>
            <p className="text-xs text-slate-500">{item.expiresLabel}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                aria-label={labels.pin}
                placeholder={labels.pin}
                className="min-h-[44px] w-28 rounded-lg border border-slate-200 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
                value={pins[item.id] ?? ""}
                onChange={(event) => setPins((current) => ({ ...current, [item.id]: event.target.value }))}
              />
              <button
                type="button"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-50"
                disabled={pendingId === item.id}
                onClick={() => void pay(item.id)}
              >
                {labels.pay}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
