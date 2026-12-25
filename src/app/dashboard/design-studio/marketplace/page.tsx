"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import type { TemplateBlock, TemplateCanvas as CanvasType } from "@/types/template-engine";
import { Heart, ArrowLeft, Check } from "lucide-react";
import { MarketplaceIcon } from "@/components/icons/shell-icon";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "@/components/creators/discovery.module.css";
import { licenseI18nKey, resolveLicenseType } from "@/lib/creators/licenses";

interface MarketplaceTemplate {
  id: string;
  name: string;
  category: string;
  style: string;
  isPremium: boolean;
  price: number;
  licenseType?: string;
  isFeatured: boolean;
  canvas: CanvasType;
  blocks: TemplateBlock[];
  _count: { purchases: number; favorites: number };
}

export default function MarketplacePage() {
  const { t } = useLocale();
  const { page, setPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);
  const [templates, setTemplates] = useState<MarketplaceTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [purchased, setPurchased] = useState<Set<string>>(new Set());

  useEffect(() => {
    const params = appendToParams(new URLSearchParams());
    Promise.all([
      fetch(`/api/design-templates/marketplace?${params}`).then((r) => r.json()),
      fetch("/api/design-templates/favorites?limit=100").then((r) => r.json()),
    ]).then(([market, fav]) => {
      if (market.success) {
        const data = market.data;
        if (Array.isArray(data)) {
          setTemplates(data);
          setTotal(data.length);
          setPages(1);
        } else {
          setTemplates(data.items ?? []);
          setTotal(data.total ?? 0);
          setPages(data.pages ?? 1);
        }
      }
      if (fav.success) {
        const favRows = Array.isArray(fav.data) ? fav.data : fav.data?.items ?? [];
        setFavorites(new Set(favRows.map((f: { templateId: string }) => f.templateId)));
      }
    });
  }, [appendToParams]);

  async function purchase(id: string, isPremium: boolean) {
    const res = await fetch("/api/design-templates/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "purchase", templateId: id }),
    });
    const d = await res.json();
    if (res.ok) {
      setPurchased((prev) => new Set([...prev, id]));
    } else if (res.status === 402 || d.requiresCheckout) {
      window.alert(d.error || t("creators.payouts_unavailable"));
    } else {
      window.alert(d.error || t("common.loading"));
    }
  }

  async function favorite(id: string) {
    const res = await fetch("/api/design-templates/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "favorite", templateId: id }),
    });
    const d = await res.json();
    if (res.ok) {
      setFavorites((prev) => {
        const next = new Set(prev);
        if (d.data.favorited) next.add(id);
        else next.delete(id);
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard/design-studio"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="page-heading flex items-center gap-2">
            <MarketplaceIcon className="h-6 w-6 text-brand-600" /> {t("creators.market_title")}
          </h1>
          <p className="page-subtitle">{t("creators.discover_lede")}</p>
        </div>
      </div>

      <div className={styles.masonry}>
        {templates.map((item) => {
          const owned = purchased.has(item.id) || !item.isPremium;
          const isFav = favorites.has(item.id);
          return (
            <Card key={item.id} className={`card-glow ${styles.tile}`}>
              <div className="bg-mesh p-3 flex justify-center">
                <TemplateCanvas canvas={item.canvas} blocks={item.blocks} scale={0.16} />
              </div>
              <CardContent className="p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold">{item.name}</h3>
                    <p className="text-xs text-slate-500">{item.category} · {item.style}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {item.isPremium ? <Badge variant="secondary">GHS {item.price}</Badge> : <Badge variant="outline">{t("creators.license_free")}</Badge>}
                    <Badge variant="outline">{t(licenseI18nKey(resolveLicenseType({ licenseType: item.licenseType, isPremium: item.isPremium, price: item.price })))}</Badge>
                  </div>
                </div>
                {item.isFeatured && <Badge className="text-xs">{t("landing.home_featured")}</Badge>}
                <p className="text-xs text-slate-500">{item._count.purchases} · {item._count.favorites}</p>
                <div className="flex gap-2 pt-2">
                  <Button size="sm" className="flex-1" onClick={() => purchase(item.id, item.isPremium)} disabled={owned}>
                    {owned ? <><Check className="h-3 w-3" /> {t("creators.use_template")}</> : item.isPremium ? t("creators.buy_license") : t("creators.use_template")}
                  </Button>
                  <Button
                    size="sm"
                    variant={isFav ? "default" : "outline"}
                    onClick={() => favorite(item.id)}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/dashboard/design-studio/builder/${item.id}`}>{t("common.edit")}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <PaginationBar page={page} pages={pages} total={total} limit={PUBLIC_GRID_LIMIT} onPageChange={setPage} />
    </div>
  );
}
