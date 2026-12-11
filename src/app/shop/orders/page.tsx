import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listUnpaidCommerceOrders } from "@/services/commerce/unpaid-order.service";

export const dynamic = "force-dynamic";

export default async function UnpaidOrdersPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <h1 className="text-2xl font-bold">Unpaid orders</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in to see orders you saved. Payment is not taken on this page.</p>
        <Link href="/auth/login?callbackUrl=/shop/orders" className="mt-4 inline-block font-semibold text-teal-700">
          Sign in
        </Link>
      </main>
    );
  }

  const orders = await listUnpaidCommerceOrders(session.user.id);
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <Link href="/shop" className="text-xs font-semibold text-teal-700">
        ← Shop
      </Link>
      <h1 className="mt-3 text-2xl font-bold">Unpaid orders</h1>
      <p className="mt-2 text-sm text-slate-600">These orders have not been paid. Stock is still available to other buyers.</p>
      {orders.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">No unpaid orders yet.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="rounded-2xl border border-slate-200 p-4">
              <p className="font-semibold">{order.currency} {(order.amountMinor / 100).toFixed(2)}</p>
              <p className="text-sm text-slate-600">Quantity {order.quantity} · {order.status}</p>
              <p className="text-xs text-slate-500">Payment taken: no. Stock reserved: no.</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
