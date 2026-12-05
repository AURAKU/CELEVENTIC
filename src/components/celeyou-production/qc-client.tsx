"use client";

import { describeVerification } from "@/lib/celeyou-production/verification-display";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type QueueCard = {
  id: string;
  serialNumber: string;
  publicToken: string;
  encodingStatus: string;
  verificationStatus: string;
  qualityStatus: string;
  digitalCard: { displayName: string; slug: string } | null;
};

type InspectionRow = {
  id: string;
  overallResult: string;
  quarantineReason: string | null;
  iphoneNfcTested: boolean;
  iphoneNfcPassed: boolean | null;
  androidNfcTested: boolean;
  androidNfcPassed: boolean | null;
  inspectedAt: string;
  physicalCard: { serialNumber: string; publicToken: string };
  inspectorUser: { name: string | null; email: string | null };
};

export function QualityControlClient() {
  const [queue, setQueue] = useState<QueueCard[]>([]);
  const [inspections, setInspections] = useState<InspectionRow[]>([]);
  const [selectedCardId, setSelectedCardId] = useState("");
  const [iphoneTap, setIphoneTap] = useState(false);
  const [androidTap, setAndroidTap] = useState(false);
  const [quarantineReason, setQuarantineReason] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      const res = await fetch(`/api/admin/celeyou/production/qc?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load QC queue.");
      setQueue(json.data.awaitingQcCards);
      if (!selectedCardId && json.data.awaitingQcCards[0]?.id) {
        setSelectedCardId(json.data.awaitingQcCards[0].id);
      }
      setInspections(json.data.inspections.items);
      setTotalPages(json.data.inspections.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load QC queue.");
    } finally {
      setLoading(false);
    }
  }, [page, selectedCardId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitQc(overallResult: "PASSED" | "QUARANTINED") {
    if (!selectedCardId) return;
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/qc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        physicalCardId: selectedCardId,
        checklist: {
          correctCustomer: overallResult === "PASSED",
          correctDigitalCard: overallResult === "PASSED",
          correctPhysicalProduct: overallResult === "PASSED",
          correctFrontArtwork: overallResult === "PASSED",
          correctBackArtwork: overallResult === "PASSED",
          correctCustomerPhoto: overallResult === "PASSED",
          correctPrintedName: overallResult === "PASSED",
          correctBranding: overallResult === "PASSED",
          correctQrDestination: overallResult === "PASSED",
          correctNfcDestination: overallResult === "PASSED",
          nfcReadbackVerified: overallResult === "PASSED",
          publicUrlReachable: overallResult === "PASSED",
          physicalConditionOk: overallResult === "PASSED",
          packagingConditionOk: overallResult === "PASSED",
        },
        iphoneNfcTested: iphoneTap,
        iphoneNfcPassed: iphoneTap ? true : null,
        androidNfcTested: androidTap,
        androidNfcPassed: androidTap ? true : null,
        overallResult,
        quarantineReason: overallResult === "QUARANTINED" ? quarantineReason || "QC Defect" : null,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "QC submission failed.");
      return;
    }
    setNotice(`Recorded QC result: ${overallResult}.`);
    setQuarantineReason("");
    await load();
  }

  return (
    <ProductionHubShell
      title="Quality Control & Quarantine"
      subtitle="Structured physical inspection gates, enforcement that a card is verified (hardware read-back or operator-attested) before QC passes, optional real iPhone/Android tap attestations, and defective card quarantine."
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#0B8A83]" />
          Inspect Card Awaiting Quality Approval
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <select
            value={selectedCardId}
            onChange={(e) => setSelectedCardId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="">Select card awaiting QC...</option>
            {queue.map((c) => (
              <option key={c.id} value={c.id}>
                {c.serialNumber} · {c.digitalCard?.displayName ?? "Unassigned"} · NFC: {describeVerification(c.verificationStatus).label}
              </option>
            ))}
          </select>
          <Input
            value={quarantineReason}
            onChange={(e) => setQuarantineReason(e.target.value)}
            placeholder="Quarantine reason (required if failing QC)"
          />
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={iphoneTap} onChange={(e) => setIphoneTap(e.target.checked)} />
            iPhone NFC physical tap verified
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={androidTap} onChange={(e) => setAndroidTap(e.target.checked)} />
            Android NFC physical tap verified
          </label>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={() => void submitQc("PASSED")}
            disabled={!selectedCardId}
            className="bg-[#0B8A83] text-white"
          >
            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            Approve QC Passed
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => void submitQc("QUARANTINED")}
            disabled={!selectedCardId}
          >
            <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
            Quarantine Card
          </Button>
        </div>
      </div>

      {/* Inspection History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-900 mb-3">Completed Quality Inspections</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Serial</th>
                <th className="py-2 pr-3">Result</th>
                <th className="py-2 pr-3">Smartphone Tap Tests</th>
                <th className="py-2 pr-3">Inspector</th>
                <th className="py-2">Notes / Quarantine</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inspections.map((i) => (
                <tr key={i.id}>
                  <td className="py-2 pr-3 font-mono font-semibold">{i.physicalCard.serialNumber}</td>
                  <td className="py-2 pr-3 font-semibold">{i.overallResult}</td>
                  <td className="py-2 pr-3">
                    iPhone: {i.iphoneNfcTested ? (i.iphoneNfcPassed ? "PASS" : "FAIL") : "Not run"} ·
                    Android: {i.androidNfcTested ? (i.androidNfcPassed ? "PASS" : "FAIL") : "Not run"}
                  </td>
                  <td className="py-2 pr-3">{i.inspectorUser.name || i.inspectorUser.email}</td>
                  <td className="py-2">{i.quarantineReason || "—"}</td>
                </tr>
              ))}
              {!inspections.length ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No quality inspections recorded yet.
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
