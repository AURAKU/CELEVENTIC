"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { useLocale } from "@/components/i18n/locale-provider";

type Product = {
  id: string;
  title: string;
  status: string;
  media?: Array<{ id: string; url: string; sortOrder: number; isPrimary: boolean }>;
  primaryImageUrl?: string | null;
};

export function CatalogManagerClient() {
  const { t } = useLocale();
  const [title, setTitle] = useState("");
  const [priceGhs, setPriceGhs] = useState("10");
  const [qty, setQty] = useState("5");
  const [category, setCategory] = useState("General");
  const [imageUrl, setImageUrl] = useState("");
  const [items, setItems] = useState<Product[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mediaProductId, setMediaProductId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/commerce/products?scope=mine");
    const d = await res.json();
    if (d.success) setItems(d.data.items ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    setBusy(true);
    setStatus(null);
    const basePriceMinor = Math.round(Number(priceGhs) * 100);
    const res = await fetch("/api/commerce/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category,
        basePriceMinor,
        primaryImageUrl: imageUrl || undefined,
        mediaUrls: imageUrl ? [imageUrl] : undefined,
        variant: { initialQty: Number(qty) || 0, title: "Default" },
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.mkt_create_failed"));
      return;
    }
    setStatus(t("dashboard.mkt_created", { sku: d.data.skuCode }));
    setTitle("");
    setImageUrl("");
    await load();
  }

  async function publish(id: string) {
    setBusy(true);
    const res = await fetch(`/api/commerce/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "publish" }),
    });
    const d = await res.json();
    setBusy(false);
    setStatus(res.ok ? t("dashboard.mkt_published_status", { status: d.data.status }) : d.error);
    await load();
  }

  async function attachMedia(productId: string, url: string) {
    setBusy(true);
    const res = await fetch(`/api/commerce/products/${productId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, kind: "IMAGE" }),
    });
    const d = await res.json();
    setBusy(false);
    setStatus(res.ok ? t("dashboard.mkt_image_attached") : d.error);
    await load();
  }

  async function moveMedia(productId: string, media: Product["media"], from: number, to: number) {
    if (!media || to < 0 || to >= media.length) return;
    const ordered = [...media].sort((a, b) => a.sortOrder - b.sortOrder);
    const [item] = ordered.splice(from, 1);
    if (!item) return;
    ordered.splice(to, 0, item);
    setBusy(true);
    const res = await fetch(`/api/commerce/products/${productId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder",
        orderedMediaIds: ordered.map((m) => m.id),
      }),
    });
    const d = await res.json();
    setBusy(false);
    setStatus(res.ok ? t("dashboard.mkt_media_reordered") : d.error);
    await load();
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>{t("dashboard.mkt_product_title")}</Label>
        <Input className="min-h-[44px]" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{t("dashboard.mkt_price_ghs")}</Label>
            <Input className="min-h-[44px]" value={priceGhs} onChange={(e) => setPriceGhs(e.target.value)} />
          </div>
          <div>
            <Label>{t("dashboard.mkt_initial_qty")}</Label>
            <Input className="min-h-[44px]" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
        </div>
        <Label>{t("dashboard.mkt_category")}</Label>
        <Input className="min-h-[44px]" value={category} onChange={(e) => setCategory(e.target.value)} />
        <ImageUploadCropper
          label={t("dashboard.mkt_primary_image")}
          hint={t("dashboard.mkt_primary_hint")}
          defaultAspect="1:1"
          allowedAspects={["1:1", "4:5", "free"]}
          uploadEndpoint="/api/invitations/upload"
          previewUrl={imageUrl || null}
          onClear={() => setImageUrl("")}
          onUploaded={(r) => setImageUrl(r.url)}
          onError={(m) => setStatus(m)}
        />
        <Button className="min-h-[44px] w-full" disabled={busy || title.length < 2} onClick={() => void create()}>
          {t("dashboard.mkt_create_draft")}
        </Button>
      </section>

      <ul className="space-y-2">
        {items.map((p) => {
          const media = [...(p.media ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
          return (
            <li key={p.id} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-sm font-semibold">{p.title}</p>
              <p className="text-xs text-slate-500">{p.status}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" disabled={busy} onClick={() => void publish(p.id)}>
                  {t("dashboard.mkt_publish")}
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/shop/products/${p.id}`}>{t("dashboard.mkt_preview")}</Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setMediaProductId(mediaProductId === p.id ? null : p.id)}
                >
                  {t("dashboard.mkt_media")}
                </Button>
              </div>
              {mediaProductId === p.id ? (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <ImageUploadCropper
                    label={t("dashboard.mkt_add_image")}
                    defaultAspect="1:1"
                    allowedAspects={["1:1", "4:5", "16:9", "free"]}
                    uploadEndpoint="/api/invitations/upload"
                    onUploaded={(r) => void attachMedia(p.id, r.url)}
                    onError={(m) => setStatus(m)}
                  />
                  <div className="flex flex-wrap gap-2">
                    {media.map((m, idx) => (
                      <div key={m.id} className="w-20 space-y-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt="" className="h-16 w-16 rounded-md object-cover" />
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-1 text-[10px]"
                            disabled={busy || idx === 0}
                            onClick={() => void moveMedia(p.id, media, idx, idx - 1)}
                          >
                            ↑
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-1 text-[10px]"
                            disabled={busy || idx === media.length - 1}
                            onClick={() => void moveMedia(p.id, media, idx, idx + 1)}
                          >
                            ↓
                          </Button>
                        </div>
                        {m.isPrimary || idx === 0 ? (
                          <p className="text-[9px] font-semibold text-teal-700">{t("dashboard.mkt_primary")}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/commerce/store">{t("dashboard.mkt_storefront_settings")}</Link>
      </Button>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
