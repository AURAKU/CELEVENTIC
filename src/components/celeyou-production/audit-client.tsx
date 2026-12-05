"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProductionHubShell } from "./production-hub-shell";

type AuditRow = {
  id: string;
  correlationId: string;
  operationType: string;
  previousState: string | null;
  resultingState: string | null;
  authorizationResult: string;
  verificationResult: string | null;
  errorCode: string | null;
  adapterVersion: string | null;
  summary: string;
  createdAt: string;
  operatorUser?: { name: string | null; email: string | null } | null;
  workstation?: { code: string; name: string } | null;
  physicalCard?: { serialNumber: string; publicToken: string } | null;
};

type PagedAudit = {
  items: AuditRow[];
  total: number;
  page: number;
  pages: number;
};

export function ProductionAuditClient() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PagedAudit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (debounced.trim()) params.set("search", debounced.trim());
      const res = await fetch(`/api/admin/celeyou/production/audit?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not load audit events");
      setData(json.data as PagedAudit);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audit events");
    } finally {
      setLoading(false);
    }
  }, [debounced, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ProductionHubShell
      title="Production Audit Logs"
      subtitle="Append-only operational trail with correlation IDs, authorization results, workstation identifiers, and state transitions."
    >
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search summary, operation, error code, or correlation ID…"
          className="pl-9"
          aria-label="Search audit events"
        />
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white">
        {loading && !data ? (
          <div className="flex items-center gap-2 p-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0B8A83]" /> Loading audit events…
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No production audit events recorded yet.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Operation & State</th>
                    <th className="px-4 py-3">Card / Workstation</th>
                    <th className="px-4 py-3">Summary</th>
                    <th className="px-4 py-3">Operator</th>
                    <th className="px-4 py-3">Auth / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((ev) => (
                    <tr key={ev.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        <div>{new Date(ev.createdAt).toLocaleString("en-GB")}</div>
                        <div className="font-mono text-[10px] text-slate-400">{ev.correlationId.slice(0, 12)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-slate-900">{ev.operationType}</p>
                        {ev.previousState || ev.resultingState ? (
                          <p className="text-[11px] text-slate-500">
                            {ev.previousState ?? "—"} → {ev.resultingState ?? "—"}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-slate-800">{ev.physicalCard?.serialNumber || "—"}</p>
                        <p className="text-[11px] text-slate-500">{ev.workstation?.code || "Web Admin"}</p>
                      </td>
                      <td className="max-w-md px-4 py-3 text-slate-700">{ev.summary}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {ev.operatorUser?.name || ev.operatorUser?.email || "System"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={ev.authorizationResult === "ALLOWED" ? "success" : "destructive"}>
                          {ev.authorizationResult}
                        </Badge>
                        {ev.errorCode ? (
                          <p className="mt-1 font-mono text-[11px] text-rose-700">{ev.errorCode}</p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {data.page} of {data.pages} ({data.total} events)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= data.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </ProductionHubShell>
  );
}
