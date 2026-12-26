"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Item = {
  id: string;
  title: string;
  priceMinor: number;
  currency: string;
  imageUrl: string | null;
  availability: string;
  seller: { name: string; verified: boolean; storeSlug: string | null };
  rating: number | null;
};

export function ShopClient({
  initial,
  initialQuery,
  catalogueUnavailable = false,
}: {
  initial: { items: Item[]; total: number; page: number; pageSize: number };
  initialQuery: string;
  catalogueUnavailable?: boolean;
}) {
  const { t } = useLocale();
  const [q, setQ] = useState(initialQuery);
  const [items, setItems] = useState(initial.items);
  const [total, setTotal] = useState(initial.total);
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(catalogueUnavailable);

  async function search() {
    setBusy(true);
    const res = await fetch(`/api/commerce/products?q=${encodeURIComponent(q)}&page=1`);
    const d = await res.json();
    setBusy(false);
    if (d.success) {
      setItems(d.data.items);
      setTotal(d.data.total);
      setUnavailable(d.honesty?.catalogueUnavailable === true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          className="min-h-[44px]"
          placeholder={t("celeyou.shop_retail_search")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void search();
          }}
        />
        <Button className="min-h-[44px]" disabled={busy} onClick={() => void search()}>
          {t("celeyou.shop_retail_search")}
        </Button>
      </div>
      {unavailable ? null : (
        <p className="text-xs text-slate-500">{t("celeyou.shop_retail_count", { count: total })}</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {items.map((p) => (
          <Link
            key={p.id}
            href={`/shop/products/${p.id}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="aspect-square bg-slate-100 dark:bg-slate-800">
              {p.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
            </div>
            <div className="p-2.5">
              <p className="line-clamp-2 text-xs font-semibold text-slate-900 dark:text-white">
                {p.title}
              </p>
              <p className="mt-1 text-sm font-bold text-teal-800 dark:text-teal-300">
                {(p.priceMinor / 100).toFixed(2)} {p.currency}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {p.seller.name}
                {p.seller.verified ? " · Verified" : ""} · {p.availability}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {items.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
          <p>{unavailable ? t("celeyou.shop_retail_unavailable") : t("celeyou.shop_retail_empty")}</p>
          {unavailable ? (
            <Link href="/celeyou/shop" className="font-semibold text-teal-700">
              {t("celeyou.shop_title")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
