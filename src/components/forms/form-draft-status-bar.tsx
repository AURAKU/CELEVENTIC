"use client";

import { Button } from "@/components/ui/button";
import type { FormDraftStatus } from "@/hooks/use-form-draft";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

interface FormDraftStatusBarProps {
  status: FormDraftStatus;
  hasDraft: boolean;
  wasRestored?: boolean;
  lastSavedAt?: Date | null;
  onClear: () => void;
  /** Optional: also reset in-memory form when clearing draft */
  className?: string;
  label?: string;
}

function formatSavedAt(at: Date | null | undefined): string | null {
  if (!at || Number.isNaN(at.getTime())) return null;
  try {
    return at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return null;
  }
}

/**
 * Subtle draft indicator, matches brand slate/teal, no purple chrome.
 * Silent when idle with no draft; shows restore / saved / clear.
 */
export function FormDraftStatusBar({
  status,
  hasDraft,
  wasRestored = false,
  lastSavedAt,
  onClear,
  className,
  label,
}: FormDraftStatusBarProps) {
  const { t } = useLocale();
  const resolvedLabel = label ?? t("dashboard.draft_label");

  if (!hasDraft && status !== "restored" && status !== "saved" && status !== "dirty") {
    return null;
  }

  const time = formatSavedAt(lastSavedAt ?? null);
  let message = t("dashboard.draft_saved", { label: resolvedLabel });
  if (status === "dirty") message = t("dashboard.draft_saving");
  else if (wasRestored && (status === "restored" || status === "saved")) {
    message = t("dashboard.draft_restored", { label: resolvedLabel });
  } else if (status === "saved" && time) {
    message = t("dashboard.draft_saved_at", { label: resolvedLabel, time });
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-600",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <span>{message}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs text-slate-500 hover:text-red-600"
        onClick={onClear}
      >
        {t("dashboard.draft_clear")}
      </Button>
    </div>
  );
}
