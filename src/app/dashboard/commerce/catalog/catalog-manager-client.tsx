"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CatalogManagerClient() {
  const [title, setTitle] = useState("");
  const [priceGhs, setPriceGhs] = useState("10");
  const [qty, setQty] = useState("5");
  const [category, setCategory] = useState("General");
  const [imageUrl, setImageUrl] = useState("");
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      setStatus(d.error || "Create failed");
      return;
    }
    setStatus(`Created ${d.data.skuCode}`);
    setTitle("");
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
    setStatus(res.ok ? `Published · ${d.data.status}` : d.error);
    await load();
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <Label>Product title</Label>
        <Input className="min-h-[44px]" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Price (GHS)</Label>
            <Input className="min-h-[44px]" value={priceGhs} onChange={(e) => setPriceGhs(e.target.value)} />
          </div>
          <div>
            <Label>Initial qty</Label>
            <Input className="min-h-[44px]" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
        </div>
        <Label>Category</Label>
        <Input className="min-h-[44px]" value={category} onChange={(e) => setCategory(e.target.value)} />
        <Label>Image URL (from upload)</Label>
        <Input className="min-h-[44px]" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        <Button className="min-h-[44px] w-full" disabled={busy || title.length < 2} onClick={() => void create()}>
          Create draft product
        </Button>
      </section>
      <ul className="space-y-2">
        {items.map((p) => (
          <li key={String(p.id)} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p className="font-semibold text-sm">{String(p.title)}</p>
            <p className="text-xs text-slate-500">{String(p.status)}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => void publish(String(p.id))}>
                Publish
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href={`/shop/products/${String(p.id)}`}>Preview</Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/dashboard/commerce/store">Storefront settings</Link>
      </Button>
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
