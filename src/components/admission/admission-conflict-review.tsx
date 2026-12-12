"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PaginationBar } from "@/components/ui/pagination";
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

/**
 * Organiser review for passes two disconnected gates disagreed about.
 * Accept admits whoever is still outside. Reject keeps the count already recorded.
 */
export function AdmissionConflictReview({ eventId }: { eventId: string }) {
  const [passes, setPasses] = useState<ConflictPass[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const requestSeq = useRef(0);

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
      setError(json?.error ?? "Could not load scans waiting for review");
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
  }, [eventId]);

  useEffect(() => {
    setPage(1);
    setPasses(null);
    setHidden(false);
    setError("");
  }, [eventId]);

  useEffect(() => {
    void load(page).catch(() => {
      setError("Could not load scans waiting for review");
    });
    return () => {
      requestSeq.current += 1;
    };
  }, [load, page]);

  async function resolve(passId: string, resolution: "accept" | "reject") {
    const reason = (reasons[passId] ?? "").trim();
    if (reason.length < 3) {
      setError("Write a short reason before deciding.");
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
        throw new Error(json?.error ?? "Could not save that decision");
      }
      await load(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that decision");
    } finally {
      setBusyId("");
    }
  }

  if (hidden || passes === null) return null;

  return (
    <Card className="border-amber-200">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Scans waiting for review</CardTitle>
        <p className="text-xs text-slate-500">
          These passes were recorded on a gate with no signal, and the live count disagrees.
          Nothing here has been counted twice.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {passes.length === 0 && !error ? (
          <p className="text-sm text-slate-500">
            {total > 0 ? "No scans on this page." : "No scans waiting for review."}
          </p>
        ) : null}
        {passes.map((pass) => {
          const reason = pass.offlineCheckins.find((row) => row.conflictReason)?.conflictReason;
          const outside = Math.max(0, pass.partySize - pass.admittedCount);
          return (
            <div key={pass.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
              <p className="text-sm font-medium text-slate-900">
                {pass.displayName || "Guest pass"} · {pass.admittedCount} of {pass.partySize} inside
              </p>
              <p className="text-xs text-slate-500">Code {pass.code}</p>
              {reason && <p className="text-sm text-slate-700">{reason}</p>}
              <Input
                value={reasons[pass.id] ?? ""}
                maxLength={500}
                placeholder="Why you are keeping or adding this arrival"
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
                  Keep the count already recorded
                </Button>
                <Button disabled={busyId === pass.id || outside === 0} onClick={() => void resolve(pass.id, "accept")}>
                  {busyId === pass.id ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />
                  ) : null}
                  {outside > 0 ? `Admit the ${outside} still outside` : "Party is already complete"}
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
