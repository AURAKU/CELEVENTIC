"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeImportField } from "@/lib/guest-search/guest-ops-i18n";
import { IMPORT_FIELD_OPTIONS, type ColumnSuggestionView } from "./types";

/**
 * Column mapping.
 *
 * Shown before anything is created, with the detected guess pre-selected and
 * three real values from each column underneath, the organiser confirms
 * against their own data rather than trusting a header they may not have
 * written. Re-mapping re-derives every row from the stored source cells, so
 * fixing a wrong guess never means re-uploading.
 */

interface Props {
  suggestions: ColumnSuggestionView[];
  onApply: (mapping: Record<number, string>) => Promise<void>;
  busy?: boolean;
}

export function ColumnMappingPanel({ suggestions, onApply, busy }: Props) {
  const { t } = useLocale();
  const [mapping, setMapping] = useState<Record<number, string>>(() =>
    Object.fromEntries(suggestions.map((s) => [s.index, s.field]))
  );
  const [error, setError] = useState("");

  const nameColumns = Object.values(mapping).filter((f) => f === "name").length;

  async function apply() {
    if (nameColumns === 0) {
      setError(t("dashboard.imp_map_need_name"));
      return;
    }
    if (nameColumns > 1) {
      setError(t("dashboard.imp_map_one_name"));
      return;
    }
    setError("");
    await onApply(mapping);
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div>
          <h3 className="font-semibold">{t("dashboard.imp_map_title")}</h3>
          <p className="text-sm text-slate-500">{t("dashboard.imp_map_lede")}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {suggestions.map((suggestion) => {
            const columnName = suggestion.header || t("dashboard.imp_column", { n: suggestion.index + 1 });
            return (
              <div
                key={suggestion.index}
                className="rounded-xl border border-slate-200 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{columnName}</p>
                  {suggestion.confidence >= 70 && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
                      {t("dashboard.imp_confident")}
                    </span>
                  )}
                </div>

                {suggestion.sample.length > 0 && (
                  <p className="mt-1 truncate text-xs text-slate-400">
                    {suggestion.sample.join(" · ")}
                  </p>
                )}

                <select
                  className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm"
                  value={mapping[suggestion.index] ?? "ignore"}
                  aria-label={t("dashboard.imp_field_for", { name: columnName })}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [suggestion.index]: e.target.value }))
                  }
                >
                  {IMPORT_FIELD_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {localizeImportField(option.value, option.label, t)}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Button onClick={apply} disabled={busy}>
          {busy ? t("dashboard.imp_applying") : t("dashboard.imp_apply_map")}
        </Button>
      </CardContent>
    </Card>
  );
}
