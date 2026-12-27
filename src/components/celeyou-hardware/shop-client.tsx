"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { hardwareCategoryLabel } from "@/lib/celeyou-hardware/translations";
import { localizeHardwareProductField } from "@/lib/celeyou-hardware/product-copy";
import { HardwareProductMark } from "./product-mark";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Product = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  category: string;
  retailPriceMinor: number;
  availability: string;
  featured: boolean;
  photoUrls: string[];
  advertisedCapabilities: string[];
};

export function CeleYouHardwareShopClient() {
  const { t } = useLocale();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [products, setProducts] = useState<Product[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category !== "all") params.set("category", category);
    if (availability !== "all") params.set("availability", availability);
    fetch(`/api/celeyou/hardware/catalogue?${params}`)
      .then((res) => res.json())
      .then((payload) => {
        if (!payload.success) throw new Error(payload.error || "Catalogue unavailable");
        setProducts(payload.data.products);
        setSaved(payload.data.saved ?? []);
        setSavedProducts(payload.data.savedProducts ?? []);
        setRecent(payload.data.recent ?? []);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Catalogue unavailable"));
  }, [q, category, availability]);

  const featured = useMemo(() => products.filter((row) => row.featured), [products]);
  const categories = useMemo(() => [...new Set(products.map((row) => row.category))], [products]);
  const recentProducts = recent
    .map((id) => products.find((row) => row.id === id))
    .filter((row): row is Product => Boolean(row));

  function toggleCompare(id: string) {
    setCompare((current) =>
      current.includes(id) ? current.filter((row) => row !== id) : current.length < 3 ? [...current, id] : current
    );
  }

  async function toggleSave(productId: string) {
    const res = await fetch("/api/celeyou/hardware/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const payload = await res.json();
    if (payload.success) {
      setSaved(payload.data.saved ?? []);
      setSavedProducts(payload.data.products ?? []);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">{t("celeyou.shop_kicker")}</p>
        <h1 className="font-display text-3xl font-bold text-slate-900">{t("celeyou.shop_title")}</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600">{t("celeyou.shop_lede")}</p>
        <p className="text-xs text-slate-500">{t("celeyou.shop_no_findmy")}</p>
        <p className="text-xs text-slate-500">{t("celeyou.policy_before")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/celeyou/shop/cart" className="text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.shop_cart")}
          </Link>
          <Link href="/celeyou/shop/saved" className="text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.shop_saved_open")}
          </Link>
          <Link href="/dashboard/business-card/devices" className="text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.devices_nav")}
          </Link>
          <Link href="/celemarket" className="text-sm font-semibold text-[#0B8A83]">
            CeleMarket
          </Link>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("celeyou.shop_search")} />
        <select
          className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">{t("celeyou.shop_all")}</option>
          {categories.map((row) => (
            <option key={row} value={row}>
              {hardwareCategoryLabel(row, t)}
            </option>
          ))}
        </select>
        <select
          className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
        >
          <option value="all">{t("celeyou.shop_all")}</option>
          <option value="available">{t("celeyou.avail_available")}</option>
          <option value="preorder">{t("celeyou.avail_preorder")}</option>
          <option value="out_of_stock">{t("celeyou.avail_out_of_stock")}</option>
          <option value="discontinued">{t("celeyou.avail_discontinued")}</option>
        </select>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("celeyou.shop_saved")}</h2>
          <Link href="/celeyou/shop/saved" className="text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.shop_saved_open")}
          </Link>
        </div>
        {savedProducts.length ? (
          <ProductGrid
            products={savedProducts}
            compare={compare}
            saved={saved}
            onCompare={toggleCompare}
            onSave={toggleSave}
            t={t}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
            {t("celeyou.shop_saved_empty")}
          </p>
        )}
      </section>

      {recentProducts.length ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t("celeyou.shop_recent")}</h2>
          <ProductGrid
            products={recentProducts}
            compare={compare}
            saved={saved}
            onCompare={toggleCompare}
            onSave={toggleSave}
            t={t}
          />
        </section>
      ) : null}

      {featured.length ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t("celeyou.shop_featured")}</h2>
          <ProductGrid
            products={featured}
            compare={compare}
            saved={saved}
            onCompare={toggleCompare}
            onSave={toggleSave}
            t={t}
          />
        </section>
      ) : null}

      <ProductGrid
        products={products}
        compare={compare}
        saved={saved}
        onCompare={toggleCompare}
        onSave={toggleSave}
        t={t}
      />

      {compare.length ? (
        <section className="rounded-2xl border border-slate-200 p-4">
          <h2 className="font-semibold">{t("celeyou.shop_compare")}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {products
              .filter((row) => compare.includes(row.id))
              .map((row) => (
                <div key={row.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p className="font-semibold">{localizeHardwareProductField(row.id, "name", row.name, t)}</p>
                  <p>{t(`celeyou.avail_${row.availability}`)}</p>
                  <ul className="mt-2 list-disc pl-4">
                    {row.advertisedCapabilities.map((cap) => (
                      <li key={cap}>{cap}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ProductGrid({
  products,
  compare,
  saved,
  onCompare,
  onSave,
  t,
}: {
  products: Product[];
  compare: string[];
  saved: string[];
  onCompare: (id: string) => void;
  onSave: (id: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <article key={product.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <HardwareProductMark
            photoUrl={product.photoUrls[0]}
            name={localizeHardwareProductField(product.id, "name", product.name, t)}
          />
          <h3 className="mt-3 font-semibold text-slate-900">
            {localizeHardwareProductField(product.id, "name", product.name, t)}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {localizeHardwareProductField(product.id, "summary", product.summary, t)}
          </p>
          <p className="mt-2 text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.shop_from", { amount: (product.retailPriceMinor / 100).toFixed(2) })}
          </p>
          <p className="text-xs uppercase tracking-wide text-slate-500">{t(`celeyou.avail_${product.availability}`)}</p>
          {product.photoUrls.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">{t("celeyou.shop_photo_pending")}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/celeyou/shop/${product.slug}`}>
              <Button type="button">{t("celeyou.pdp_specs")}</Button>
            </Link>
            <Button type="button" variant="outline" onClick={() => onCompare(product.id)}>
              {compare.includes(product.id) ? "✓ " : ""}
              {t("celeyou.shop_compare")}
            </Button>
            <Button type="button" variant="outline" onClick={() => onSave(product.id)}>
              {saved.includes(product.id) ? t("celeyou.save_item_saved") : t("celeyou.save_item")}
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}
