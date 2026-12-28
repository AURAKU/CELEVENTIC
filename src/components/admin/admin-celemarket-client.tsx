"use client";

import { useEffect, useState } from "react";

type AdminPayload = {
  merchants: number;
  products: number;
  vendors: number;
  bookings: number;
  unpaidOrders: number;
  disputes: number;
  hardwareListings: number;
  businesses: number;
  rfqs: number;
  campaigns: number;
  reports: Array<{ id: string; targetKind: string; targetId: string; reason: string; status: string }>;
  rfqRows?: Array<{ id: string; title: string; quantity: number; status: string }>;
  campaignRows?: Array<{
    id: string;
    title: string;
    committedQty: number;
    thresholdQty: number;
    status: string;
    paymentTaken: boolean;
    verifiedPrice?: boolean;
  }>;
  businessRows?: Array<{ id: string; displayName: string; businessType: string; verificationStatus: string }>;
  honesty: { liveMoney: boolean; escrow: boolean };
};

export function AdminCeleMarketClient() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/celemarket");
    const json = await res.json();
    if (!json.success) {
      setError(json.error || "Forbidden");
      return;
    }
    setData(json.data);
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(action: string, id: string) {
    await fetch("/api/admin/celemarket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, id }),
    });
    await load();
  }

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-2xl font-bold">CeleMarket command</h1>
      <p className="text-sm text-slate-600">
        Least-privilege commercial admin. Live money and escrow are not claimed. No SQL or shell is exposed.
      </p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {data ? (
        <>
          <ul className="grid gap-2 sm:grid-cols-3 text-sm">
            <li>Merchants: {data.merchants}</li>
            <li>Products: {data.products}</li>
            <li>Vendors: {data.vendors}</li>
            <li>Bookings: {data.bookings}</li>
            <li>Unpaid orders: {data.unpaidOrders}</li>
            <li>Disputes: {data.disputes}</li>
            <li>CeleYou hardware listings: {data.hardwareListings}</li>
            <li>RFQs: {data.rfqs}</li>
            <li>Group buys: {data.campaigns}</li>
          </ul>
          <section>
            <h2 className="font-semibold">Businesses</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {(data.businessRows ?? []).map((row) => (
                <li key={row.id}>
                  {row.displayName} · {row.businessType} · {row.verificationStatus}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-semibold">Wholesale RFQs</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {(data.rfqRows ?? []).map((row) => (
                <li key={row.id}>
                  {row.title} · qty {row.quantity} · {row.status}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-semibold">Group buys</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {(data.campaignRows ?? []).map((row) => (
                <li key={row.id} className="rounded-xl border border-slate-200 p-3">
                  {row.title} · {row.committedQty}/{row.thresholdQty} · {row.status} · verifiedPrice {String(row.verifiedPrice === true)} · paymentTaken {String(row.paymentTaken)}
                  {row.status !== "CANCELLED" && row.verifiedPrice !== true ? (
                    <button
                      type="button"
                      className="ml-2 min-h-11 rounded-lg border px-3"
                      onClick={() => void act("verify_group_buy_price", row.id)}
                    >
                      Verify price
                    </button>
                  ) : null}
                  {row.status !== "CANCELLED" ? (
                    <button
                      type="button"
                      className="ml-2 min-h-11 rounded-lg border px-3"
                      onClick={() => void act("cancel_group_buy", row.id)}
                    >
                      Cancel
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="font-semibold">Reports</h2>
            {data.reports.length === 0 ? <p className="text-sm text-slate-500">No reports yet.</p> : null}
            <ul className="mt-2 space-y-2">
              {data.reports.map((report) => (
                <li key={report.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <p>
                    {report.targetKind} {report.targetId} · {report.status}
                  </p>
                  <p>{report.reason}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="min-h-11 rounded-lg border px-3" onClick={() => void act("investigate_report", report.id)}>
                      Investigate
                    </button>
                    <button type="button" className="min-h-11 rounded-lg border px-3" onClick={() => void act("resolve_report", report.id)}>
                      Resolve
                    </button>
                    <button type="button" className="min-h-11 rounded-lg border px-3" onClick={() => void act("dismiss_report", report.id)}>
                      Dismiss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <p className="text-sm text-slate-500">Loading CeleMarket admin…</p>
      )}
    </div>
  );
}
