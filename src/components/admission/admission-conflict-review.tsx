"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { CONFLICT_REVIEW_LIMIT } from "@/lib/pagination";

interface ConflictCheckin {
  id: string;
  checkedInAt: string;
  admittedQuantity: number;
  conflictReason: string | null;
}

interface ConflictPass {
  id: string;
  code: string;
  displayName: string | null;
  partySize: number;
  admittedCount: number;
  status: string;
  offlineCheckins: ConflictCheckin[];
}

const KNOWN_REVIEW_ERRORS: Record<string, string> = {
  "Could not load scans waiting for review": "qr_admission.review_load_fail",
  "Write a short reason before deciding.": "qr_admission.review_reason_required",
  "Could not save that decision": "qr_admission.review_save_fail",
};

/**
 * Organiser review for passes two disconnected gates disagreed about.
 * Accept admits whoever is still outside. Reject keeps the count already recorded.
 */
export function AdmissionConflictReview({ eventId }: { eventId: string }) {
  const { t } = useLocale();
  const [passes, setPasses] = useState<ConflictPass[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const requestSeq = useRef(0);

  const localizeKnown = useCallback(
    (value: string) => {
      const key = KNOWN_REVIEW_ERRORS[value];
      return key ? t(key) : value;
    },
    [t]
  );

  const load = useCallback(async (nextPage: number) => {
    const seq = ++requestSeq.current;
    const params = new URLSearchParams({
      eventId,
      page: String(nextPage),
    });
    const res = await fetch(`/api/admission/conflicts?${params}`, {
      cache: "no-store",
    });
    if (seq !== requestSeq.current) return;
    if (res.status === 403) {
      setHidden(true);
      return;
    }
    const json = await res.json().catch(() => null);
    if (seq !== requestSeq.current) return;
    if (!res.ok || !json?.success || !json.data || !Array.isArray(json.data.items)) {
      setError(localizeKnown(json?.error ?? t("qr_admission.review_load_fail")));
      setPasses([]);
      setTotal(0);
      setPages(1);
      return;
    }
    setPasses(json.data.items);
    setPages(Number(json.data.pages) || 1);
    setTotal(Number(json.data.total) || 0);
    const returnedPage = Number(json.data.page);
    if (Number.isFinite(returnedPage) && returnedPage !== nextPage) setPage(returnedPage);
    setError("");
  }, [eventId, localizeKnown, t]);

  useEffect(() => {
    setPage(1);
    setPasses(null);
    setHidden(false);
    setError("");
  }, [eventId]);

  useEffect(() => {
    void load(page).catch(() => {
      setError(t("qr_admission.review_load_fail"));
    });
    return () => {
      requestSeq.current += 1;
    };
  }, [load, page, t]);

  async function resolve(passId: string, resolution: "accept" | "reject") {
    const reason = (reasons[passId] ?? "").trim();
    if (reason.length < 3) {
      setError(t("qr_admission.review_reason_required"));
      return;
    }
    setBusyId(passId);
    setError("");
    try {
      const res = await fetch("/api/admission/conflicts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passId, resolution, reason }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error ?? t("qr_admission.review_save_fail"));
      }
      await load(page);
    } catch (err) {
      setError(
        localizeKnown(err instanceof Error ? err.message : t("qr_admission.review_save_fail"))
      );
    } finally {
      setBusyId("");
    }
  }

  if (hidden || passes === null) return null;

  return (
    <Card className="border-amber-200">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{t("qr_admission.review_title")}</CardTitle>
        <p className="text-xs text-slate-500">{t("qr_admission.review_lede")}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {passes.length === 0 && !error ? (
          <p className="text-sm text-slate-500">
            {total > 0 ? t("qr_admission.review_empty_page") : t("qr_admission.review_empty")}
          </p>
        ) : null}
        {passes.map((pass) => {
          const reason = pass.offlineCheckins.find((row) => row.conflictReason)?.conflictReason;
          const outside = Math.max(0, pass.partySize - pass.admittedCount);
          return (
            <div key={pass.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
              <p className="text-sm font-medium text-slate-900">
                {t("qr_admission.review_inside", {
                  name: pass.displayName || t("qr_admission.review_guest_pass"),
                  inside: pass.admittedCount,
                  party: pass.partySize,
                })}
              </p>
              <p className="text-xs text-slate-500">
                {t("qr_admission.review_code", { code: pass.code })}
              </p>
              {reason && <p className="text-sm text-slate-700">{reason}</p>}
              <Input
                value={reasons[pass.id] ?? ""}
                maxLength={500}
                placeholder={t("qr_admission.review_reason_ph")}
                onChange={(event) =>
                  setReasons((current) => ({ ...current, [pass.id]: event.target.value }))
                }
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={busyId === pass.id}
                  onClick={() => void resolve(pass.id, "reject")}
                >
                  {t("qr_admission.review_keep")}
                </Button>
                <Button disabled={busyId === pass.id || outside === 0} onClick={() => void resolve(pass.id, "accept")}>
                  {busyId === pass.id ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {outside > 0
                    ? t("qr_admission.review_admit", { n: outside })
                    : t("qr_admission.review_complete")}
                </Button>
              </div>
            </div>
          );
        })}
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        <PaginationBar
          page={page}
          pages={pages}
          total={total}
          limit={CONFLICT_REVIEW_LIMIT}
          onPageChange={setPage}
        />
      </CardContent>
    </Card>
  );
}
