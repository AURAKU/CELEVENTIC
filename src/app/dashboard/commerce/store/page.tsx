import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listMerchantSandboxCheckouts, sandboxCheckoutAllowed } from "@/services/commerce/sandbox-checkout.service";
import { FulfillSandboxSaleButton } from "./fulfill-sandbox-sale-button";
import { MerchantStoreClient } from "./merchant-store-client";

export const dynamic = "force-dynamic";

export default async function MerchantStorePage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/commerce/store");
  const sales = sandboxCheckoutAllowed() ? await listMerchantSandboxCheckouts(session.user.id) : [];
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">CeleMarket · COM-1/2</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Merchant storefront</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Register, brand, and publish a store. Manage retail catalog separately from CeleYou hardware SKUs.
          Verification badges only reflect real records.
        </p>
        <p className="mt-2 text-sm">
          <a href="/dashboard/commerce/catalog" className="font-semibold text-teal-700">
            Open product catalog →
          </a>
        </p>
      </div>
      <MerchantStoreClient />
      {sandboxCheckoutAllowed() ? (
        <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Sandbox sales</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            These sales already reduced listed stock. Marking one fulfilled does not call a carrier or a payment provider.
          </p>
          {sales.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No sandbox sales yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {sales.map((sale) => (
                <li key={sale.id} className="rounded-lg border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
                  <p className="font-medium text-slate-900 dark:text-white">{sale.productTitle}</p>
                  <p className="text-slate-600 dark:text-slate-300">
                    {sale.quantity} sold · {(sale.amountMinor / 100).toFixed(2)} {sale.currency} recorded on the sandbox ledger
                  </p>
                  {sale.fulfilledAt ? (
                    <p className="mt-1 text-xs text-teal-700">Fulfilled</p>
                  ) : (
                    <FulfillSandboxSaleButton checkoutId={sale.id} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
