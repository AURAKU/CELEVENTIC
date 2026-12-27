"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeHardwareProductField } from "@/lib/celeyou-hardware/product-copy";
import { HardwareProductMark } from "./product-mark";
import { Button } from "@/components/ui/button";

type Product = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  retailPriceMinor: number;
  availability: string;
  photoUrls: string[];
};

export function CeleYouHardwareSavedClient() {
  const { t } = useLocale();
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  async function refresh() {
    const res = await fetch("/api/celeyou/hardware/saved");
    const payload = await res.json();
    if (!payload.success) {
      setError(payload.error || "Saved items unavailable");
      setLoaded(true);
      return;
    }
    setError(null);
    setProducts(payload.data.products ?? []);
    setLoaded(true);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function remove(productId: string) {
    const res = await fetch("/api/celeyou/hardware/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const payload = await res.json();
    if (!payload.success) {
      setError(payload.error);
      return;
    }
    setProducts(payload.data.products ?? []);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <Link href="/celeyou/shop" className="text-sm font-semibold text-[#0B8A83]">
        {t("celeyou.shop_title")}
      </Link>
      <h1 className="font-display text-3xl font-bold">{t("celeyou.shop_saved_open")}</h1>
      <p className="text-sm text-slate-600">{t("celeyou.shop_lede")}</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!loaded ? <p className="text-sm text-slate-500">{t("common.loading")}</p> : null}
      {loaded && products.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">
          {t("celeyou.shop_saved_empty")}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <article key={product.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <HardwareProductMark
              photoUrl={product.photoUrls[0]}
              name={localizeHardwareProductField(product.id, "name", product.name, t)}
            />
            <h2 className="mt-3 font-semibold text-slate-900">
              {localizeHardwareProductField(product.id, "name", product.name, t)}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {localizeHardwareProductField(product.id, "summary", product.summary, t)}
            </p>
            <p className="mt-2 text-sm font-semibold text-[#0B8A83]">
              {t("celeyou.shop_from", { amount: (product.retailPriceMinor / 100).toFixed(2) })}
            </p>
            <p className="text-xs uppercase tracking-wide text-slate-500">{t(`celeyou.avail_${product.availability}`)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/celeyou/shop/${product.slug}`}>
                <Button type="button">{t("celeyou.pdp_specs")}</Button>
              </Link>
              <Button type="button" variant="outline" onClick={() => void remove(product.id)}>
                {t("celeyou.save_item_saved")}
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
