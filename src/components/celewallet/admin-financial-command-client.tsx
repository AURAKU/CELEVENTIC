"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { CELEPAY_PRODUCT_NAME, celepayCopy } from "@/lib/fintech/celepay-wallet";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  EcosystemErrorState,
  EcosystemSkeleton,
  EcosystemStatusBadge,
  EcosystemTouchButton,
} from "@/components/ecosystem/ecosystem-primitives";

interface AdminCommandData {
  environment: string;
  liveFinancialGate: string;
  providerHealth: Array<{ partner: string; status: string; mode: string }>;
  reconciliation: {
    accountsChecked: number;
    unbalancedJournals: number;
    mismatchCount: number;
    trialBalanceDiffMinor: string;
    reconciled: boolean;
  };
  accounts: Array<{
    id: string;
    owner_user_id: string | null;
    account_class: string;
    account_type: string;
    bucket: string;
    currency: string;
    status: string;
    balanceMinor: string;
  }>;
  journals: Array<{
    id: string;
    reference: string;
    entry_type: string;
    currency: string;
    actor_user_id: string;
    description: string;
    reverses_entry_id: string | null;
    postedAt: string;
  }>;
  riskAlerts: Array<{
    id: string;
    user_id: string;
    transaction_ref: string | null;
    decision: string;
    risk_score: number;
    status: string;
    createdAt: string;
  }>;
  adjustments: Array<{
    id: string;
    debit_account_id: string;
    credit_account_id: string;
    currency: string;
    amountMinor: string;
    reason: string;
    maker_user_id: string;
    checker_user_id: string | null;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_user_id: string;
    action: string;
    entity_type: string;
    entity_id: string;
    createdAt: string;
  }>;
}

interface CeleWalletReadiness {
  environment: string;
  liveFinancialGate: string;
  regulatoryLock: string;
  checks: Record<string, string>;
  operatorGuidance: string[];
}

export function AdminFinancialCommandClient({
  currentAdminUserId,
}: {
  currentAdminUserId: string;
}) {
  const { locale } = useLocale();
  const product = CELEPAY_PRODUCT_NAME;
  const [data, setData] = useState<AdminCommandData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<CeleWalletReadiness | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorCode(null);
    try {
      const res = await fetch("/api/admin/celewallet", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) {
        setError(d?.error || "Failed to load Admin Financial Command Centre.");
        setErrorCode(typeof d?.code === "string" ? d.code : null);
        setReadiness((d?.readiness as CeleWalletReadiness | undefined) ?? null);
        setData(null);
      } else {
        setData(d.data);
        setReadiness(null);
      }
    } catch {
      setError("Network error loading financial telemetry.");
      setReadiness(null);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function decideAdjustment(adjustmentId: string, approve: boolean) {
    setNotice(null);
    setError(null);
    const res = await fetch("/api/admin/celewallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "decide_adjustment", adjustmentId, approve }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || "Adjustment decision rejected.");
    } else {
      setNotice(`Adjustment ${approve ? "approved and posted" : "rejected"}.`);
      await loadData();
    }
  }

  async function resolveAlert(alertId: string, outcome: "CLEARED" | "CONFIRMED_BLOCK") {
    setNotice(null);
    setError(null);
    const res = await fetch("/api/admin/celewallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "resolve_risk_alert",
        alertId,
        outcome,
        notes: `Reviewed in Admin Financial Command Centre (${outcome})`,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d?.error || "Failed to update risk alert.");
    } else {
      setNotice(`Risk alert marked ${outcome}.`);
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
            Phase 10.2 Financial Governance
          </p>
          <h1 className="mt-1 text-2xl font-bold">{celepayCopy("adminTitle", locale, { product })}</h1>
          <p className="mt-1 text-sm text-slate-300">
            Double-entry ledger explorer, real-time trial-balance reconciliation, risk alerts, and maker-checker adjustments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EcosystemStatusBadge tone="warning">
            {data?.liveFinancialGate || "BLOCKED_REGULATORY_GATE"}
          </EcosystemStatusBadge>
          <EcosystemTouchButton
            variant="secondary"
            onClick={() => void loadData()}
            loading={loading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Reconcile &amp; Refresh
          </EcosystemTouchButton>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {!loading && !data && readiness ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Infrastructure readiness
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  Ledger telemetry paused — configuration required
                </h2>
                <p className="mt-1 text-sm text-slate-700">
                  {error ||
                    celepayCopy("adminUnavailable", locale, { product })}
                </p>
                {errorCode ? (
                  <p className="mt-2 font-mono text-[11px] text-slate-500">code: {errorCode}</p>
                ) : null}
              </div>
              <EcosystemStatusBadge tone="warning">
                {readiness.regulatoryLock}
              </EcosystemStatusBadge>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Environment</p>
              <p className="mt-1 text-lg font-bold">{readiness.environment}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Live financial gate</p>
              <p className="mt-1 text-lg font-bold">{readiness.liveFinancialGate}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">CELEWALLET_DATABASE_URL</p>
              <p className="mt-1 text-lg font-bold">
                {readiness.checks.celewalletDatabaseUrl}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">REDIS_URL</p>
              <p className="mt-1 text-lg font-bold">{readiness.checks.redisUrl}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-slate-900">Service health checks</h3>
              <ul className="mt-3 space-y-2">
                {Object.entries(readiness.checks).map(([key, value]) => (
                  <li
                    key={key}
                    className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"
                  >
                    <span className="font-mono text-xs text-slate-500">{key}</span>
                    <span
                      className={
                        value === "PRESENT" || value === "ENABLED"
                          ? "font-medium text-emerald-700"
                          : value === "MISSING" || value === "DISABLED"
                            ? "font-medium text-amber-700"
                            : "font-medium text-slate-700"
                      }
                    >
                      {key === "hostingerSqliteProductDb"
                        ? celepayCopy("hostingerLedgerCheck", locale, { product })
                        : value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-slate-900">Operator guidance</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
                {(
                  [
                    "operatorKeepLocked",
                    "operatorLedgerLine",
                    "operatorRedis",
                    "operatorNoSqlite",
                    "operatorPreferStaging",
                  ] as const
                ).map((key) => (
                  <li key={key}>{celepayCopy(key, locale, { product })}</li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate-500">
                Ledger monitoring, reconciliation, and maker-checker adjustments unlock after
                CELEWALLET_DATABASE_URL points at isolated PostgreSQL 16 (AWS staging / AWS-1). Live
                money stays gated separately.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {error && !readiness && (
        <EcosystemErrorState title="Command Centre Alert" message={error} />
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <EcosystemSkeleton className="h-24" />
          <EcosystemSkeleton className="h-24" />
          <EcosystemSkeleton className="h-24" />
          <EcosystemSkeleton className="h-24" />
        </div>
      ) : data ? (
        <>
          {/* Reconciliation & Health Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Ledger Reconciliation</span>
                {data.reconciliation.reconciled ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                )}
              </div>
              <p className="mt-1 text-xl font-bold">
                {data.reconciliation.reconciled ? "100% Balanced" : "MISMATCH"}
              </p>
              <p className="text-xs text-slate-500">
                {data.reconciliation.accountsChecked} accounts · Diff:{" "}
                {data.reconciliation.trialBalanceDiffMinor} minor
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Unbalanced Journals</span>
                <Scale className="h-4 w-4 text-[#0B8A83]" />
              </div>
              <p className="mt-1 text-xl font-bold">{data.reconciliation.unbalancedJournals}</p>
              <p className="text-xs text-slate-500">Enforced by PostgreSQL DEFERRABLE trigger</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Open Risk Alerts</span>
                <ShieldAlert className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-1 text-xl font-bold">
                {data.riskAlerts.filter((a) => a.status !== "CLEARED").length}
              </p>
              <p className="text-xs text-slate-500">Explainable rule scoring</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Live Real-Money Gate</span>
                <ShieldCheck className="h-4 w-4 text-slate-600" />
              </div>
              <p className="mt-1 text-xl font-bold">LOCKED</p>
              <p className="text-xs text-slate-500">Sandbox PostgreSQL 16 active</p>
            </div>
          </div>

          {/* Provider Health */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold mb-3">Provider &amp; Rail Health</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {data.providerHealth.map((p) => (
                <div
                  key={p.partner}
                  className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <p className="font-semibold text-sm">{p.partner}</p>
                  <p className="mt-1 text-slate-500">
                    Status: {p.status} · Mode: {p.mode}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Ledger Explorer & Recent Journals */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-semibold mb-3">Ledger Explorer (Accounts)</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {data.accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">
                        {acc.account_type} · {acc.bucket}
                      </p>
                      <p className="text-slate-500 truncate">
                        {acc.account_class} · Owner: {acc.owner_user_id || "SYSTEM"} · {acc.status}
                      </p>
                    </div>
                    <span className="font-mono font-semibold shrink-0">
                      {acc.currency} {(Number(acc.balanceMinor) / 100).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-semibold mb-3">Immutable Journal Entries</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {data.journals.map((j) => (
                  <div
                    key={j.id}
                    className="rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex justify-between gap-2 font-semibold">
                      <span>{j.reference}</span>
                      <span>{j.entry_type}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">{j.description}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {new Date(j.postedAt).toLocaleString()}
                      {j.reverses_entry_id ? ` · Reverses ${j.reverses_entry_id}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Maker-Checker Adjustments & Risk Alerts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-semibold mb-1">Maker-Checker Adjustments</h2>
              <p className="text-xs text-slate-500 mb-3">
                Enforced separation: maker cannot approve their own adjustment.
              </p>
              {data.adjustments.length === 0 ? (
                <p className="text-xs text-slate-500">No admin ledger adjustments recorded.</p>
              ) : (
                <div className="space-y-2">
                  {data.adjustments.map((adj) => (
                    <div
                      key={adj.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs space-y-2 dark:border-slate-800"
                    >
                      <div className="flex justify-between font-semibold">
                        <span>
                          {adj.currency} {(Number(adj.amountMinor) / 100).toFixed(2)}
                        </span>
                        <EcosystemStatusBadge tone={adj.status === "APPROVED_POSTED" ? "success" : "warning"}>
                          {adj.status}
                        </EcosystemStatusBadge>
                      </div>
                      <p>{adj.reason}</p>
                      <p className="text-slate-500">Maker: {adj.maker_user_id}</p>
                      {adj.status === "PENDING_APPROVAL" && adj.maker_user_id !== currentAdminUserId && (
                        <div className="flex gap-2">
                          <EcosystemTouchButton
                            variant="primary"
                            onClick={() => void decideAdjustment(adj.id, true)}
                          >
                            Approve &amp; Post
                          </EcosystemTouchButton>
                          <EcosystemTouchButton
                            variant="danger"
                            onClick={() => void decideAdjustment(adj.id, false)}
                          >
                            Reject
                          </EcosystemTouchButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-semibold mb-3">Risk Monitoring &amp; Appeals</h2>
              {data.riskAlerts.length === 0 ? (
                <p className="text-xs text-slate-500">No risk alerts flagged.</p>
              ) : (
                <div className="space-y-2">
                  {data.riskAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs space-y-2 dark:border-slate-800"
                    >
                      <div className="flex justify-between font-semibold">
                        <span>
                          {alert.decision} (score {alert.risk_score})
                        </span>
                        <EcosystemStatusBadge tone="warning">{alert.status}</EcosystemStatusBadge>
                      </div>
                      <p className="text-slate-500">
                        User: {alert.user_id} · Ref: {alert.transaction_ref || "Pre-transfer"}
                      </p>
                      {alert.status !== "CLEARED" && alert.status !== "CONFIRMED_BLOCK" && (
                        <div className="flex gap-2">
                          <EcosystemTouchButton
                            variant="secondary"
                            onClick={() => void resolveAlert(alert.id, "CLEARED")}
                          >
                            Clear Alert
                          </EcosystemTouchButton>
                          <EcosystemTouchButton
                            variant="danger"
                            onClick={() => void resolveAlert(alert.id, "CONFIRMED_BLOCK")}
                          >
                            Confirm Hold
                          </EcosystemTouchButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
