import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listUnpaidCommerceOrders } from "@/services/commerce/unpaid-order.service";
import { sandboxCheckoutAllowed } from "@/services/commerce/sandbox-checkout.service";
import { SettleSandboxButton } from "./settle-sandbox-button";

export const dynamic = "force-dynamic";

export default async function UnpaidOrdersPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <h1 className="text-2xl font-bold">Shop orders</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in to settle a saved order on the sandbox ledger.</p>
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
      <h1 className="mt-3 text-2xl font-bold">Shop orders</h1>
      <p className="mt-2 text-sm text-slate-600">
        A saved order keeps the quantity and price you agreed. A later change to the seller&apos;s minimum does not change this order. Settlement sells the saved quantity when stock allows.
      </p>
      {orders.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">No shop orders yet.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {orders.map((order) => {
            const settled = Boolean(order.checkoutId);
            return (
              <li key={order.id} className="rounded-2xl border border-slate-200 p-4">
                <p className="font-semibold">{order.currency} {(order.amountMinor / 100).toFixed(2)}</p>
                <p className="text-sm text-slate-600">
                  Quantity {order.quantity} · {settled ? order.checkoutStatus : order.status}
                </p>
                {settled ? (
                  <p className="text-xs text-slate-500">
                    Sandbox sale recorded. Stock sold. {order.fulfilledAt ? "Fulfilled." : "Waiting for the merchant to fulfill."}
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-slate-500">Not settled yet. Listed stock is still available.</p>
                    {sandboxCheckoutAllowed() ? <SettleSandboxButton orderId={order.id} /> : null}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
