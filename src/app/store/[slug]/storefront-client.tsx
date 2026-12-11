"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Product = {
  id: string;
  title: string;
  currency: string;
  priceMinor: number;
  imageUrl: string | null;
  availability: string;
};

type Store = {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  trust: {
    verified: boolean;
    rating: number | null;
    reviewCount: number | null;
  };
  merchant: {
    id: string;
    displayName: string;
    merchantKind: string;
    vendorSlug: string | null;
  };
  catalogStatus: string;
  products?: Product[];
  contactPrefs: Record<string, unknown>;
};

export function StorefrontClient({ store }: { store: Store }) {
  const celeMeHref =
    typeof store.contactPrefs.celeMePath === "string"
      ? store.contactPrefs.celeMePath
      : "/dashboard/messages";
  const products = store.products ?? [];

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div
        className="h-28 bg-gradient-to-br from-teal-600 via-cyan-600 to-slate-800"
        style={
          store.bannerUrl
            ? { backgroundImage: `url(${store.bannerUrl})`, backgroundSize: "cover" }
            : undefined
        }
      />
      <div className="relative px-5 pb-5 pt-0">
        <div className="-mt-10 flex items-end gap-3">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-slate-100 text-2xl font-bold text-teal-800 shadow dark:border-slate-900 dark:bg-slate-800">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              store.name.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="mb-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white">{store.name}</h1>
              {store.trust.verified ? (
                <Badge className="bg-teal-600">Verified</Badge>
              ) : (
                <Badge variant="outline">Unverified</Badge>
              )}
            </div>
            {store.tagline ? (
              <p className="text-sm text-slate-600 dark:text-slate-300">{store.tagline}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
          {store.category ? (
            <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">{store.category}</span>
          ) : null}
          <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
            {store.merchant.merchantKind}
          </span>
          {store.trust.rating != null ? (
            <span className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
              ★ {store.trust.rating.toFixed(1)} ({store.trust.reviewCount ?? 0})
            </span>
          ) : null}
        </div>

        {store.description ? (
          <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {store.description}
          </p>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button asChild className="min-h-[44px]">
            <Link href={celeMeHref}>Message seller</Link>
          </Button>
          {store.merchant.vendorSlug ? (
            <Button asChild variant="outline" className="min-h-[44px]">
              <Link href={`/vendors/${store.merchant.vendorSlug}`}>Service profile</Link>
            </Button>
          ) : (
            <Button asChild variant="outline" className="min-h-[44px]">
              <Link href="/shop">Browse shop</Link>
            </Button>
          )}
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Products</p>
            <span className="text-[10px] text-slate-400">{store.catalogStatus}</span>
          </div>
          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center dark:border-slate-700">
              <p className="text-xs text-slate-500">No published products yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {products.map((p) => (
                <Link
                  key={p.id}
                  href={`/shop/products/${p.id}`}
                  className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700"
                >
                  <div className="aspect-square bg-slate-100 dark:bg-slate-800">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="p-2">
                    <p className="line-clamp-2 text-xs font-semibold">{p.title}</p>
                    <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
                      {(p.priceMinor / 100).toFixed(2)} {p.currency}
                    </p>
                    <p className="text-[10px] text-slate-500">{p.availability}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
