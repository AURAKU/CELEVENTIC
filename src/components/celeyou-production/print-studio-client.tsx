"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Download, Printer, RefreshCw } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type PrintProfile = {
  id: string;
  name: string;
  supplierName: string | null;
  cardOrientation: string;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  cornerRadiusMm: number;
  dpi: number;
};

type PrintJobRow = {
  id: string;
  status: string;
  artworkVersion: number;
  qrDestinationUrl: string;
  qrVerifiedMatch: boolean;
  exportFormat: string | null;
  exportUrl: string | null;
  digitalCard: { id: string; slug: string; displayName: string; company: string | null };
  profile: { name: string } | null;
};

export function PrintStudioClient() {
  const [profiles, setProfiles] = useState<PrintProfile[]>([]);
  const [jobs, setJobs] = useState<PrintJobRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [digitalCardId, setDigitalCardId] = useState("");
  const [profileId, setProfileId] = useState("");
  const [exportFormat, setExportFormat] = useState<"PDF" | "SVG" | "PNG">("PDF");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      const res = await fetch(`/api/admin/celeyou/production/print?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load print studio.");
      setProfiles(json.data.profiles);
      if (!profileId && json.data.profiles[0]?.id) setProfileId(json.data.profiles[0].id);
      setJobs(json.data.jobs.items);
      setTotalPages(json.data.jobs.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load print studio.");
    } finally {
      setLoading(false);
    }
  }, [page, profileId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "GENERATE_JOB",
        digitalCardId: digitalCardId.trim(),
        profileId: profileId || null,
        exportFormat,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Artwork generation failed.");
      return;
    }
    setNotice(`Generated ${exportFormat} artwork v${json.data.artworkVersion} with verified QR.`);
    await load();
  }

  async function handleApprove(printJobId: string) {
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "APPROVE_JOB", printJobId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Approval failed.");
      return;
    }
    setNotice("Print job approved for physical printing.");
    await load();
  }

  return (
    <ProductionHubShell
      title="Print & Personalization Studio"
      subtitle="ID-1 (85.60 × 53.98 mm) & supplier bleed/safe-margin profiles, QR destination lock & verification, and print-ready PDF / SVG / 300 DPI PNG exports."
      actions={
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>
      ) : null}

      {/* Generate Print Artwork */}
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Printer className="h-4 w-4 text-[#0B8A83]" />
          Generate Print-Ready Artwork &amp; Verify QR Destination
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4 items-end">
          <label>
            <span className="mb-1 block font-medium text-slate-700">Digital Card ID</span>
            <Input
              value={digitalCardId}
              onChange={(e) => setDigitalCardId(e.target.value)}
              placeholder="cuid of DigitalBusinessCard"
              required
            />
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">Supplier Profile</span>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.widthMm}×{p.heightMm} mm · {p.bleedMm}mm bleed)
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">Export Format</span>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as "PDF" | "SVG" | "PNG")}
              className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="PDF">Print-Ready PDF</option>
              <option value="SVG">Vector SVG</option>
              <option value="PNG">300 DPI PNG</option>
            </select>
          </label>
          <Button type="submit" size="sm" className="bg-[#0B8A83] text-white">
            Generate &amp; Verify QR
          </Button>
        </div>
      </form>

      {/* Print Jobs List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-900 mb-3">Print Jobs &amp; Artwork Versions</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Card</th>
                <th className="py-2 pr-3">Profile / Format</th>
                <th className="py-2 pr-3">QR Verified</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">{j.digitalCard.displayName}</div>
                    <div className="font-mono text-[11px] text-slate-500">{j.qrDestinationUrl}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    {j.profile?.name ?? "ID-1"} · v{j.artworkVersion} ({j.exportFormat})
                  </td>
                  <td className="py-2.5 pr-3">
                    {j.qrVerifiedMatch ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                      </span>
                    ) : (
                      "Pending"
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold">{j.status}</td>
                  <td className="py-2.5 flex items-center gap-2">
                    {j.exportUrl ? (
                      <a
                        href={j.exportUrl}
                        download={`celeyou-${j.digitalCard.slug}-v${j.artworkVersion}.${(
                          j.exportFormat || "pdf"
                        ).toLowerCase()}`}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50"
                      >
                        <Download className="h-3 w-3" /> Export
                      </a>
                    ) : null}
                    {j.status === "GENERATED" ? (
                      <Button size="sm" variant="outline" onClick={() => void handleApprove(j.id)}>
                        Approve Print
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!jobs.length ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No print artwork jobs generated yet.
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
