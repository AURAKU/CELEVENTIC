import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { CancelPendingOrderButton } from "./cancel-pending-order-button";
import { loadOrderCredentials } from "@/services/tickets/ticket-issuance";

export const dynamic = "force-dynamic";

const ADMISSION_HINTS: Record<string, string> = {
  PAID: "Valid for admission when scanned (subject to event rules).",
  USED: "Already used — re-entry only if organizer entitlements allow (TIX-5+).",
  CANCELLED: "Cancelled — not valid for admission.",
  REFUNDED: "Refunded — not valid for admission.",
  EXPIRED: "Expired — not valid for admission.",
  PENDING: "Payment pending — credential not active until settled.",
};

export default async function TicketOrderExperiencePage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login");
  const { orderId } = await params;

  const order = await prisma.ticketOrder.findFirst({
    where: { id: orderId, userId: session.user.id },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          startDate: true,
          endDate: true,
          venueName: true,
          landmark: true,
          city: true,
          region: true,
          country: true,
          slug: true,
          coverImageUrl: true,
        },
      },
      ticket: {
        select: {
          id: true,
          name: true,
          offerClass: true,
          description: true,
        },
      },
    },
  });
  if (!order) notFound();
  const credentials = await loadOrderCredentials(order.eventId, order.id);
  const payment = await prisma.payment.findFirst({
    where: { ticketOrderId: order.id },
    orderBy: { createdAt: "desc" },
    select: { reference: true, status: true, amount: true, currency: true, metadata: true },
  });
  const sandboxPayment =
    payment?.metadata &&
    typeof payment.metadata === "object" &&
    !Array.isArray(payment.metadata) &&
    (payment.metadata as { kind?: unknown }).kind === "ticket-sandbox";

  const eventLocation = [
    order.event.venueName,
    order.event.landmark,
    order.event.city,
    order.event.region,
    order.event.country,
  ].filter(Boolean).join(", ");

  const ms = order.event.startDate.getTime() - Date.now();
  const countdown =
    ms > 0
      ? `${Math.floor(ms / 86400000)}d ${Math.floor((ms % 86400000) / 3600000)}h`
      : "Started / past";

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 pb-24 pt-4">
      <Link href="/tickets/my" className="text-xs font-semibold text-violet-700">
        ← My Tickets
      </Link>

      <div className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-violet-700 to-slate-900 text-white shadow-lg dark:border-slate-700">
        <div className="p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
            Digital ticket · TIX-4
          </p>
          <h1 className="mt-1 text-xl font-bold">{order.event.title}</h1>
          <p className="mt-1 text-sm text-violet-100">
            {order.ticket.name} · {order.ticket.offerClass}
          </p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-violet-200">Starts</p>
              <p className="text-sm font-semibold">{order.event.startDate.toLocaleString()}</p>
            </div>
            <Badge className="bg-white/15 text-white">{order.status}</Badge>
          </div>
          <p className="mt-2 text-xs text-violet-100">Countdown · {countdown}</p>
          {eventLocation ? (
            <p className="mt-2 text-sm">📍 {eventLocation}</p>
          ) : null}
        </div>
        <div className="border-t border-white/10 bg-black/20 px-5 py-4">
          <p className="text-xs text-violet-100">Admission credentials</p>
          {credentials.length > 0 ? (
            <ul className="mt-3 space-y-3">
              {credentials.map((credential) => (
                <li key={credential.qrCodeId} className="flex items-center gap-3">
                  {credential.dataUrl ? (
                    <img src={credential.dataUrl} alt="" width={72} height={72} className="rounded bg-white p-1" />
                  ) : null}
                  <span className="font-mono text-sm">
                    {credential.serial}
                    <span className="mt-1 block text-xs text-violet-200">
                      {credential.admitted ? "Admitted" : "Ready for admission"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">
              {order.quantity} admission{order.quantity === 1 ? "" : "s"} on this order. Credentials appear after payment is confirmed.
            </p>
          )}
          <p className="mt-2 text-[11px] text-violet-200">
            Opening this page does not create another entry credential. The class token is not shown here.
          </p>
        </div>
      </div>

      {payment ? (
        <section className="mt-4 space-y-1 rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800" data-testid="order-receipt">
          <h2 className="font-semibold">Receipt</h2>
          <p>
            {payment.currency} {Number(payment.amount).toFixed(2)} · {payment.status}
          </p>
          <p className="font-mono text-xs text-slate-500">{payment.reference}</p>
          <p className="text-xs text-slate-500">
            Order {order.id} · qty {order.quantity}
            {sandboxPayment ? " · Sandbox settlement. No provider was charged." : ""}
          </p>
        </section>
      ) : null}

      <section className="mt-4 space-y-2 rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
        <h2 className="font-semibold">Admission status</h2>
        <p className="text-slate-600 dark:text-slate-300">
          {ADMISSION_HINTS[order.status] ?? "See organizer for entitlement details."}
        </p>
        <p className="text-xs text-slate-500">
          Order {order.id} · qty {order.quantity} · {order.currency}{" "}
          {Number(order.totalAmount).toFixed(2)}
        </p>
      </section>

      {order.status === "PENDING" ? (
        <div className="mt-4">
          <CancelPendingOrderButton orderId={order.id} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {order.event.slug ? (
          <Link
            href={`/events/${order.event.slug}`}
            className="min-h-[44px] rounded-md border border-slate-200 px-4 py-3 text-center text-sm font-semibold dark:border-slate-700"
          >
            Event details / directions
          </Link>
        ) : null}
        <Link
          href="/dashboard/scan"
          className="min-h-[44px] rounded-md bg-violet-700 px-4 py-3 text-center text-sm font-semibold text-white"
        >
          Organizer scanner (staff)
        </Link>
      </div>
    </div>
  );
}
