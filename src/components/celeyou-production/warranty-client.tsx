"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, MapPin, RefreshCw, ShieldAlert } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ClaimRow = {
  id: string;
  claimNumber: string;
  claimType: string;
  status: string;
  reason: string;
  resolutionNotes: string | null;
  physicalCard: { id: string; serialNumber: string; publicToken: string; lifecycleStatus: string };
  replacementCard: { id: string; serialNumber: string; publicToken: string } | null;
};

export function WarrantyClient() {
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [physicalCardId, setPhysicalCardId] = useState("");
  const [claimType, setClaimType] = useState<"WARRANTY" | "RETURN" | "DEFECT" | "LOST" | "STOLEN">("LOST");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Optional Premium Tracker Provisioning
  const [trackerCardId, setTrackerCardId] = useState("");
  const [trackerMfg, setTrackerMfg] = useState("CeleYou Track Partner");
  const [trackerModel, setTrackerModel] = useState("CY-BLE-Card-v1");
  const [ecosystem, setEcosystem] = useState<"APPLE_FIND_MY" | "GOOGLE_FIND_HUB" | "PROPRIETARY">("APPLE_FIND_MY");
  const [certEvidence, setCertEvidence] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/celeyou/production/warranty?page=${page}&limit=20`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load claims.");
      setClaims(json.data.claims.items);
      setTotalPages(json.data.claims.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load claims.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleOpenClaim(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/warranty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "OPEN_CLAIM",
        physicalCardId: physicalCardId.trim(),
        claimType,
        reason,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to open claim.");
      return;
    }
    setNotice(
      `Opened ${claimType} claim ${json.data.claimNumber}. Note: server-side revocation blocks /n/{token}, but does not wipe data already written onto an unrecovered NFC chip.`
    );
    setReason("");
    await load();
  }

  async function handleResolve(claimId: string, resolution: "APPROVE_REPLACE" | "REJECT") {
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/warranty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RESOLVE_CLAIM",
        claimId,
        resolution,
        resolutionNotes:
          resolution === "APPROVE_REPLACE"
            ? "Issued new permanent physical token & queued replacement production."
            : "Claim rejected after inspection.",
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to resolve claim.");
      return;
    }
    setNotice(`Claim ${json.data.claimNumber} -> ${json.data.status}.`);
    await load();
  }

  async function handleTrackerProvision(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/warranty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "PROVISION_TRACKER",
        physicalCardId: trackerCardId.trim(),
        trackerManufacturer: trackerMfg,
        trackerModel,
        ecosystem,
        certificationEvidence: certEvidence || null,
        nfcIndependentConfirmed: true,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to provision tracker.");
      return;
    }
    setNotice(`Provisioned optional ${ecosystem} BLE tracker independently of NFC.`);
  }

  return (
    <ProductionHubShell
      title="Returns, Warranty, Replacements & Optional Tracking"
      subtitle="Lost/stolen instant server-side revocation, token-preserving replacement issuance, warranty returns, and optional BLE tracker provisioning (kept strictly separate from NFC)."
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Open Warranty / Lost / Stolen / Return Claim */}
        <form
          onSubmit={(e) => void handleOpenClaim(e)}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
            Report Lost / Stolen / Defective / Return Claim
          </div>
          <p className="text-slate-600">
            Server-side revocation immediately disables <code className="font-mono">/n/&#123;publicToken&#125;</code> resolution while preserving the customer&apos;s digital card and subscription. (Physical chip contents cannot be remotely erased.)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              value={physicalCardId}
              onChange={(e) => setPhysicalCardId(e.target.value)}
              placeholder="PhysicalCard ID"
              required
            />
            <select
              value={claimType}
              onChange={(e) => setClaimType(e.target.value as typeof claimType)}
              className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="LOST">LOST (Immediate Revoke)</option>
              <option value="STOLEN">STOLEN (Immediate Revoke)</option>
              <option value="DEFECT">DEFECT (Warranty)</option>
              <option value="WARRANTY">WARRANTY</option>
              <option value="RETURN">RETURN</option>
            </select>
          </div>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Detailed audit reason (min 8 chars)"
            required
          />
          <Button type="submit" size="sm" variant="destructive">
            Submit Claim
          </Button>
        </form>

        {/* Optional Premium Tracking Card Provisioning (§20) */}
        <form
          onSubmit={(e) => void handleTrackerProvision(e)}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-[#0B8A83]" />
            Optional Premium BLE Tracker Provisioning (Track SKU Only)
          </div>
          <p className="text-slate-600">
            Optional premium tracking remains strictly independent of NFC encoding and never bypasses Apple Find My or Google Find Hub anti-stalking protections.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              value={trackerCardId}
              onChange={(e) => setTrackerCardId(e.target.value)}
              placeholder="PhysicalCard ID (Track SKU)"
              required
            />
            <select
              value={ecosystem}
              onChange={(e) => setEcosystem(e.target.value as typeof ecosystem)}
              className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="APPLE_FIND_MY">Apple Find My (Only)</option>
              <option value="GOOGLE_FIND_HUB">Google Find Hub (Only)</option>
              <option value="PROPRIETARY">Manufacturer Network</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input value={trackerMfg} onChange={(e) => setTrackerMfg(e.target.value)} placeholder="Manufacturer" />
            <Input value={trackerModel} onChange={(e) => setTrackerModel(e.target.value)} placeholder="Tracker Model" />
          </div>
          <Input
            value={certEvidence}
            onChange={(e) => setCertEvidence(e.target.value)}
            placeholder="Certification / MFi / Google reference (optional)"
          />
          <Button type="submit" size="sm" className="bg-[#0B8A83] text-white">
            Record Optional Tracker Hardware
          </Button>
        </form>
      </div>

      {/* Claims Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
          <AlertCircle className="h-4 w-4 text-[#0B8A83]" />
          Claims &amp; Replacement History
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Claim #</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Original Card</th>
                <th className="py-2 pr-3">Replacement</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {claims.map((c) => (
                <tr key={c.id}>
                  <td className="py-2 pr-3 font-mono font-semibold">{c.claimNumber}</td>
                  <td className="py-2 pr-3">{c.claimType}</td>
                  <td className="py-2 pr-3 font-mono">
                    {c.physicalCard.serialNumber} ({c.physicalCard.lifecycleStatus})
                  </td>
                  <td className="py-2 pr-3 font-mono">
                    {c.replacementCard ? c.replacementCard.serialNumber : "—"}
                  </td>
                  <td className="py-2 pr-3 font-semibold">{c.status}</td>
                  <td className="py-2 flex gap-1.5">
                    {c.status === "OPEN" ? (
                      <>
                        <Button size="sm" variant="outline" onClick={() => void handleResolve(c.id, "APPROVE_REPLACE")}>
                          Issue Replacement
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => void handleResolve(c.id, "REJECT")}>
                          Reject
                        </Button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!claims.length ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No warranty, return, or lost/stolen claims opened.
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
