"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { CeleFindRecoveryCardView } from "@/services/celefind/recovery.service";

type Labels = {
  notMissing: string;
  markedMissing: string;
  markedRecovered: string;
  markMissing: string;
  markRecovered: string;
  unnamedCard: string;
  saveFailed: string;
  noLocation: string;
};

function statusCopy(card: CeleFindRecoveryCardView, labels: Labels): string {
  if (card.mark?.status === "MISSING") return labels.markedMissing;
  if (card.mark?.status === "RECOVERED") return labels.markedRecovered;
  return labels.notMissing;
}

/** Owner controls for a stored missing or recovered mark. Buttons stay at least 44px. */
export function CeleFindRecoveryPanel({ cards, labels }: { cards: CeleFindRecoveryCardView[]; labels: Labels }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(cardId: string, action: "MISSING" | "RECOVERED") {
    setPendingId(cardId);
    setError(null);
    const response = await fetch("/api/v2/celefind/recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cardId, action }),
    });
    setPendingId(null);
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    router.refresh();
  }

  return (
    <ul className="space-y-3">
      {cards.map((card) => {
        const missing = card.mark?.status === "MISSING";
        const name = card.displayName.trim() || labels.unnamedCard;
        return (
          <li
            key={card.cardId}
            className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
          >
            <p className="font-semibold text-slate-900 dark:text-white">{name}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{statusCopy(card, labels)}</p>
            {card.mark ? (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {labels.noLocation} {card.mark.updatedAt}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                className="min-h-11 min-w-11"
                disabled={pendingId === card.cardId || missing}
                onClick={() => submit(card.cardId, "MISSING")}
              >
                {labels.markMissing}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 min-w-11"
                disabled={pendingId === card.cardId || !missing}
                onClick={() => submit(card.cardId, "RECOVERED")}
              >
                {labels.markRecovered}
              </Button>
            </div>
          </li>
        );
      })}
      {error ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </ul>
  );
}
