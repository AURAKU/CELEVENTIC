import Link from "next/link";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import { ShopClient } from "./shop-client";

export const dynamic = "force-dynamic";

export default async function ShopHomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const data = await commerceRetailCatalogService.searchPublic({
    q: sp.q,
    category: sp.category,
    page: Number(sp.page || "1"),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-lg px-4 pb-20 pt-4">
        <header className="mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
            CeleMarket · COM-3
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Shop</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Discover products from Celeventic sellers. An order can be saved unpaid. Payment is not taken here.
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <Link href="/shop/saved" className="font-semibold text-teal-700">
              Saved products
            </Link>
            <Link href="/marketplace" className="font-semibold text-teal-700">
              Services marketplace
            </Link>
            <Link href="/dashboard/commerce/store" className="font-semibold text-slate-600">
              Sell on CeleMarket
            </Link>
            <Link href="/dashboard/design-studio/marketplace" className="font-semibold text-teal-700">
              Licensed templates
            </Link>
          </div>
        </header>
        <ShopClient initial={data} initialQuery={sp.q ?? ""} />
      </div>
    </div>
  );
}
