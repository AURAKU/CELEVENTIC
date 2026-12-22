import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CancelPendingOrderButton } from "./cancel-pending-order-button";
import { loadOrderCredentials } from "@/services/tickets/ticket-issuance";
import { loadStampedOrderDesign } from "@/services/tickets/order-design-binding";
import { IssuedTicketPass } from "@/components/ticketing-studio/issued-ticket-pass";

export const dynamic = "force-dynamic";

export default async function TicketOrderExperiencePage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/tickets/my");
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
          hostName: true,
          contactPhone: true,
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
  const design = await loadStampedOrderDesign(order.eventId, order.id, order.ticket.id);
  const designProp = design
    ? {
        revisionId: design.revisionId,
        templateKind: design.templateKind,
        format: design.format,
        canvas: design.canvas,
        blocks: design.blocks,
      }
    : null;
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
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-[#FAF8F4] px-4 pb-24 pt-4">
      <Link href="/tickets/my" className="text-xs font-semibold text-[#0B8A83]">
        ← My Tickets
      </Link>

      <div className="mt-4 space-y-6">
        {credentials.length > 0 ? (
          credentials.map((credential, index) => (
            <IssuedTicketPass
              key={credential.qrCodeId}
              serial={credential.serial}
              dataUrl={credential.dataUrl}
              admitted={credential.admitted}
              status={order.status}
              holderName={order.buyerName ?? undefined}
              eventTitle={order.event.title}
              startsAt={order.event.startDate.toISOString()}
              venue={eventLocation || undefined}
              ticketClass={order.ticket.offerClass}
              ticketName={order.ticket.name}
              organizerName={order.event.hostName ?? undefined}
              organizerPhone={order.event.contactPhone}
              coverImageUrl={order.event.coverImageUrl}
              orderId={order.id}
              indexLabel={`Ticket ${index + 1} of ${credentials.length}`}
              design={designProp}
            />
          ))
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">{order.event.title}</p>
            <p className="mt-1">
              {order.ticket.name} · {order.ticket.offerClass} · status {order.status}
            </p>
            <p className="mt-2">
              {order.quantity} admission{order.quantity === 1 ? "" : "s"} on this order. Credentials
              appear after payment is confirmed. Opening this page does not create another entry
              credential.
            </p>
          </div>
        )}
      </div>

      {payment ? (
        <section
          className="mt-4 space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm"
          data-testid="order-receipt"
        >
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

      {order.status === "PENDING" ? (
        <div className="mt-4">
          <CancelPendingOrderButton orderId={order.id} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {order.event.slug ? (
          <Link
            href={`/events/${order.event.slug}`}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold"
          >
            Event details / directions
          </Link>
        ) : null}
        <Link
          href="/tickets/guest"
          className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-semibold text-[#0B8A83]"
        >
          Guest ticket retrieval
        </Link>
      </div>
    </div>
  );
}
