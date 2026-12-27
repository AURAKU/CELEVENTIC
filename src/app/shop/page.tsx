import Link from "next/link";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { ShopClient } from "./shop-client";

export const dynamic = "force-dynamic";

export default async function ShopHomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const { locale } = await getSafeServerI18nState();
  let catalogueUnavailable = false;
  const data = await commerceRetailCatalogService
    .searchPublic({
      q: sp.q,
      category: sp.category,
      page: Number(sp.page || "1"),
    })
    .catch(() => {
      catalogueUnavailable = true;
      return { items: [], total: 0, page: 1, pageSize: 24 };
    });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-lg px-4 pb-20 pt-4">
        <header className="mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
            {celemarketCopy("product", locale)}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{celemarketCopy("shop", locale)}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("unpaid", locale)}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <Link href="/shop/saved" className="font-semibold text-teal-700">
              {celemarketCopy("saved", locale)}
            </Link>
            <Link href="/celemarket" className="font-semibold text-teal-700">
              {celemarketCopy("product", locale)}
            </Link>
            <Link href="/marketplace" className="font-semibold text-teal-700">
              {celemarketCopy("eventVendors", locale)}
            </Link>
            <Link href="/celeyou/shop" className="font-semibold text-teal-700">
              {celemarketCopy("officialStore", locale)}
            </Link>
            <Link href="/dashboard/commerce/store" className="font-semibold text-slate-600">
              {celemarketCopy("storefront", locale)}
            </Link>
          </div>
        </header>
        <ShopClient initial={data} initialQuery={sp.q ?? ""} catalogueUnavailable={catalogueUnavailable} />
      </div>
    </div>
  );
}
