"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PaginationBar } from "@/components/ui/pagination";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeVendorAccessLabel,
  localizeVendorChannel,
} from "@/lib/guest-search/guest-ops-i18n";

export interface VendorEntryLogRow {
  id: string;
  createdAt: string;
  outcome: "ADMITTED" | "DENIED";
  denialReason: string | null;
  quantity: number;
  mode: string;
  entryCycle: number;
  channel: string | null;
  gate: string | null;
  deviceInfo: string | null;
  offline: boolean;
  scannedById: string | null;
  scannedByName: string | null;
}

export interface VendorEntryLogSummary {
  entries: number;
  peopleAdmitted: number;
  deniedAttempts: number;
  currentCycle: number;
  inCurrentCycle: number;
  teamCapacity: number;
  multiEntry: boolean;
  accessLabel: string;
  firstEntryAt: string | null;
  lastEntryAt: string | null;
}

const PAGE_LIMIT = 20;

function formatStamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Every scan of a vendor access card. Admitted or refused. Newest first. */
export function VendorEntryLog({
  passId,
  reloadToken = 0,
  className,
}: {
  passId: string;
  /** Bump to refetch after an admission is recorded elsewhere on the page. */
  reloadToken?: number;
  className?: string;
}) {
  const { t } = useLocale();
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<VendorEntryLogRow[]>([]);
  const [summary, setSummary] = useState<VendorEntryLogSummary | null>(null);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPage(1);
  }, [passId, reloadToken]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      const res = await fetch(
        `/api/vendor-passes/${encodeURIComponent(passId)}/history?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? t("dashboard.vp_log_failed_load"));
        return;
      }
      const history = json.data?.history;
      setRows(history?.items ?? []);
      setSummary(json.data?.summary ?? null);
      setPages(history?.pages ?? 1);
      setTotal(history?.total ?? 0);
    } catch {
      setError(t("dashboard.crm_server"));
    } finally {
      setLoading(false);
    }
  }, [passId, page, t]);

  useEffect(() => {
    void load();
  }, [load, reloadToken]);

  return (
    <div className={cn("rounded-xl border border-slate-200 bg-slate-50/70 p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">{t("dashboard.vp_entry_log")}</h4>
        <Button type="button" size="sm" variant="ghost" onClick={() => void load()} disabled={loading}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t("dashboard.vp_log_refresh")}
        </Button>
      </div>

      {summary && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge variant="outline">{t("dashboard.vp_log_entries", { n: summary.entries })}</Badge>
          <Badge variant="outline">{t("dashboard.vp_log_people", { n: summary.peopleAdmitted })}</Badge>
          <Badge variant="outline">
            {t("dashboard.vp_log_cycle", { cycle: summary.currentCycle, inside: summary.inCurrentCycle, capacity: summary.teamCapacity })}
          </Badge>
          <Badge variant="outline">{localizeVendorAccessLabel(summary.accessLabel, t)}</Badge>
          {summary.deniedAttempts > 0 && (
            <Badge variant="outline" className="border-rose-200 text-rose-700">
              {t("dashboard.vp_log_refused", { n: summary.deniedAttempts })}
            </Badge>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}

      {!error && !rows.length && !loading ? (
        <p className="mt-3 text-sm text-slate-600">
          {t("dashboard.vp_log_empty")}
        </p>
      ) : null}

      {rows.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_when")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.imp_status")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_people_th")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_cycle_th")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_gate")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_by")}</th>
                <th className="py-1.5 pr-3 font-semibold">{t("dashboard.vp_log_channel")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="py-2 pr-3 tabular-nums text-slate-700">
                    {formatStamp(row.createdAt)}
                  </td>
                  <td className="py-2 pr-3">
                    {row.outcome === "ADMITTED" ? (
                      <span className="font-semibold text-emerald-700">{t("invite.seat_admitted")}</span>
                    ) : (
                      <span className="font-semibold text-rose-700">
                        {t("dashboard.vp_refused")}
                        {row.denialReason ? (
                          <span className="block text-xs font-normal text-rose-600">
                            {row.denialReason}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 tabular-nums text-slate-700">{row.quantity}</td>
                  <td className="py-2 pr-3 tabular-nums text-slate-700">{row.entryCycle}</td>
                  <td className="py-2 pr-3 text-slate-700">{row.gate ?? t("dashboard.crm_none")}</td>
                  <td className="py-2 pr-3 text-slate-700">{row.scannedByName ?? t("dashboard.crm_none")}</td>
                  <td className="py-2 pr-3 text-slate-600">
                    {localizeVendorChannel(row.channel, t)}
                    {row.offline ? t("dashboard.vp_offline") : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            page={page}
            pages={pages}
            total={total}
            limit={PAGE_LIMIT}
            onPageChange={setPage}
            className="mt-2"
          />
        </div>
      )}
    </div>
  );
}
