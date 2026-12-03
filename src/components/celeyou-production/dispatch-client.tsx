"use client";

import { useCallback, useEffect, useState } from "react";
import { PackageCheck, RefreshCw, Send, Truck } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ReadyCard = {
  id: string;
  serialNumber: string;
  digitalCard: { displayName: string; slug: string } | null;
  customerUser: { name: string | null; email: string | null } | null;
};

type DispatchRow = {
  id: string;
  status: string;
  packageCode: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  recipientName: string;
  destinationAddress: string | null;
  physicalCard: { serialNumber: string; lifecycleStatus: string };
};

export function DispatchClient() {
  const [ready, setReady] = useState<ReadyCard[]>([]);
  const [dispatches, setDispatches] = useState<DispatchRow[]>([]);
  const [selectedCardId, setSelectedCardId] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [destinationAddress, setDestinationAddress] = useState("");
  const [carrier, setCarrier] = useState("DHL Express");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/celeyou/production/dispatch?page=${page}&limit=20`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load dispatch queue.");
      setReady(json.data.readyToPackage);
      if (!selectedCardId && json.data.readyToPackage[0]?.id) {
        setSelectedCardId(json.data.readyToPackage[0].id);
        setRecipientName(json.data.readyToPackage[0].digitalCard?.displayName ?? "");
      }
      setDispatches(json.data.dispatches.items);
      setTotalPages(json.data.dispatches.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dispatch queue.");
    } finally {
      setLoading(false);
    }
  }, [page, selectedCardId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handlePackage(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "PACKAGE",
        physicalCardId: selectedCardId,
        recipientName,
        destinationAddress,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Packaging failed.");
      return;
    }
    setNotice(`Packaged card (${json.data.packageCode}).`);
    setDestinationAddress("");
    await load();
  }

  async function handleDispatch(dispatchId: string) {
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DISPATCH",
        dispatchId,
        carrier,
        trackingNumber: trackingNumber || `TRK-${Date.now()}`,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Dispatch failed.");
      return;
    }
    setNotice(`Dispatched package via ${carrier}.`);
    await load();
  }

  async function handleDeliver(dispatchId: string) {
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/dispatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELIVER", dispatchId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Delivery update failed.");
      return;
    }
    setNotice("Marked delivered and transitioned physical card to ACTIVE.");
    await load();
  }

  return (
    <ProductionHubShell
      title="Packaging & Dispatch"
      subtitle="Strict QC-PASSED + verified NFC gate before packaging, carrier tracking dispatch, and delivery lifecycle activation."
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

      <form
        onSubmit={(e) => void handlePackage(e)}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <PackageCheck className="h-4 w-4 text-[#0B8A83]" />
          Package Verified &amp; QC-Approved Card ({ready.length} Ready)
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <select
            value={selectedCardId}
            onChange={(e) => setSelectedCardId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="">Select QC-approved card...</option>
            {ready.map((c) => (
              <option key={c.id} value={c.id}>
                {c.serialNumber} · {c.digitalCard?.displayName ?? "Unassigned"}
              </option>
            ))}
          </select>
          <Input
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Recipient Name"
            required
          />
          <Input
            value={destinationAddress}
            onChange={(e) => setDestinationAddress(e.target.value)}
            placeholder="Delivery Address / Pickup Hub"
            required
          />
        </div>
        <Button type="submit" size="sm" disabled={!selectedCardId} className="bg-[#0B8A83] text-white">
          Create Sealed Package
        </Button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Truck className="h-4 w-4 text-[#0B8A83]" />
            Fulfillment &amp; Courier Shipments
          </div>
          <div className="flex gap-2">
            <Input
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              placeholder="Carrier"
              className="h-8 w-32 text-xs"
            />
            <Input
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Tracking # (optional auto)"
              className="h-8 w-44 text-xs"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Package / Serial</th>
                <th className="py-2 pr-3">Recipient</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Carrier / Tracking</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dispatches.map((d) => (
                <tr key={d.id}>
                  <td className="py-2 pr-3 font-mono font-semibold">
                    {d.packageCode ?? "—"} · {d.physicalCard.serialNumber}
                  </td>
                  <td className="py-2 pr-3">
                    <div>{d.recipientName}</div>
                    <div className="text-[11px] text-slate-500">{d.destinationAddress}</div>
                  </td>
                  <td className="py-2 pr-3 font-semibold">{d.status}</td>
                  <td className="py-2 pr-3">
                    {d.carrier || "—"} {d.trackingNumber ? `(${d.trackingNumber})` : ""}
                  </td>
                  <td className="py-2 flex gap-1.5">
                    {d.status === "PACKAGED" ? (
                      <Button size="sm" variant="outline" onClick={() => void handleDispatch(d.id)}>
                        <Send className="mr-1 h-3 w-3" /> Dispatch
                      </Button>
                    ) : null}
                    {d.status === "DISPATCHED" ? (
                      <Button size="sm" variant="outline" onClick={() => void handleDeliver(d.id)}>
                        Mark Delivered
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!dispatches.length ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No packaged shipments yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {totalPages > 1 ? (
          <div className="flex justify-end gap-2">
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
