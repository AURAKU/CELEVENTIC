"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  CreditCard,
  Loader2,
  Package,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductionHubShell } from "./production-hub-shell";

type OverviewPayload = {
  metrics: {
    dailyTarget: number;
    awaitingEncoding: number;
    currentlyEncoding: number;
    awaitingQualityInspection: number;
    producedToday: number;
    autoVerifiedToday: number;
    operatorAttestedToday: number;
    totalProduced: number;
    failedProductionJobs: number;
    reconciliationRequired: number;
    availableStock: number;
    lowStockAlertCount: number;
    connectedWorkstationsCount: number;
    totalWorkstationsCount: number;
    producedCostMinor: number;
    openOrderRevenueMinor: number;
    openOrderCostMinor: number;
    projectedProfitMinor: number;
    currency: string;
  };
  lowStockAlerts: Array<{
    skuId: string;
    skuCode: string;
    name: string;
    availableQty: number;
    reorderThreshold: number;
  }>;
  workstations: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    osPlatform: string | null;
    appVersion: string | null;
    online: boolean;
    lastHeartbeatAt: string | null;
    devices: Array<{
      id: string;
      manufacturer: string;
      model: string;
      compatibilityStatus: string;
    }>;
  }>;
  recentActivity: Array<{
    id: string;
    correlationId: string;
    operationType: string;
    summary: string;
    authorizationResult: string;
    errorCode: string | null;
    createdAt: string;
    operatorUser?: { name: string | null; email: string | null } | null;
    physicalCard?: { serialNumber: string } | null;
  }>;
};

function formatMinorCurrency(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ProductionCommandCenterClient() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/overview");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not load Production Command Center");
      setData(json.data as OverviewPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Production Command Center");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ProductionHubShell
      title="Production Command Center"
      subtitle="Monitor real physical smart card manufacturing throughput, connected workstations, inventory levels, and verification audit history."
      actions={
        <>
          <Button asChild size="sm" className="bg-[#0B8A83] text-white hover:bg-[#09736D]">
            <Link href="/admin/celeyou/production/workstation">
              <Cpu className="mr-1.5 h-3.5 w-3.5" />
              Open NFC Workstation
            </Link>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </>
      }
    >
      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p className="font-semibold">Unable to load production telemetry</p>
          <p className="mt-1">{error}</p>
        </div>
      ) : null}

      {loading && !data ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#0B8A83]" />
          Loading Production Hub metrics…
        </div>
      ) : null}

      {data ? (
        <div className="space-y-6">
          {data.metrics.reconciliationRequired > 0 ? (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  {data.metrics.reconciliationRequired} encoding operation(s) require physical readback reconciliation
                </p>
                <p className="mt-0.5 text-xs text-amber-900">
                  Interrupted writes are held safely and never retried blindly until the physical chip is read and verified.
                </p>
              </div>
            </div>
          ) : null}

          <section aria-label="Production KPIs" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Completed Today", value: `${data.metrics.producedToday} / ${data.metrics.dailyTarget}`, hint: `Auto-verified ${data.metrics.autoVerifiedToday} · Operator-attested ${data.metrics.operatorAttestedToday}` },
              { label: "Awaiting Encoding", value: data.metrics.awaitingEncoding, hint: "Queued & ready jobs" },
              { label: "Encoding Now", value: data.metrics.currentlyEncoding, hint: "Active workstation writes" },
              { label: "Awaiting QC", value: data.metrics.awaitingQualityInspection, hint: "Encoded & pending inspection" },
              { label: "Total Completed", value: data.metrics.totalProduced, hint: "Live cards: auto-verified + operator-attested" },
              { label: "Failed Jobs", value: data.metrics.failedProductionJobs, hint: "Require inspection or retry" },
              { label: "Available Stock", value: data.metrics.availableStock, hint: `${data.metrics.lowStockAlertCount} low-stock SKUs` },
              { label: "Workstations Online", value: `${data.metrics.connectedWorkstationsCount} / ${data.metrics.totalWorkstationsCount}`, hint: "Active 90s heartbeat" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {stat.label}
                </p>
                <p className="mt-1.5 font-display text-2xl font-bold text-slate-900">{stat.value}</p>
                <p className="mt-0.5 text-xs text-slate-500">{stat.hint}</p>
              </div>
            ))}
          </section>

          <section className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Produced Material Cost
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900">
                {formatMinorCurrency(data.metrics.producedCostMinor, data.metrics.currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Actual SKU cost from registered production records</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Open Order Value
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900">
                {formatMinorCurrency(data.metrics.openOrderRevenueMinor, data.metrics.currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Real active production order totals</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Projected Gross Margin
              </p>
              <p className="mt-1 font-display text-xl font-bold text-slate-900">
                {formatMinorCurrency(data.metrics.projectedProfitMinor, data.metrics.currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Open order revenue minus material cost</p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Cpu className="h-4 w-4 text-[#0B8A83]" />
                  Connected Workstations & Hardware
                </h2>
              </div>
              {data.workstations.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                  <p className="font-medium text-slate-900">No workstations paired yet</p>
                  <p className="mt-1 text-xs">
                    Hardware discovery and local USB NFC encoding run through CeleYou Connect once paired in Phase 3.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {data.workstations.map((ws) => (
                    <li key={ws.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">{ws.name}</p>
                          <p className="text-xs text-slate-500">
                            {ws.code} · {ws.osPlatform || "OS pending"} · v{ws.appVersion || "—"}
                          </p>
                        </div>
                        <Badge variant={ws.online ? "success" : "secondary"}>
                          {ws.online ? "Online" : ws.status}
                        </Badge>
                      </div>
                      {ws.devices.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ws.devices.map((d) => (
                            <span
                              key={d.id}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              <Wrench className="h-3 w-3 text-[#0B8A83]" />
                              {d.manufacturer} {d.model} ({d.compatibilityStatus})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-500">No active reader reported.</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Package className="h-4 w-4 text-[#0B8A83]" />
                  Low-Stock Alerts
                </h2>
              </div>
              {data.lowStockAlerts.length === 0 ? (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  All active product SKUs are above reorder thresholds.
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 text-sm">
                  {data.lowStockAlerts.map((sku) => (
                    <li key={sku.skuId} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{sku.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{sku.skuCode}</p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                        <AlertTriangle className="h-3 w-3" />
                        {sku.availableQty} / min {sku.reorderThreshold}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CreditCard className="h-4 w-4 text-[#0B8A83]" />
                Recent Manufacturing Activity
              </h2>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/celeyou/production/audit">View full audit log</Link>
              </Button>
            </div>

            {data.recentActivity.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No manufacturing operations have been recorded yet. Register or encode a card to begin the audit trail.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">When</th>
                      <th className="py-2 pr-4">Operation</th>
                      <th className="py-2 pr-4">Summary</th>
                      <th className="py-2 pr-4">Operator</th>
                      <th className="py-2">Auth</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentActivity.map((ev) => (
                      <tr key={ev.id}>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-slate-500">
                          {new Date(ev.createdAt).toLocaleString("en-GB")}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-4 font-mono font-semibold text-slate-800">
                          {ev.operationType}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700">{ev.summary}</td>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-slate-600">
                          {ev.operatorUser?.name || ev.operatorUser?.email || "System"}
                        </td>
                        <td className="whitespace-nowrap py-2.5">
                          <Badge variant={ev.authorizationResult === "ALLOWED" ? "success" : "destructive"}>
                            {ev.authorizationResult}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </ProductionHubShell>
  );
}
