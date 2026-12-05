"use client";

import { describeVerification } from "@/lib/celeyou-production/verification-display";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ProductionHubShell } from "./production-hub-shell";

type PhysicalCardRow = {
  id: string;
  publicToken: string;
  serialNumber: string;
  nfcUid: string | null;
  chipTechnology: string | null;
  nfcDestinationUrl: string;
  encodingStatus: string;
  verificationStatus: string;
  qualityStatus: string;
  lifecycleStatus: string;
  isSimulatedData: boolean;
  createdAt: string;
  digitalCard: {
    id: string;
    displayName: string;
    slug: string;
    subscriptionStatus: string;
  } | null;
  customerUser: {
    id: string;
    name: string | null;
    email: string | null;
  } | null;
  sku: { skuCode: string; name: string } | null;
  nfcDevice: { status: string; tapCount: number } | null;
};

type PagedCards = {
  items: PhysicalCardRow[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export function PhysicalCardRegistryClient() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PagedCards | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PhysicalCardRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        lifecycleStatus: lifecycleFilter,
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      const res = await fetch(`/api/admin/celeyou/production/registry?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not load Physical Card Registry");
      setData(json.data as PagedCards);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Physical Card Registry");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, lifecycleFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleLifecycleAction(
    cardId: string,
    action: "suspend" | "reactivate" | "lost" | "stolen" | "defective" | "retire" | "replace"
  ) {
    if (reason.trim().length < 8) {
      setActionMsg("Write an audit reason of at least 8 characters before changing physical card status.");
      return;
    }
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await fetch(`/api/admin/celeyou/production/registry/${cardId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: reason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Lifecycle action failed");
      setReason("");
      setSelected(null);
      setActionMsg(
        action === "replace"
          ? "Replacement physical card created with a fresh token. Previous token is permanently deactivated."
          : `Card updated to ${json.data?.lifecycleStatus || action}.`
      );
      await load();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Lifecycle action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProductionHubShell
      title="Physical Card Registry"
      subtitle="Authoritative registry of serialized physical CeleYou smart products, permanent /n/{publicToken} identities, verification states, and post-production lifecycle controls."
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search serial, public token, UID, customer, card…"
            className="pl-9"
            aria-label="Search physical cards"
          />
        </div>
        <select
          aria-label="Filter by lifecycle status"
          value={lifecycleFilter}
          onChange={(e) => {
            setLifecycleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="all">All lifecycle statuses</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="PRODUCED">Produced</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="LOST">Lost</option>
          <option value="STOLEN">Stolen</option>
          <option value="REPLACED">Replaced</option>
          <option value="DEFECTIVE">Defective</option>
          <option value="RETIRED">Retired</option>
        </select>
      </div>

      {actionMsg ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800">
          {actionMsg}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white">
        {loading && !data ? (
          <div className="flex items-center gap-2 p-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#0B8A83]" /> Loading physical card registry…
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No physical cards match the current filter.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Serial / Token</th>
                    <th className="px-4 py-3">Customer & Digital Card</th>
                    <th className="px-4 py-3">Product / Chip</th>
                    <th className="px-4 py-3">Encoding & Verify</th>
                    <th className="px-4 py-3">Lifecycle</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.items.map((card) => (
                    <tr key={card.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-slate-900">{card.serialNumber}</p>
                        <p className="font-mono text-[11px] text-slate-500">/n/{card.publicToken}</p>
                        {card.nfcUid ? (
                          <p className="font-mono text-[11px] text-slate-400">UID: {card.nfcUid}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {card.digitalCard?.displayName || "Unassigned"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {card.customerUser?.email || card.digitalCard?.slug || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{card.sku?.name || "Standard Smart Card"}</p>
                        <p className="text-[11px] text-slate-500">{card.chipTechnology || "Chip pending read"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline">{card.encodingStatus}</Badge>
                          <span
                            title={describeVerification(card.verificationStatus).meaning}
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${describeVerification(card.verificationStatus).badgeClass}`}
                          >
                            {describeVerification(card.verificationStatus).label}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            card.lifecycleStatus === "ACTIVE" || card.lifecycleStatus === "PRODUCED"
                              ? "success"
                              : card.lifecycleStatus === "LOST" || card.lifecycleStatus === "STOLEN"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {card.lifecycleStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelected(card);
                            setActionMsg(null);
                          }}
                        >
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {data.page} of {data.pages} ({data.total} cards)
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

      {selected ? (
        <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">
                Lifecycle Control · {selected.serialNumber}
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {selected.digitalCard?.displayName || "Physical Card"}
              </h2>
              <p className="break-all font-mono text-xs text-slate-500">{selected.nfcDestinationUrl}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              <strong>Important hardware truth:</strong> Server-side revocation immediately blocks{" "}
              <code className="font-mono">/n/{selected.publicToken}</code> from resolving the customer profile,
              but it cannot erase the URL already written onto the physical NFC chip. Issue a replacement card with a
              new token if the card is lost or stolen.
            </p>
          </div>

          <div className="mt-4 space-y-3">
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Audit reason (minimum 8 characters, required for all lifecycle transitions)"
              rows={2}
            />
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} variant="outline" size="sm" onClick={() => void handleLifecycleAction(selected.id, "suspend")}>
                Suspend Card
              </Button>
              <Button disabled={busy} variant="outline" size="sm" onClick={() => void handleLifecycleAction(selected.id, "reactivate")}>
                Reactivate
              </Button>
              <Button disabled={busy} variant="outline" size="sm" onClick={() => void handleLifecycleAction(selected.id, "lost")}>
                <AlertTriangle className="mr-1 h-3.5 w-3.5" /> Report Lost
              </Button>
              <Button disabled={busy} variant="destructive" size="sm" onClick={() => void handleLifecycleAction(selected.id, "stolen")}>
                Report Stolen
              </Button>
              <Button disabled={busy} variant="outline" size="sm" onClick={() => void handleLifecycleAction(selected.id, "defective")}>
                Mark Defective
              </Button>
              <Button disabled={busy} variant="outline" size="sm" onClick={() => void handleLifecycleAction(selected.id, "retire")}>
                Retire
              </Button>
              <Button disabled={busy} size="sm" onClick={() => void handleLifecycleAction(selected.id, "replace")}>
                Issue Replacement Card
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </ProductionHubShell>
  );
}
