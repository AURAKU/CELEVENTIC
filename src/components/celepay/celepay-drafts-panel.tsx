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
    <ul className="space-y-3">
      {drafts.map((draft) => (
        <li key={draft.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
          <p className="font-semibold text-slate-900 dark:text-white">{draft.statusLabel}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{draft.namespace}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{draft.amountLabel}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{draft.recipientLabel}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{draft.expiresLabel}</p>
          <div className="mt-3">
            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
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
