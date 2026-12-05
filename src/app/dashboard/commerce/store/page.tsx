import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { MerchantStoreClient } from "./merchant-store-client";

export const dynamic = "force-dynamic";

export default async function MerchantStorePage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/commerce/store");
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
    </div>
  );
}
