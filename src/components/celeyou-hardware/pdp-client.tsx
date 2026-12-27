"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeHardwareProductField } from "@/lib/celeyou-hardware/product-copy";
import { HardwareProductMark } from "./product-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Profile = { id: string; displayName: string; slug?: string; publicSlug?: string };

export function CeleYouHardwarePdpClient({ slug }: { slug: string }) {
  const { t } = useLocale();
  const { data: session } = useSession();
  const [data, setData] = useState<{
    product: {
      id: string;
      name: string;
      description: string;
      specs: string[];
      compatibility: string[];
      finishes: Array<{ id: string; name: string }>;
      retailPriceMinor: number;
      availability: string;
      warrantyMonths: number;
      photoUrls: string[];
      advertisedCapabilities: string[];
      personalizationRequired: boolean;
      videoUrl: string | null;
      spin360Url: string | null;
    };
    related: Array<{ slug: string; name: string }>;
    artwork?: { widthMm: number; heightMm: number; bleedMm: number; safeMarginMm: number };
  } | null>(null);
  const [finishId, setFinishId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [giftEmail, setGiftEmail] = useState("");
  const [profileMode, setProfileMode] = useState<"existing" | "assign_after" | "gift">("assign_after");
  const [digitalCardId, setDigitalCardId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setData(null);
    setSaved(false);
    setMessage(null);
    fetch(`/api/celeyou/hardware/catalogue/${encodeURIComponent(slug)}`)
      .then((res) => res.json())
      .then((payload) => {
        if (!payload.success) throw new Error(payload.error || "Not found");
        setData(payload.data);
        setFinishId(payload.data.product.finishes[0]?.id ?? "");
      })
      .catch((err: unknown) => setMessage(err instanceof Error ? err.message : "Not found"));
  }, [slug]);

  useEffect(() => {
    const productId = data?.product.id;
    if (!productId) return;
    fetch("/api/celeyou/hardware/saved")
      .then((res) => res.json())
      .then((payload) => {
        if (payload.success) setSaved((payload.data.saved ?? []).includes(productId));
      })
      .catch(() => undefined);
  }, [data?.product.id]);

  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/digital-business-cards?page=1")
      .then((res) => res.json())
      .then((payload) => {
        if (Array.isArray(payload.data)) setProfiles(payload.data);
      })
      .catch(() => undefined);
  }, [session?.user]);

  async function upload(purpose: "portrait" | "logo", file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    form.set("purpose", purpose === "logo" ? "logo" : "portrait");
    const res = await fetch("/api/digital-business-cards/avatar", { method: "POST", body: form });
    const payload = await res.json();
    if (!payload.success) {
      setMessage(payload.error || "Upload failed");
      return;
    }
    if (purpose === "logo") setLogoUrl(payload.data.url);
    else setPhotoUrl(payload.data.url);
  }

  async function add() {
    if (!data) return;
    const personalization = data.product.personalizationRequired
      ? {
          profileMode,
          digitalCardId: profileMode === "existing" ? digitalCardId : null,
          displayName,
          title,
          company,
          photoUrl,
          logoUrl,
          finishId,
          cardholderName: cardholderName || displayName,
          giftRecipientEmail: profileMode === "gift" ? giftEmail || null : null,
          corporateRows: [],
        }
      : null;
    const res = await fetch("/api/celeyou/hardware/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: data.product.id,
        quantity: 1,
        finishId,
        personalization,
      }),
    });
    const payload = await res.json();
    setMessage(payload.success ? t("celeyou.shop_cart") : payload.error);
  }

  async function save() {
    if (!data) return;
    const res = await fetch("/api/celeyou/hardware/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: data.product.id }),
    });
    const payload = await res.json();
    if (payload.success) {
      const nextSaved = (payload.data.saved ?? []).includes(data.product.id);
      setSaved(nextSaved);
      setMessage(nextSaved ? t("celeyou.save_item_saved") : t("celeyou.save_item"));
      return;
    }
    setMessage(payload.error);
  }

  if (!data) return <p className="p-8 text-sm text-slate-600">{message ?? "…"}</p>;
  const product = data.product;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-2">
      <div>
        <HardwareProductMark
          photoUrl={photoUrl || product.photoUrls[0]}
          name={localizeHardwareProductField(product.id, "name", product.name, t)}
        />
        {product.photoUrls.length === 0 && !photoUrl ? (
          <p className="mt-2 text-xs text-slate-500">{t("celeyou.shop_photo_pending")}</p>
        ) : null}
        {product.videoUrl ? (
          <video className="mt-4 w-full rounded-2xl" controls src={product.videoUrl} />
        ) : null}
        {product.spin360Url ? (
          <p className="mt-2 text-xs text-slate-500">360°: {product.spin360Url}</p>
        ) : null}
        {product.personalizationRequired ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border p-3">
              <p className="text-xs font-semibold uppercase">{t("celeyou.studio_preview_front")}</p>
              <p className="mt-2 font-semibold">
                {cardholderName || displayName || localizeHardwareProductField(product.id, "name", product.name, t)}
              </p>
              <p className="text-sm text-slate-600">{title}</p>
              <p className="text-sm text-slate-600">{company}</p>
            </div>
            <div className="rounded-2xl border p-3">
              <p className="text-xs font-semibold uppercase">{t("celeyou.studio_preview_back")}</p>
              <p className="mt-2 text-sm">QR · NFC /n/…</p>
              <p className="text-xs text-slate-500">{t("celeyou.studio_artwork_size")}</p>
            </div>
          </div>
        ) : null}
      </div>
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold">
          {localizeHardwareProductField(product.id, "name", product.name, t)}
        </h1>
        <p className="text-slate-600">
          {localizeHardwareProductField(product.id, "description", product.description, t)}
        </p>
        <p className="text-lg font-semibold text-[#0B8A83]">
          {t("celeyou.shop_from", { amount: (product.retailPriceMinor / 100).toFixed(2) })}
        </p>
        <p className="text-sm uppercase tracking-wide">{t(`celeyou.avail_${product.availability}`)}</p>
        <p className="text-sm">{t("celeyou.pdp_warranty", { months: product.warrantyMonths })}</p>
        <p className="text-xs text-slate-500">{t("celeyou.pdp_delivery")}</p>
        <p className="text-xs text-slate-500">{t("celeyou.policy_before")}</p>
        <div>
          <h2 className="font-semibold">{t("celeyou.pdp_specs")}</h2>
          <ul className="list-disc pl-5 text-sm">
            {product.specs.map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-semibold">{t("celeyou.pdp_compat")}</h2>
          <ul className="list-disc pl-5 text-sm">
            {product.compatibility.map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ul>
        </div>
        <ul className="list-disc pl-5 text-sm">
          {product.advertisedCapabilities.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
        {product.finishes.length ? (
          <label className="block text-sm">
            {t("celeyou.studio_finish")}
            <select
              className="mt-1 min-h-11 w-full rounded-xl border px-3"
              value={finishId}
              onChange={(e) => setFinishId(e.target.value)}
            >
              {product.finishes.map((finish) => (
                <option key={finish.id} value={finish.id}>
                  {finish.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {product.personalizationRequired ? (
          <section className="space-y-2 rounded-2xl border p-4">
            <h2 className="font-semibold">{t("celeyou.studio_title")}</h2>
            <Label>{t("celeyou.studio_existing")}</Label>
            <select
              className="min-h-11 w-full rounded-xl border px-3"
              value={profileMode}
              onChange={(e) => setProfileMode(e.target.value as "existing" | "assign_after" | "gift")}
            >
              <option value="assign_after">{t("celeyou.studio_later")}</option>
              <option value="existing">{t("celeyou.studio_existing")}</option>
              <option value="gift">{t("celeyou.studio_gift")}</option>
            </select>
            {profileMode === "existing" ? (
              <select
                className="min-h-11 w-full rounded-xl border px-3"
                value={digitalCardId ?? ""}
                onChange={(e) => setDigitalCardId(e.target.value || null)}
              >
                <option value="">{t("celeyou.studio_existing")}</option>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.displayName}
                  </option>
                ))}
              </select>
            ) : null}
            {profileMode === "gift" ? (
              <Input
                value={giftEmail}
                onChange={(e) => setGiftEmail(e.target.value)}
                placeholder={t("celeyou.studio_gift")}
              />
            ) : null}
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t("celeyou.studio_display_name")}
            />
            <Input
              value={cardholderName}
              onChange={(e) => setCardholderName(e.target.value)}
              placeholder={t("celeyou.studio_cardholder")}
            />
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("celeyou.studio_title_field")} />
            <Input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder={t("celeyou.studio_company")}
            />
            {session?.user ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-sm">
                  {t("celeyou.studio_photo")}
                  <input
                    className="mt-1 block w-full text-sm"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void upload("portrait", e.target.files?.[0])}
                  />
                </label>
                <label className="text-sm">
                  {t("celeyou.studio_logo")}
                  <input
                    className="mt-1 block w-full text-sm"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void upload("logo", e.target.files?.[0])}
                  />
                </label>
              </div>
            ) : null}
            <p className="text-xs text-slate-500">{t("celeyou.studio_approve")}</p>
            <p className="text-xs text-slate-500">{t("celeyou.studio_artwork_size")}</p>
          </section>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => void add()}
            disabled={product.availability === "out_of_stock" || product.availability === "discontinued"}
          >
            {t("celeyou.pdp_add")}
          </Button>
          <Button type="button" variant="outline" onClick={() => void save()}>
            {saved ? t("celeyou.save_item_saved") : t("celeyou.save_item")}
          </Button>
          <Link href="/celeyou/shop/saved" className="self-center text-sm font-semibold text-[#0B8A83]">
            {t("celeyou.shop_saved_open")}
          </Link>
        </div>
        {message ? <p className="text-sm">{message}</p> : null}
        <div>
          <h2 className="font-semibold">{t("celeyou.pdp_related")}</h2>
          <ul className="text-sm">
            {data.related.map((row) => (
              <li key={row.slug}>
                <Link className="text-[#0B8A83]" href={`/celeyou/shop/${row.slug}`}>
                  {localizeHardwareProductField(row.slug, "name", row.name, t)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
