"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";

export function MerchantStoreClient() {
  const { t } = useLocale();
  const [merchant, setMerchant] = useState<Record<string, unknown> | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [merchantKind, setMerchantKind] = useState<"INDIVIDUAL" | "BUSINESS">("INDIVIDUAL");
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/commerce/merchants/me");
    const d = await res.json();
    if (res.ok && d.data) {
      setMerchant(d.data);
      setDisplayName(d.data.displayName || "");
      const sf = d.data.storefront;
      if (sf) {
        setName(sf.name || "");
        setTagline(sf.tagline || "");
        setDescription(sf.description || "");
        setCategory(sf.category || "");
        setLogoUrl(sf.logoUrl || "");
        setBannerUrl(sf.bannerUrl || "");
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function register() {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/commerce/merchants/me", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, merchantKind, linkExistingVendor: true }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.mkt_reg_failed"));
      return;
    }
    setStatus(t("dashboard.mkt_registered"));
    await load();
  }

  async function saveStore(publish: boolean) {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/commerce/storefronts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        tagline: tagline || undefined,
        description: description || undefined,
        category: category || undefined,
        logoUrl: logoUrl || null,
        bannerUrl: bannerUrl || null,
        contactPrefs: { celeMePath: "/dashboard/messages" },
        publish,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      setStatus(d.error || t("dashboard.mkt_save_failed"));
      return;
    }
    setStatus(publish ? t("dashboard.mkt_published") : t("dashboard.mkt_draft_saved"));
    await load();
  }

  const storefront = merchant?.storefront as { slug?: string; publishStatus?: string } | undefined;

  return (
    <div className="space-y-4">
      {!merchant ? (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold">{t("dashboard.mkt_become")}</p>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_display_name")}</Label>
            <Input className="min-h-[44px]" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <select
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            value={merchantKind}
            onChange={(e) => setMerchantKind(e.target.value as "INDIVIDUAL" | "BUSINESS")}
          >
            <option value="INDIVIDUAL">{t("dashboard.mkt_individual")}</option>
            <option value="BUSINESS">{t("dashboard.mkt_business")}</option>
          </select>
          <Button className="min-h-[44px] w-full" disabled={busy || displayName.length < 2} onClick={() => void register()}>
            {t("dashboard.mkt_register")}
          </Button>
        </section>
      ) : (
        <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">{String(merchant.displayName)}</p>
            <Badge variant="outline">{String(merchant.verificationStatus)}</Badge>
          </div>
          <p className="text-xs text-slate-500">
            {t("dashboard.mkt_verify_note")}
          </p>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_store_name")}</Label>
            <Input className="min-h-[44px]" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_tagline")}</Label>
            <Input className="min-h-[44px]" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_description")}</Label>
            <textarea
              className="min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_category")}</Label>
            <Input className="min-h-[44px]" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_logo_url")}</Label>
            <Input className="min-h-[44px]" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" />
          </div>
          <div className="space-y-1.5">
            <Label>{t("dashboard.mkt_banner_url")}</Label>
            <Input className="min-h-[44px]" value={bannerUrl} onChange={(e) => setBannerUrl(e.target.value)} placeholder="https://…" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="min-h-[44px]" disabled={busy || name.length < 2} onClick={() => void saveStore(false)}>
              {t("dashboard.mkt_save_draft")}
            </Button>
            <Button className="min-h-[44px]" disabled={busy || name.length < 2} onClick={() => void saveStore(true)}>
              {t("dashboard.mkt_publish_store")}
            </Button>
          </div>
          {storefront?.slug ? (
            <Button asChild variant="outline" className="min-h-[44px] w-full">
              <Link href={`/store/${storefront.slug}`}>
                {t("dashboard.mkt_open_public", { status: storefront.publishStatus ?? "" })}
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="ghost" className="min-h-[44px] w-full">
            <Link href="/dashboard/messages">{t("dashboard.mkt_inbox")}</Link>
          </Button>
        </section>
      )}
      {status ? <p className="text-sm text-slate-600">{status}</p> : null}
    </div>
  );
}
