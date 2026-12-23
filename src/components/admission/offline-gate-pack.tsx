"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CloudDownload, CloudUpload, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";
import { clearPackage } from "@/lib/admission/offline-store";
import {
  isPackStale,
  listQueue,
  loadPackage,
  notifyPackChanged,
  packAgeMinutes,
  packCounts,
  downloadGatePack,
  syncGateQueue,
  OFFLINE_PACK_EVENT,
} from "@/lib/admission/offline-gate";
import type { OfflinePackage } from "@/services/admission/offline-admission.service";

const KNOWN_PACK_ERRORS: Record<string, string> = {
  "Could not download the gate pack.": "qr_admission.pack_download_fail",
  "Sync failed": "qr_admission.pack_sync_fail",
  "Could not issue entry passes.": "qr_admission.pack_issue_fail",
  "Could not reach the server.": "qr_admission.pack_server_fail",
};

/**
 * The single offline gate pack control: download once, admit all night without
 * signal, sync when the network returns. Counts come from the same package the
 * scanner reads, so the card can never claim "0 guests" while the gate works.
 */
export function OfflineGatePack({
  eventId,
  isOnline,
  onResetAll,
  resetting = false,
}: {
  eventId: string;
  isOnline: boolean;
  onResetAll?: () => void;
  resetting?: boolean;
}) {
  const { t } = useLocale();
  const [pkg, setPkg] = useState<OfflinePackage | null>(null);
  const [queued, setQueued] = useState(0);
  const [busy, setBusy] = useState<"download" | "sync" | "clear" | "issue" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const localizeKnown = useCallback(
    (value: string) => {
      const key = KNOWN_PACK_ERRORS[value];
      return key ? t(key) : value;
    },
    [t]
  );

  const refresh = useCallback(async () => {
    try {
      const [stored, queue] = await Promise.all([loadPackage(eventId), listQueue(eventId)]);
      setPkg(stored);
      setQueued(queue.length);
    } catch {
      /* storage unavailable. The online gate still works */
    }
  }, [eventId]);

  useEffect(() => {
    void refresh();
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ eventId?: string }>).detail;
      if (!detail?.eventId || detail.eventId === eventId) void refresh();
    };
    window.addEventListener(OFFLINE_PACK_EVENT, onChanged);
    return () => window.removeEventListener(OFFLINE_PACK_EVENT, onChanged);
  }, [eventId, refresh]);

  const download = useCallback(async () => {
    setBusy("download");
    setError("");
    setMessage("");
    try {
      const next = await downloadGatePack(eventId);
      const counts = packCounts(next);
      setMessage(
        t("qr_admission.pack_ready", {
          passes: counts.passes,
          people: counts.guests,
          vendors: counts.vendorCards,
          codes: counts.codes,
        }) + (next.truncated ? t("qr_admission.pack_ready_incomplete") : "")
      );
      await refresh();
    } catch (err) {
      setError(
        localizeKnown(err instanceof Error ? err.message : t("qr_admission.pack_download_fail"))
      );
    } finally {
      setBusy(null);
    }
  }, [eventId, localizeKnown, refresh, t]);

  const sync = useCallback(async () => {
    setBusy("sync");
    setError("");
    setMessage("");
    try {
      const result = await syncGateQueue(eventId);
      setMessage(
        result.applied + result.duplicates + result.conflicts === 0
          ? t("qr_admission.pack_sync_none")
          : t("qr_admission.pack_synced", {
              applied: result.applied,
              duplicates: result.duplicates,
              conflicts: result.conflicts,
            }) +
              (result.pending
                ? t("qr_admission.pack_synced_pending", { pending: result.pending })
                : "")
      );
      await refresh();
    } catch (err) {
      setError(localizeKnown(err instanceof Error ? err.message : t("qr_admission.pack_sync_fail")));
    } finally {
      setBusy(null);
    }
  }, [eventId, localizeKnown, refresh, t]);

  // A gate that only downloads when asked is a gate that has nothing the night
  // the signal drops. Fetch once, quietly, the first time an event is picked.
  const prefetched = useRef<string | null>(null);
  useEffect(() => {
    if (!isOnline || busy !== null || prefetched.current === eventId) return;
    let cancelled = false;
    void (async () => {
      const existing = await loadPackage(eventId).catch(() => null);
      if (cancelled || existing) return;
      prefetched.current = eventId;
      try {
        await downloadGatePack(eventId);
        await refresh();
      } catch {
        /* the operator can retry the pack download; online admission is unaffected */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [busy, eventId, isOnline, refresh]);

  // Gate staff should never have to remember to sync: the moment signal
  // returns, everything captured offline goes up on its own.
  const wasOffline = useRef(!isOnline);
  useEffect(() => {
    if (isOnline && wasOffline.current && queued > 0 && busy === null) {
      void sync();
    }
    wasOffline.current = !isOnline;
  }, [busy, isOnline, queued, sync]);

  /**
   * The usual reason a pack looks empty: invitations exist but no entry pass was
   * ever minted, so there is nothing for a gate to match offline.
   */
  const issuePasses = useCallback(async () => {
    setBusy("issue");
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admission/passes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "issue_event", eventId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        setError(localizeKnown(json?.error ?? t("qr_admission.pack_issue_fail")));
        return;
      }
      const next = await downloadGatePack(eventId);
      const counts = packCounts(next);
      setMessage(t("qr_admission.pack_issued", { n: counts.passes }));
      await refresh();
    } catch {
      setError(t("qr_admission.pack_server_fail"));
    } finally {
      setBusy(null);
    }
  }, [eventId, localizeKnown, refresh, t]);

  const clear = useCallback(async () => {
    if (queued > 0) {
      setError(t("qr_admission.pack_clear_blocked"));
      return;
    }
    setBusy("clear");
    setError("");
    try {
      await clearPackage(eventId);
      notifyPackChanged(eventId);
      setMessage(t("qr_admission.pack_cleared"));
      await refresh();
    } finally {
      setBusy(null);
    }
  }, [eventId, queued, refresh, t]);

  const counts = packCounts(pkg);
  const age = packAgeMinutes(pkg);
  const stale = isPackStale(pkg);
  const missingPasses = pkg?.coverage?.invitationsWithoutPass ?? 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <CloudDownload className="h-4 w-4 shrink-0 text-brand-600" />
            {t("qr_admission.pack_title")}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{t("qr_admission.pack_lede")}</p>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {pkg ? (
              <>
                <Badge variant="outline" className="text-[11px]">
                  {t("qr_admission.pack_passes", { passes: counts.passes, people: counts.guests })}
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  {t("qr_admission.pack_vendors", { n: counts.vendorCards })}
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  {t("qr_admission.pack_codes", { n: counts.codes })}
                </Badge>
                <Badge variant={stale ? "warning" : "outline"} className="text-[11px]">
                  {stale
                    ? t("qr_admission.pack_stale", { age: age ?? 0 })
                    : t("qr_admission.pack_cached", { age: age ?? 0 })}
                </Badge>
                {pkg.truncated && (
                  <Badge variant="warning" className="text-[11px]">
                    {t("qr_admission.pack_incomplete")}
                  </Badge>
                )}
              </>
            ) : (
              <Badge variant="warning" className="text-[11px]">
                {t("qr_admission.pack_none")}
              </Badge>
            )}
            {queued > 0 && (
              <Badge variant="warning" className="text-[11px]">
                {t("qr_admission.pack_queued", { n: queued })}
              </Badge>
            )}
          </div>

          {pkg?.truncated && (
            <p className="mt-2 text-xs text-amber-800">{t("qr_admission.pack_cap")}</p>
          )}

          {missingPasses > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>
                {t(
                  missingPasses === 1
                    ? "qr_admission.pack_missing_one"
                    : "qr_admission.pack_missing_many",
                  { n: missingPasses }
                )}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 border-amber-300 bg-white px-2 text-xs"
                disabled={!isOnline || busy !== null}
                onClick={() => void issuePasses()}
              >
                {busy === "issue" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {t("qr_admission.pack_issue")}
              </Button>
            </div>
          )}

          {message && <p className="mt-1.5 text-xs text-brand-700">{message}</p>}
          {error && <p className="mt-1.5 text-xs text-rose-700">{error}</p>}
          {!isOnline && !pkg && (
            <p className="mt-1.5 text-xs text-rose-700">{t("qr_admission.pack_offline_empty")}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!isOnline || busy !== null}
            onClick={() => void download()}
          >
            {busy === "download" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudDownload className="h-3.5 w-3.5" />
            )}
            {pkg ? t("qr_admission.pack_refresh") : t("qr_admission.pack_download")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!isOnline || busy !== null || queued === 0}
            onClick={() => void sync()}
          >
            {busy === "sync" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" />
            )}
            {t("qr_admission.pack_sync")} {queued > 0 ? `(${queued})` : ""}
          </Button>
          {pkg && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5"
              disabled={busy !== null}
              onClick={() => void clear()}
              title={queued > 0 ? t("qr_admission.pack_clear_title") : undefined}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("qr_admission.pack_clear")}
            </Button>
          )}
          {onResetAll && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 border-amber-200 text-amber-800 hover:bg-amber-50"
              disabled={resetting}
              onClick={onResetAll}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("qr_admission.pack_reset_all")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
