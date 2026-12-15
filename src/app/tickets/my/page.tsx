import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function MyTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/tickets/my");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1"));
  const pageSize = 20;
  const q = (sp.q || "").trim();

  const where = {
    userId: session.user.id,
    ...(q
      ? {
          OR: [
            { buyerName: { contains: q } },
            { event: { title: { contains: q } } },
            { ticket: { name: { contains: q } } },
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.ticketOrder.count({ where }),
    prisma.ticketOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        event: { select: { id: true, title: true, startDate: true, venueName: true, landmark: true, city: true, region: true, country: true, slug: true } },
        ticket: { select: { id: true, name: true, offerClass: true } },
      },
    }),
  ]);

  const now = Date.now();
  const upcoming = orders.filter(
    (o) =>
      o.event.startDate.getTime() >= now &&
      (o.status === "PAID" || o.status === "PENDING" || o.status === "USED")
  );
  const past = orders.filter((o) => !upcoming.includes(o));

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 pb-20 pt-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0B8A83]">
        Celeventic · My Tickets
      </p>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Tickets</h1>
      <p className="text-sm text-slate-600">
        Open a ticket for admission-first QR access. Presentation cannot change admission eligibility.
      </p>

      <form className="mt-4 flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search tickets or events"
          className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white hover:bg-[#0a7a74]"
        >
          Search
        </button>
      </form>

      <section className="mt-6 space-y-2">
        <h2 className="text-sm font-semibold">Upcoming ({upcoming.length} on this page)</h2>
        {upcoming.map((o) => (
          <OrderCard key={o.id} o={o} />
        ))}
        {upcoming.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming tickets on this page.</p>
        ) : null}
      </section>

      <section className="mt-6 space-y-2">
        <h2 className="text-sm font-semibold">Past / other ({past.length})</h2>
        {past.map((o) => (
          <OrderCard key={o.id} o={o} />
        ))}
      </section>

      <p className="mt-4 text-xs text-slate-500">
        Page {page} · {total} total ·{" "}
        {page * pageSize < total ? (
          <Link
            className="font-semibold text-[#0B8A83]"
            href={`/tickets/my?page=${page + 1}&q=${encodeURIComponent(q)}`}
          >
            Next
          </Link>
        ) : (
          "end"
        )}
      </p>
    </div>
  );
}

function OrderCard({
  o,
}: {
  o: {
    id: string;
    status: string;
    quantity: number;
    totalAmount: unknown;
    currency: string;
    event: { id: string; title: string; startDate: Date; venueName: string | null; landmark: string | null; city: string | null; region: string | null; country: string | null };
    ticket: { name: string; offerClass: string };
  };
}) {
  const eventLocation = [
    o.event.venueName,
    o.event.landmark,
    o.event.city,
    o.event.region,
    o.event.country,
  ].filter(Boolean).join(", ");

  return (
    <Link
      href={`/tickets/orders/${o.id}`}
      className="block rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{o.event.title}</p>
          <p className="text-xs text-slate-500">
            {o.ticket.name} · {o.ticket.offerClass} · qty {o.quantity} · {o.currency}{" "}
            {Number(o.totalAmount).toFixed(2)}
          </p>
          <p className="text-xs text-slate-500">
            {o.event.startDate.toLocaleString()}
            {eventLocation ? ` · ${eventLocation}` : ""}
          </p>
        </div>
        <Badge variant="outline">{o.status}</Badge>
      </div>
    </Link>
  );
}
