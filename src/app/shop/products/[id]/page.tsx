import Link from "next/link";
import { notFound } from "next/navigation";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SaveProductButton } from "./save-product-button";
import { PlaceUnpaidOrderButton } from "./place-unpaid-order-button";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await commerceRetailCatalogService.getPublicProduct(id);
  if (!product) notFound();

  const price = product.variants[0]?.priceMinor ?? product.basePriceMinor;

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-white px-4 pb-24 pt-4 dark:bg-slate-950">
      <Link href="/shop" className="text-xs font-semibold text-teal-700">
        ← Shop
      </Link>
      <div className="mt-3 aspect-square overflow-hidden rounded-3xl bg-slate-100 dark:bg-slate-800">
        {product.primaryImageUrl || product.media[0]?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.primaryImageUrl || product.media[0]?.url || ""}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : null}
      </div>
      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{product.title}</h1>
          {product.trust.verified ? <Badge className="bg-teal-600">Verified seller</Badge> : null}
        </div>
        <p className="text-2xl font-bold text-teal-800 dark:text-teal-300">
          {(price / 100).toFixed(2)} {product.currency}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300">{product.description}</p>
        <div className="space-y-1 text-xs text-slate-500">
          {product.variants.map((v) => {
            let attrs = "";
            try {
              const parsed = JSON.parse(v.attributesJson || "{}") as Record<string, string>;
              attrs = Object.entries(parsed)
                .map(([k, val]) => `${k}:${val}`)
                .join(" ");
            } catch {
              attrs = "";
            }
            return (
              <p key={v.id}>
                {v.title} · SKU {v.skuCode} · stock {v.inventory?.availableQty ?? 0} · minimum {Math.max(1, v.moq)}
                {attrs ? ` · ${attrs}` : ""}
              </p>
            );
          })}
        </div>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Seller: {product.merchant.displayName}
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <SaveProductButton productId={product.id} />
          {product.variants[0] ? (
            <PlaceUnpaidOrderButton
              productId={product.id}
              variantId={product.variants[0].id}
              minimumOrderQuantity={Math.max(1, product.variants[0].moq)}
            />
          ) : null}
          <Button asChild className="min-h-[44px]">
            <Link href="/dashboard/messages">Contact seller (CeleMe)</Link>
          </Button>
          {product.storefront?.slug ? (
            <Button asChild variant="outline" className="min-h-[44px]">
              <Link href={`/store/${product.storefront.slug}`}>Visit storefront</Link>
            </Button>
          ) : null}
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            Saving an order does not take payment and does not reserve stock. Card checkout stays closed.
          </p>
        </div>
      </div>
    </div>
  );
}
