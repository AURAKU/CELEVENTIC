"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Boxes, PackagePlus, RefreshCw, Truck } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type SkuSummary = {
  id: string;
  skuCode: string;
  name: string;
  category: string;
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  quarantinedQty: number;
  reorderThreshold: number;
  valuationMinor: number;
  currency: string;
  lowStock: boolean;
};

type MovementRow = {
  id: string;
  movementType: string;
  quantityDelta: number;
  previousQty: number;
  nextQty: number;
  reason: string;
  createdAt: string;
  sku: { skuCode: string; name: string };
  lot: { lotCode: string } | null;
};

export function InventoryClient() {
  const [skus, setSkus] = useState<SkuSummary[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [receiveSkuId, setReceiveSkuId] = useState("");
  const [receiveQty, setReceiveQty] = useState(50);
  const [receiveCostMinor, setReceiveCostMinor] = useState(2500);
  const [warehouseLocation, setWarehouseLocation] = useState("MAIN-VAULT");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: "20", category });
      const res = await fetch(`/api/admin/celeyou/production/inventory?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load inventory.");
      setSkus(json.data.skus);
      if (!receiveSkuId && json.data.skus[0]?.id) setReceiveSkuId(json.data.skus[0].id);
      setMovements(json.data.movements.items);
      setTotalPages(json.data.movements.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  }, [category, page, receiveSkuId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleReceiveLot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/celeyou/production/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECEIVE_LOT",
        skuId: receiveSkuId,
        quantity: Number(receiveQty),
        unitCostMinor: Number(receiveCostMinor),
        warehouseLocation,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Goods receipt failed.");
      return;
    }
    setNotice(`Received ${receiveQty} units into inventory lot ${json.data.lotCode}.`);
    await load();
  }

  return (
    <ProductionHubShell
      title="Inventory & Supply Chain"
      subtitle="Transactional blank-card lot tracking across PVC, metal, transparent, stickers, wristbands, keychains, stands, event badges, tracking cards, printing consumables & packaging."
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

      {/* Receive Stock into Lot */}
      <form
        onSubmit={(e) => void handleReceiveLot(e)}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <PackagePlus className="h-4 w-4 text-[#0B8A83]" />
          Goods Receipt (Create Auditable Inventory Lot)
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-5 items-end">
          <label className="md:col-span-2">
            <span className="mb-1 block font-medium text-slate-700">Product SKU</span>
            <select
              value={receiveSkuId}
              onChange={(e) => setReceiveSkuId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs"
            >
              {skus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.skuCode} — {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">Quantity</span>
            <Input
              type="number"
              min={1}
              value={receiveQty}
              onChange={(e) => setReceiveQty(Number(e.target.value))}
            />
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">Unit Cost (minor)</span>
            <Input
              type="number"
              min={0}
              value={receiveCostMinor}
              onChange={(e) => setReceiveCostMinor(Number(e.target.value))}
            />
          </label>
          <div className="flex gap-2">
            <Input
              value={warehouseLocation}
              onChange={(e) => setWarehouseLocation(e.target.value)}
              placeholder="Warehouse"
            />
            <Button type="submit" size="sm" className="bg-[#0B8A83] text-white shrink-0">
              Receive
            </Button>
          </div>
        </div>
      </form>

      {/* SKU Inventory Levels */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Boxes className="h-4 w-4 text-[#0B8A83]" />
            SKU Stock Levels &amp; Valuation
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
          >
            <option value="all">All Categories</option>
            <option value="pvc">PVC Cards</option>
            <option value="metal">Metal Cards</option>
            <option value="transparent">Transparent Cards</option>
            <option value="sticker">NFC Stickers</option>
            <option value="wristband">NFC Wristbands</option>
            <option value="keychain">NFC Keychains</option>
            <option value="stand">NFC Stands</option>
            <option value="badge">Event Badges</option>
            <option value="tracker">Tracking Cards</option>
            <option value="consumable">Printing Consumables</option>
            <option value="packaging">Packaging Materials</option>
          </select>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Available</th>
                <th className="py-2 pr-3">Reserved</th>
                <th className="py-2 pr-3">Damaged / Quarantined</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skus.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-mono font-semibold text-slate-900">{s.skuCode}</div>
                    <div className="text-[11px] text-slate-500">{s.name}</div>
                  </td>
                  <td className="py-2.5 pr-3 uppercase">{s.category}</td>
                  <td className="py-2.5 pr-3 font-semibold">{s.availableQty}</td>
                  <td className="py-2.5 pr-3">{s.reservedQty}</td>
                  <td className="py-2.5 pr-3">
                    {s.damagedQty} / {s.quarantinedQty}
                  </td>
                  <td className="py-2.5">
                    {s.lowStock ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" /> Low (&le; {s.reorderThreshold})
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        HEALTHY
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inventory Movement Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Truck className="h-4 w-4 text-[#0B8A83]" />
          Immutable Inventory Movement Ledger
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">SKU / Lot</th>
                <th className="py-2 pr-3">Delta</th>
                <th className="py-2 pr-3">Prev &rarr; Next</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-3 font-semibold">{m.movementType}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">
                    {m.sku.skuCode} · {m.lot?.lotCode ?? "—"}
                  </td>
                  <td className="py-2 pr-3 font-semibold">{m.quantityDelta}</td>
                  <td className="py-2 pr-3">
                    {m.previousQty} &rarr; {m.nextQty}
                  </td>
                  <td className="py-2">{m.reason}</td>
                </tr>
              ))}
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
