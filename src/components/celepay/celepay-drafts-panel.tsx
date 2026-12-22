"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type CelePayDraftRow = {
  id: string;
  namespace: string;
  statusLabel: string;
  amountLabel: string;
  recipientLabel: string;
  expiresLabel: string;
};

type Labels = {
  cancel: string;
  failed: string;
};

/** Caller controls for their own drafts. Cancelling does not move money. Actions stay at least 44px. */
export function CelePayDraftsPanel({ drafts, labels }: { drafts: CelePayDraftRow[]; labels: Labels }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cancel(intentId: string) {
    setPendingId(intentId);
    setError(null);
    const response = await fetch(`/api/v2/celepay/intents/${encodeURIComponent(intentId)}/cancel`, {
      method: "POST",
    });
    setPendingId(null);
    if (!response.ok) {
      setError(labels.failed);
      return;
    }
    router.refresh();
  }

  return (
    <ul className="space-y-2.5">
      {drafts.map((draft) => (
        <li
          key={draft.id}
          className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3 dark:border-slate-700 dark:bg-slate-900/60"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {draft.amountLabel}
                <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {draft.statusLabel}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{draft.recipientLabel}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{draft.expiresLabel}</p>
            </div>
            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-[#0B8A83]/50 hover:text-[#0B6E68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/35 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
              disabled={pendingId === draft.id}
              onClick={() => cancel(draft.id)}
            >
              {labels.cancel}
            </button>
          </div>
        </li>
      ))}
      {error ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </ul>
  );
}
