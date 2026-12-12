"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ticketShareText } from "@/lib/tickets/delivery";
import { ISSUED_CREDENTIAL_LIMIT } from "@/lib/pagination";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationBar } from "@/components/ui/pagination";

type CredentialRow = { serial: string; dataUrl?: string; admitted?: boolean };
type TicketPresentation = {
  orderId?: string;
  status?: string;
  holderName?: string;
  eventTitle?: string;
  startsAt?: string;
  venue?: string;
  ticketClass?: string;
  ticketName?: string;
  organizerName?: string;
  organizerPhone?: string | null;
  coverImageUrl?: string | null;
};

export default function GuestTicketRetrievePage() {
  const [orderId, setOrderId] = useState("");
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState<CredentialRow[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");
  const [presentation, setPresentation] = useState<TicketPresentation | null>(null);

  async function loadTickets(orderValue: string, keyValue: string, nextPage = 1) {
    setLoading(true);
    setError("");
    setCredentials([]);
    setStatus("");
    setPresentation(null);
    setLoaded(false);
    const params = new URLSearchParams({
      key: keyValue.trim(),
      page: String(nextPage),
    });
    const response = await fetch(
      `/api/tickets/orders/${encodeURIComponent(orderValue.trim())}/credentials?${params}`
    );
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Could not load tickets for this order.");
      setTotal(0);
      setPages(1);
      setLoading(false);
      return;
    }
    const items = (data.data?.items ?? data.data?.credentials ?? []) as CredentialRow[];
    setStatus(data.data?.status ?? "");
    setPresentation(data.data ?? null);
    setCredentials(items);
    setPages(Number(data.data?.pages) || 1);
    setTotal(Number(data.data?.total) || 0);
    const returnedPage = Number(data.data?.page);
    if (Number.isFinite(returnedPage)) setPage(returnedPage);
    setLoaded(true);
    setLoading(false);
  }

  async function retrieve(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    await loadTickets(orderId, key, 1);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const order = params.get("order")?.trim() ?? "";
    const retrieval = params.get("key")?.trim() ?? "";
    if (!order && !retrieval) return;
    if (order) setOrderId(order);
    let stored = "";
    if (order && !retrieval) {
      try {
        stored = sessionStorage.getItem(`celeventic-ticket-retrieval:${order}`) ?? "";
      } catch {
        stored = "";
      }
    }
    const retrievalKey = retrieval || stored;
    if (retrievalKey) setKey(retrievalKey);
    params.delete("key");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    if (order && retrievalKey) void loadTickets(order, retrievalKey, 1);
    // The delivery link is read once. Later edits use the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Header />
      <main className="min-h-app-viewport bg-[#FAF8F4] px-4 py-10">
        <div className="mx-auto max-w-lg">
          <Card>
            <CardHeader>
              <CardTitle>Retrieve guest tickets</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-slate-600">
                After checkout, save the order reference and retrieval code from the purchase response. Use them here
                without signing in. This page does not create new credentials.
              </p>
              <form onSubmit={retrieve} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="order-id">Order reference</Label>
                  <Input
                    id="order-id"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="retrieval-key">Retrieval code</Label>
                  <Input
                    id="retrieval-key"
                    type="password"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
                {error ? <p className="text-sm text-red-600">{error}</p> : null}
                {status ? <p className="text-sm text-slate-600">Order status: {status}</p> : null}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Loading…" : "Show my tickets"}
                </Button>
              </form>
              {loaded && total === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No tickets issued for this order yet.</p>
              ) : null}
              {loaded && total > 0 && credentials.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No tickets on this page.</p>
              ) : null}
              {credentials.length > 0 && presentation ? (
                <ul className="mt-6 space-y-4">
                  {credentials.map((row, index) => (
                    <li key={row.serial} className="overflow-hidden rounded-xl border border-slate-200">
                      {presentation.coverImageUrl ? (
                        <img src={presentation.coverImageUrl} alt="" className="h-28 w-full object-cover" />
                      ) : null}
                      <div className="p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#0B8A83]">
                        Ticket {(page - 1) * ISSUED_CREDENTIAL_LIMIT + index + 1} of {total}
                      </p>
                      <h2 className="mt-1 text-lg font-semibold">{presentation.eventTitle}</h2>
                      <p className="text-sm text-slate-600">
                        {presentation.ticketName} · {presentation.ticketClass}
                      </p>
                      <p className="mt-2 text-sm">{presentation.holderName}</p>
                      <p className="text-sm text-slate-600">
                        {presentation.startsAt ? new Date(presentation.startsAt).toLocaleString() : ""}
                        {presentation.venue ? ` · ${presentation.venue}` : ""}
                      </p>
                      <div className="mt-3 flex items-center gap-3">
                        {row.dataUrl ? (
                          <img src={row.dataUrl} alt="" width={96} height={96} className="rounded bg-white p-1" />
                        ) : null}
                        <div>
                          <p className="font-mono text-sm" data-testid="ticket-serial">{row.serial}</p>
                          <p className="text-sm">{row.admitted ? "Admitted" : "Ready for admission"}</p>
                          <p className="text-xs text-slate-500">Order {presentation.orderId}</p>
                        </div>
                      </div>
                      <p className="mt-3 text-sm text-slate-600">
                        Show this QR at the gate. Scanning this ticket does not use the other tickets on the order.
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {presentation.organizerName}
                        {presentation.organizerPhone ? ` · ${presentation.organizerPhone}` : ""}
                      </p>
                      <div className="mt-3 flex gap-3 text-sm font-medium text-[#0B8A83]">
                        {row.dataUrl ? (
                          <a href={row.dataUrl} download={`${row.serial}.png`}>
                            Download this ticket
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            const text = ticketShareText({
                              eventTitle: presentation.eventTitle ?? "Ticket",
                              serial: row.serial,
                              holderName: presentation.holderName,
                            });
                            if (navigator.share) {
                              void navigator.share({ title: presentation.eventTitle, text }).catch(() => undefined);
                              return;
                            }
                            void navigator.clipboard?.writeText(text);
                          }}
                        >
                          Share this ticket
                        </button>
                      </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              {loaded ? (
                <PaginationBar
                  page={page}
                  pages={pages}
                  total={total}
                  limit={ISSUED_CREDENTIAL_LIMIT}
                  onPageChange={(next) => {
                    setPage(next);
                    void loadTickets(orderId, key, next);
                  }}
                />
              ) : null}
              <p className="mt-6 text-center text-sm">
                <Link href="/" className="font-medium text-[#0B8A83]">
                  ← Back to home
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </>
  );
}