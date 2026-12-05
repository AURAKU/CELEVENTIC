"use client";

import { describeVerification } from "@/lib/celeyou-production/verification-display";
import { useCallback, useEffect, useState } from "react";
import {
  FileSpreadsheet,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type JobRow = {
  id: string;
  jobCode: string;
  status: string;
  encodingStatus: string;
  verificationStatus: string;
  qualityStatus: string;
  priority: number;
  targetNfcUrl: string | null;
  digitalCard: { id: string; slug: string; displayName: string; company: string | null };
  physicalCard: { serialNumber: string; publicToken: string } | null;
  batch: { id: string; batchCode: string; name: string; status: string } | null;
  claimedByWorkstation: { code: string; name: string } | null;
};

type BatchRow = {
  id: string;
  batchCode: string;
  name: string;
  status: string;
  totalJobs: number;
  completedJobs: number;
  failedJobs: number;
  requireCardRemovalBetweenJobs: boolean;
  _count: { jobs: number };
};

export function OrdersBatchesClient() {
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // CSV Bulk Import form
  const [showCsv, setShowCsv] = useState(false);
  const [csvBatchName, setCsvBatchName] = useState("");
  const [csvCustomerName, setCsvCustomerName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [requireRemoval, setRequireRemoval] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        status: statusFilter,
      });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/admin/celeyou/production/orders?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load orders & batches.");
      setBatches(json.data.batches);
      setJobs(json.data.jobs.items);
      setTotalPages(json.data.jobs.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders & batches.");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "csv_import",
        sourceType: "CORPORATE",
        customerName: csvCustomerName,
        batchName: csvBatchName,
        csvText,
        requireCardRemovalBetweenJobs: requireRemoval,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "CSV batch import failed.");
      return;
    }
    setNotice(
      `Imported batch ${json.data.batch?.batchCode ?? ""} with ${json.data.jobs.length} queued production jobs.`
    );
    setShowCsv(false);
    setCsvText("");
    await load();
  }

  async function handleBatchAction(batchId: string, action: "PAUSE" | "RESUME" | "COMPLETE" | "RETRY_FAILED") {
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, batchId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || `Batch action ${action} failed.`);
      return;
    }
    setNotice(`Batch ${action.toLowerCase()} completed.`);
    await load();
  }

  return (
    <ProductionHubShell
      title="Production Orders, Queue & Batch Engine"
      subtitle="Corporate CSV bulk imports, sequential/concurrent workstation job leasing, card-removal interlocks, and isolated failed-job recovery."
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setShowCsv((v) => !v)} className="bg-[#0B8A83] text-white">
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
            Import Corporate CSV Batch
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
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      ) : null}

      {showCsv ? (
        <form
          onSubmit={(e) => void handleCsvImport(e)}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Plus className="h-4 w-4 text-[#0B8A83]" />
            Corporate Bulk CSV Batch Import
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Input
              value={csvCustomerName}
              onChange={(e) => setCsvCustomerName(e.target.value)}
              placeholder="Organization / Client Name"
              required
            />
            <Input
              value={csvBatchName}
              onChange={(e) => setCsvBatchName(e.target.value)}
              placeholder="Batch Title (e.g. Executive Cohort Q4)"
              required
            />
          </div>
          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={5}
            placeholder={"digitalCardSlug,instructions\njane-doe,Matte black executive print"}
            className="w-full rounded-xl border border-slate-200 p-2.5 font-mono text-xs"
            required
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={requireRemoval}
                onChange={(e) => setRequireRemoval(e.target.checked)}
              />
              Enforce physical card-removal interlock between batch jobs
            </label>
            <Button type="submit" size="sm" className="bg-[#0B8A83] text-white">
              Validate &amp; Create Batch
            </Button>
          </div>
        </form>
      ) : null}

      {/* Active Batches */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Layers className="h-4 w-4 text-[#0B8A83]" />
          Production Batches ({batches.length})
        </div>
        {batches.length ? (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {batches.map((b) => (
              <div key={b.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{b.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{b.batchCode}</div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800">
                    {b.status}
                  </span>
                </div>
                <div className="text-slate-600">
                  Jobs: <strong>{b._count.jobs}</strong> · Completed: <strong>{b.completedJobs}</strong> ·
                  Failed: <strong>{b.failedJobs}</strong> · Card Removal Lock:{" "}
                  <strong>{b.requireCardRemovalBetweenJobs ? "ON" : "OFF"}</strong>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => void handleBatchAction(b.id, "PAUSE")}>
                    <Pause className="mr-1 h-3 w-3" /> Pause
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleBatchAction(b.id, "RESUME")}>
                    <Play className="mr-1 h-3 w-3" /> Resume
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleBatchAction(b.id, "RETRY_FAILED")}>
                    <RotateCcw className="mr-1 h-3 w-3" /> Retry Failed
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleBatchAction(b.id, "COMPLETE")}>
                    Close Report
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No production batches created yet.</p>
        )}
      </div>

      {/* Paginated Production Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="text-sm font-semibold text-slate-900">Production Job Queue</div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search job code, name..."
                className="h-8 w-52 pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="QUEUED">QUEUED</option>
              <option value="CLAIMED">CLAIMED</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="QUALITY_APPROVED">QUALITY_APPROVED</option>
              <option value="FAILED">FAILED</option>
              <option value="QUARANTINED">QUARANTINED</option>
            </select>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Job Code</th>
                <th className="py-2 pr-3">Customer Card</th>
                <th className="py-2 pr-3">Batch</th>
                <th className="py-2 pr-3">Job Status</th>
                <th className="py-2 pr-3">NFC / QC</th>
                <th className="py-2">Claimed Bench</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">{j.jobCode}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-slate-900">{j.digitalCard.displayName}</div>
                    <div className="text-[11px] text-slate-500">/{j.digitalCard.slug}</div>
                  </td>
                  <td className="py-2.5 pr-3">{j.batch?.batchCode ?? "Single Order"}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">{j.status}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-[11px]">
                    NFC: <strong>{describeVerification(j.verificationStatus).label}</strong> · QC: <strong>{j.qualityStatus}</strong>
                  </td>
                  <td className="py-2.5">{j.claimedByWorkstation?.code ?? "Unclaimed"}</td>
                </tr>
              ))}
              {!jobs.length ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No matching production jobs found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {totalPages > 1 ? (
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              Prev
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
              Next
            </Button>
          </div>
        ) : null}
      </div>
    </ProductionHubShell>
  );
}
