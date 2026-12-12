"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
  const [hidden, setHidden] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/admission/conflicts?eventId=${encodeURIComponent(eventId)}`, {
      cache: "no-store",
    });
    if (res.status === 403) {
      setHidden(true);
      return;
    }
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      setError(json?.error ?? "Could not load scans waiting for review");
      setPasses([]);
      return;
    }
    setPasses(Array.isArray(json.data) ? json.data : []);
    setError("");
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    load().catch(() => {
      if (!cancelled) setError("Could not load scans waiting for review");
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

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
      setPasses((current) => current?.filter((pass) => pass.id !== passId) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that decision");
    } finally {
      setBusyId("");
    }
  }

  if (hidden || passes === null) return null;
  if (passes.length === 0 && !error) return null;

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
      </CardContent>
    </Card>
  );
}
