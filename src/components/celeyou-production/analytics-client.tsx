"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Download, RefreshCw } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AnalyticsPayload = {
  dataScope: string;
  summary: {
    totalPhysicalCards: number;
    autoVerifiedCards: number;
    operatorAttestedCards: number;
    verificationPendingCards: number;
    verificationFailedCards: number;
    encodingFailedCards: number;
    revokedOrRejectedCards: number;
    completedProductionCards: number;
    manualAttestationOperations: number;
    hardwareEncodingAttempts: number;
    defectiveOrQuarantinedCards: number;
    defectiveRatePct: number;
    totalEncodingOperations: number;
    encodingSuccessRatePct: number;
    verificationFailureRatePct: number;
    avgEncodingMs: number;
    avgProductionMs: number;
    inventoryConsumedUnits: number;
    dispatchedCount: number;
    deliveredCount: number;
    warrantyClaimsCount: number;
    replacementCount: number;
    replacementRatePct: number;
  };
  financials: {
    currency: string;
    totalCostMinor: number;
    totalRevenueMinor: number;
    grossProfitMinor: number;
  };
  dailySeries: Array<{
    date: string;
    produced: number;
    autoVerified: number;
    operatorAttested: number;
    completedProduction: number;
    verificationFailed: number;
    failedOps: number;
  }>;
  workstationUtilization: Array<{
    workstationId: string;
    code: string;
    name: string;
    status: string;
    operationsCount: number;
  }>;
};

export function AnalyticsClient() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeSimulated, setIncludeSimulated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set("from", new Date(from).toISOString());
      if (to) qs.set("to", new Date(to).toISOString());
      if (includeSimulated) qs.set("includeSimulated", "true");
      const res = await fetch(`/api/admin/celeyou/production/analytics?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load analytics.");
      setData(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, [from, to, includeSimulated]);

  useEffect(() => {
    void load();
  }, [load]);

  function exportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `celeyou-production-analytics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <ProductionHubShell
      title="Production Analytics & Financial Telemetry"
      subtitle="Live manufacturing throughput, encoding success vs verification failure rates, minor-unit cost & gross profit, and real-vs-simulated data separation."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportJson} disabled={!data}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Report
          </Button>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5">
            From <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36" />
          </label>
          <label className="flex items-center gap-1.5">
            To <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-36" />
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={includeSimulated}
              onChange={(e) => setIncludeSimulated(e.target.checked)}
            />
            Include simulated test records
          </label>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
          Scope: {data?.dataScope ?? "REAL_PRODUCTION_ONLY"}
        </span>
      </div>

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Physical Cards Created</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {data.summary.totalPhysicalCards}
              </div>
              <div className="text-xs text-emerald-700">
                Auto-verified (hardware read-back): {data.summary.autoVerifiedCards}
              </div>
              <div className="text-xs text-teal-700">
                Operator-attested (manual, not machine-verified): {data.summary.operatorAttestedCards}
              </div>
              <div className="text-xs text-slate-600">
                Completed production (auto + attested): {data.summary.completedProductionCards}
              </div>
              <div className="text-xs text-slate-500">Verification pending: {data.summary.verificationPendingCards}</div>
              {data.summary.verificationFailedCards > 0 ? (
                <div className="text-xs text-rose-700">Verification failed: {data.summary.verificationFailedCards}</div>
              ) : null}
              {data.summary.encodingFailedCards > 0 ? (
                <div className="text-xs text-rose-700">Encoding failed: {data.summary.encodingFailedCards}</div>
              ) : null}
              {data.summary.revokedOrRejectedCards > 0 ? (
                <div className="text-xs text-slate-500">Revoked / rejected: {data.summary.revokedOrRejectedCards}</div>
              ) : null}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Hardware Encoding Success Rate</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {data.summary.encodingSuccessRatePct}%
              </div>
              <div className="text-xs text-slate-500">
                Avg Write: {data.summary.avgEncodingMs} ms
              </div>
              <div className="text-xs text-slate-400">
                Per card, hardware only ({data.summary.hardwareEncodingAttempts} attempts); manual attestations excluded
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Defective / Replacement</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {data.summary.defectiveRatePct}% / {data.summary.replacementRatePct}%
              </div>
              <div className="text-xs text-slate-500">
                Claims: {data.summary.warrantyClaimsCount}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Gross Profit ({data.financials.currency})</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {(data.financials.grossProfitMinor / 100).toFixed(2)}
              </div>
              <div className="text-xs text-slate-500">
                Cost {(data.financials.totalCostMinor / 100).toFixed(2)} / Rev{" "}
                {(data.financials.totalRevenueMinor / 100).toFixed(2)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
              <BarChart3 className="h-4 w-4 text-[#0B8A83]" />
              Daily Production Throughput &amp; Workstation Utilization
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-2">Daily Volume</div>
                {data.dailySeries.length ? (
                  <div className="space-y-1">
                    {data.dailySeries.map((d) => (
                      <div key={d.date} className="flex justify-between rounded border border-slate-100 px-2.5 py-1.5">
                        <span className="font-mono">{d.date}</span>
                        <span>
                          Produced <strong>{d.produced}</strong> · Auto-verified <strong>{d.autoVerified}</strong> ·
                          Attested <strong>{d.operatorAttested}</strong> · Failed Ops <strong>{d.failedOps}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">No production activity inside selected window.</p>
                )}
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-2">Workstations</div>
                {data.workstationUtilization.length ? (
                  <div className="space-y-1">
                    {data.workstationUtilization.map((w) => (
                      <div key={w.workstationId} className="flex justify-between rounded border border-slate-100 px-2.5 py-1.5">
                        <span className="font-semibold">
                          {w.code} ({w.status})
                        </span>
                        <span>{w.operationsCount} operations</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500">No paired workstations yet.</p>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </ProductionHubShell>
  );
}
