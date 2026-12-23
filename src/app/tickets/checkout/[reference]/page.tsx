"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

type Receipt = {
  reference: string;
  paymentStatus: string;
  orderId: string;
  orderStatus: string;
  quantity: number;
  amount: number;
  currency: string;
  eventTitle: string;
  ticketName: string;
  issuedCount: number;
  serials: string[];
  reservationExpired: boolean;
  providerContacted: false;
  environment: "sandbox";
  collectedWithoutTickets: boolean;
  reconciliationReason: string | null;
};

export default function SandboxTicketCheckoutPage() {
  const params = useParams();
  const reference = typeof params.reference === "string" ? params.reference : "";
  const [returnClaim, setReturnClaim] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"paid" | "failed" | "cancelled" | null>(null);

  async function load() {
    const response = await fetch(`/api/payments/ticket-sandbox/${encodeURIComponent(reference)}`, {
      credentials: "same-origin",
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "Checkout could not be loaded.");
      return;
    }
    setReceipt(body.data as Receipt);
    setError("");
  }

  useEffect(() => {
    if (!reference) return;
    const query = new URLSearchParams(window.location.search);
    setReturnClaim(query.get("payment") === "success" || query.get("status") === "success");
    void load();
    // The return address is display-only. Loading the page does not settle the payment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  async function settle(outcome: "paid" | "failed" | "cancelled") {
    setBusy(outcome);
    setError("");
    const response = await fetch("/api/payments/ticket-sandbox/settle", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, outcome }),
    });
    const body = await response.json();
    setBusy(null);
    if (!response.ok) {
      setError(body.error || "Sandbox payment was not recorded.");
      return;
    }
    setReceipt(body.data as Receipt);
  }

  const payable = receipt?.orderStatus === "PENDING" && receipt.paymentStatus !== "SUCCESSFUL";

  return (
    <>
      <Header />
      <main className="min-h-app-viewport bg-[#FAF8F4] px-4 py-10">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Sandbox checkout</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-slate-600">
                No card, mobile-money, or bank charge is sent. Tickets are issued only after this server records the
                sandbox payment.
              </p>
              {returnClaim ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
                  Opening this address did not confirm payment.
                </p>
              ) : null}
              {!receipt && !error ? <p className="text-sm text-slate-500">Loading checkout…</p> : null}
              {error ? <p className="text-sm text-red-600">{error}</p> : null}
              {receipt ? (
                <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm" data-testid="checkout-summary">
                  <dt className="text-slate-500">Event</dt>
                  <dd>{receipt.eventTitle}</dd>
                  <dt className="text-slate-500">Ticket</dt>
                  <dd>
                    {receipt.ticketName} · qty {receipt.quantity}
                  </dd>
                  <dt className="text-slate-500">Amount</dt>
                  <dd data-testid="checkout-amount">{formatCurrency(receipt.amount, receipt.currency)}</dd>
                  <dt className="text-slate-500">Order</dt>
                  <dd className="font-mono text-xs">{receipt.orderId}</dd>
                  <dt className="text-slate-500">Payment</dt>
                  <dd>
                    {receipt.paymentStatus} · {receipt.environment}
                  </dd>
                </dl>
              ) : null}
              {receipt?.reservationExpired ? (
                <p className="text-sm text-amber-800">
                  This reservation has expired. A collected sandbox payment will not issue tickets.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {payable ? (
                <>
                  <Button
                    type="button"
                    className="w-full bg-[#0B8A83] hover:bg-[#0B8A83]/90"
                    disabled={busy !== null}
                    data-testid="checkout-pay"
                    onClick={() => void settle("paid")}
                  >
                    {busy === "paid" ? "Recording…" : "Pay in sandbox"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={busy !== null}
                    data-testid="checkout-fail"
                    onClick={() => void settle("failed")}
                  >
                    Record a failed payment
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={busy !== null}
                    data-testid="checkout-cancel"
                    onClick={() => void settle("cancelled")}
                  >
                    Cancel reservation
                  </Button>
                </>
              ) : null}
              {receipt ? (
                <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm" data-testid="checkout-receipt">
                  <h2 className="font-semibold">Receipt</h2>
                  <p className="mt-2 text-slate-600">
                    {receipt.currency} {receipt.amount.toFixed(2)} · {receipt.paymentStatus}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500">{receipt.reference}</p>
                  <p className="mt-2 text-slate-600">Provider contacted: no</p>
                  {receipt.collectedWithoutTickets ? (
                    <p className="mt-2 text-amber-800">
                      Payment was recorded. Tickets were not issued.
                      {receipt.reconciliationReason ? ` ${receipt.reconciliationReason}` : ""}
                    </p>
                  ) : null}
                  {receipt.orderStatus === "PAID" ? (
                    <p className="mt-2">
                      {receipt.issuedCount} ticket{receipt.issuedCount === 1 ? "" : "s"} issued.
                    </p>
                  ) : null}
                  {receipt.orderStatus === "CANCELLED" ? (
                    <p className="mt-2">Reservation cancelled. No tickets were issued.</p>
                  ) : receipt.paymentStatus === "FAILED" ? (
                    <p className="mt-2">No tickets were issued for this payment.</p>
                  ) : null}
                  {receipt.serials.length > 0 ? (
                    <ul className="mt-3 space-y-1 font-mono text-xs">
                      {receipt.serials.map((serial) => (
                        <li key={serial} data-testid="checkout-serial">
                          {serial}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-4 flex flex-col gap-2">
                    <Link className="font-medium text-[#0B8A83]" href={`/tickets/guest?order=${encodeURIComponent(receipt.orderId)}`}>
                      Retrieve guest tickets
                    </Link>
                    <Link className="font-medium text-[#0B8A83]" href={`/tickets/orders/${receipt.orderId}`}>
                      Signed-in order
                    </Link>
                    <Link className="font-medium text-[#0B8A83]" href="/tickets/my">
                      Order history
                    </Link>
                  </div>
                </section>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </>
  );
}
