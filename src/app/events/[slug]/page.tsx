"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Ticket, Phone } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PaymentMethodPicker } from "@/components/payments/payment-method-picker";
import type { CheckoutMethodId } from "@/lib/payments/checkout-methods";
import { useLocale } from "@/components/i18n/locale-provider";

interface PublicEvent {
  id: string;
  slug: string;
  title: string;
  eventType: string;
  description: string | null;
  startDate: string;
  venueName: string | null;
  city: string | null;
  mapsLink: string | null;
  hostName: string;
  contactPhone: string | null;
  salesPath: string;
  tickets: {
    id: string;
    name: string;
    type: string;
    price: number;
    currency?: string;
    remaining: number | null;
    availability: "on_sale" | "sold_out";
  }[];
}

const SALES_COPY = {
  en: {
    getTickets: "Get Tickets",
    share: "Copy sales link",
    shared: "Sales link copied",
    note: "This page sells tickets. It is not an entry credential.",
    soldOut: "Sold out",
    remaining: "left",
    allOut: "All tickets are currently sold out.",
  },
  fr: {
    getTickets: "Obtenir des billets",
    share: "Copier le lien de vente",
    shared: "Lien de vente copié",
    note: "Cette page vend des billets. Ce n'est pas un titre d'entrée.",
    soldOut: "Complet",
    remaining: "restants",
    allOut: "Tous les billets sont actuellement complets.",
  },
  zh: {
    getTickets: "购票",
    share: "复制销售链接",
    shared: "销售链接已复制",
    note: "此页面用于售票，不是入场凭证。",
    soldOut: "已售罄",
    remaining: "剩余",
    allOut: "所有门票目前已售罄。",
  },
} as const;

export default function PublicEventPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { locale } = useLocale();
  const copy = SALES_COPY[locale as keyof typeof SALES_COPY] ?? SALES_COPY.en;
  const [shared, setShared] = useState(false);
  const [issued, setIssued] = useState<string[]>([]);
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [error, setError] = useState("");
  const [selectedTicket, setSelectedTicket] = useState("");
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "", quantity: "1", promoCode: "" });
  const [loading, setLoading] = useState(false);
  const [payMethod, setPayMethod] = useState<CheckoutMethodId | "">("");
  const [sandboxCheckout, setSandboxCheckout] = useState<boolean | null>(null);

  useEffect(() => {
    fetch(`/api/public/events/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setEvent(d.data);
          if (d.data.tickets.length > 0) setSelectedTicket(d.data.tickets[0].id);
        } else setError(d.error);
      });
    fetch("/api/payments/methods")
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) setSandboxCheckout(d.data?.sandboxTicketCheckout === true);
      })
      .catch(() => setSandboxCheckout(false));
  }, [slug]);

  async function purchaseTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicket || !buyer.email) return;
    setLoading(true);
    setError("");

    const purchaseRes = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "purchase",
        ticketId: selectedTicket,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone || undefined,
        quantity: parseInt(buyer.quantity),
        promoCode: buyer.promoCode.trim() || undefined,
      }),
    });
    const purchaseData = await purchaseRes.json();
    if (!purchaseRes.ok) {
      setError(purchaseData.error || "Purchase failed");
      setLoading(false);
      return;
    }

    if (!purchaseData.data.requiresPayment) {
      const serials = Array.isArray(purchaseData.data.credentials)
        ? purchaseData.data.credentials.map((credential: { serial?: string }) => credential.serial).filter(Boolean)
        : [];
      setIssued(serials);
      setError("");
      setLoading(false);
      return;
    }

    if (purchaseData.data.retrievalKey && purchaseData.data.order?.id) {
      try {
        sessionStorage.setItem(
          `celeventic-ticket-retrieval:${purchaseData.data.order.id}`,
          purchaseData.data.retrievalKey
        );
      } catch {
        /* ignore */
      }
    }

    if (purchaseData.data.checkoutMode === "sandbox") {
      const sandboxRes = await fetch("/api/payments/ticket-sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          ticketOrderId: purchaseData.data.order.id,
          retrievalKey: purchaseData.data.retrievalKey,
        }),
      });
      const sandboxData = await sandboxRes.json();
      if (sandboxRes.ok && sandboxData.data?.checkoutPath) {
        window.location.href = sandboxData.data.checkoutPath;
        return;
      }
      setError(sandboxData.error || "Sandbox checkout could not start");
      setLoading(false);
      return;
    }

    const payRes = await fetch("/api/payments/initialize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: purchaseData.data.totalAmount,
        email: buyer.email,
        purpose: "TICKET_PURCHASE",
        ticketOrderId: purchaseData.data.order.id,
        method: payMethod || undefined,
        metadata: { eventId: event?.id },
      }),
    });
    const payData = await payRes.json();
    if (payRes.ok && payData.data?.authorizationUrl) {
      window.location.href = payData.data.authorizationUrl;
    } else {
      setError(payData.error || "Payment initialization failed");
    }
    setLoading(false);
  }

  if (error && !event) {
    return (
      <>
        <Header />
        <main className="min-h-app-viewport flex items-center justify-center p-6">
          <p className="text-slate-500">{error}</p>
        </main>
        <Footer />
      </>
    );
  }

  if (!event) {
    return (
      <>
        <Header />
        <main className="min-h-app-viewport flex items-center justify-center">Loading...</main>
        <Footer />
      </>
    );
  }

  const saleTickets = event.tickets.filter((ticket) => ticket.availability === "on_sale" && ticket.remaining !== 0);
  const selected = saleTickets.find((t) => t.id === selectedTicket);
  const lineTotal = selected ? selected.price * (parseInt(buyer.quantity, 10) || 1) : 0;

  return (
    <>
      <Header />
      <main className="min-h-app-viewport bg-[#FAF8F4]">
        <section className="bg-gradient-hero px-4 py-16 text-white">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E8C27A]/90">Celeventic</p>
            <Badge className="mb-4 mt-4 border-[#0B8A83]/40 bg-[#0B8A83]/25 text-white">
              {event.eventType.replace(/_/g, " ")}
            </Badge>
            <h1 className="font-display text-3xl font-bold tracking-tight md:text-5xl">{event.title}</h1>
            <p className="mt-2 text-white/75">Hosted by {event.hostName}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-white/80">
              <span className="flex items-center gap-1"><Calendar className="h-4 w-4" />{formatDate(event.startDate)}</span>
              {event.venueName && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{event.venueName}{event.city ? `, ${event.city}` : ""}</span>}
              {event.contactPhone && <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{event.contactPhone}</span>}
            </div>
            {event.mapsLink && (
              <a href={event.mapsLink} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-[#E8C27A] underline-offset-2 hover:underline">
                View on Maps →
              </a>
            )}
            <div className="mt-4">
              <Button
                type="button"
                variant="outline"
                className="border-white/20 bg-transparent text-white hover:bg-white/10"
                onClick={() => {
                  const url = window.location.href;
                  void navigator.clipboard.writeText(url).then(() => setShared(true));
                }}
              >
                {shared ? copy.shared : copy.share}
              </Button>
              <p className="mt-2 text-xs text-slate-400">{copy.note}</p>
              <img
                src={`/api/public/events/${slug}/promotion-qr`}
                alt={copy.share}
                width={140}
                height={140}
                className="mx-auto mt-4 rounded-md bg-white p-2"
              />
            </div>
          </div>
        </section>

        <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
          {event.description && (
            <Card>
              <CardContent className="p-6">
                <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </CardContent>
            </Card>
          )}

          {event.eventType === "FUNERAL" && (
            <Link href={`/memorial/${event.slug}`}>
              <Button className="w-full bg-[#0F172A]">View Memorial Page</Button>
            </Link>
          )}

          {saleTickets.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5 text-[#0B8A83]" /> {copy.getTickets}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={purchaseTicket} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Ticket Type</Label>
                    <select
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                      value={selectedTicket}
                      onChange={(e) => setSelectedTicket(e.target.value)}
                    >
                      {saleTickets.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}, {t.price > 0 ? formatCurrency(t.price, t.currency) : "Free"}
                          {t.remaining == null ? "" : ` (${t.remaining} ${copy.remaining})`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1"><Label htmlFor="buyer-name">Full Name</Label><Input id="buyer-name" value={buyer.name} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} required /></div>
                    <div className="space-y-1"><Label htmlFor="buyer-email">Email</Label><Input id="buyer-email" type="email" value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} required /></div>
                    <div className="space-y-1"><Label htmlFor="buyer-phone">Phone</Label><Input id="buyer-phone" value={buyer.phone} onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} /></div>
                    <div className="space-y-1"><Label htmlFor="buyer-quantity">Quantity</Label><Input id="buyer-quantity" type="number" min="1" value={buyer.quantity} onChange={(e) => setBuyer({ ...buyer, quantity: e.target.value })} /></div>
                  </div>
                  <div className="space-y-1">
                    <Label>Promo code (optional)</Label>
                    <Input
                      value={buyer.promoCode}
                      onChange={(e) => setBuyer({ ...buyer, promoCode: e.target.value.toUpperCase() })}
                      placeholder="SAVE10"
                    />
                  </div>
                  {selected && lineTotal > 0 && sandboxCheckout === true ? (
                    <p className="text-sm text-slate-600">
                      Sandbox checkout. No card or mobile-money charge is sent. Tickets are issued only after the
                      server records the sandbox payment.
                    </p>
                  ) : null}
                  {selected && lineTotal > 0 && sandboxCheckout === false ? (
                    <PaymentMethodPicker value={payMethod} onChange={setPayMethod} />
                  ) : null}
                  {selected && (
                    <p className="text-sm text-slate-600">
                      Subtotal: <strong>{lineTotal > 0 ? formatCurrency(lineTotal) : "Free"}</strong>
                      {buyer.promoCode && lineTotal > 0 && " · promo applied at checkout"}
                    </p>
                  )}
                  {issued.length > 0 && (
                    <p className="text-sm text-slate-700">
                      {issued.join(", ")}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">
                    Paid orders return a retrieval code in the checkout response. Retrieve tickets later at{" "}
                    <Link href="/tickets/guest" className="text-[#0B8A83] underline">
                      /tickets/guest
                    </Link>{" "}
                    with your order reference and that code.
                  </p>
                  {error && <p className="text-sm text-red-600">{error}</p>}
                  <Button type="submit" className="w-full bg-[#0B8A83] hover:bg-[#0B8A83]/90" disabled={loading} data-testid="buy-tickets">
                    {loading
                      ? "Processing..."
                      : lineTotal > 0
                        ? sandboxCheckout
                          ? "Continue to sandbox checkout"
                          : "Buy Tickets"
                        : "Get Free Tickets"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {saleTickets.length === 0 && event.tickets.length > 0 && (
            <Card>
              <CardContent className="p-4 text-sm text-slate-600 text-center">
                {copy.allOut}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
