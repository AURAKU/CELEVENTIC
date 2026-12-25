"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  CREATOR_SELECTABLE_LICENSE_TYPES,
  isCreatorSelectableLicenseType,
  licenseI18nKey,
  type CreatorSelectableLicenseType,
} from "@/lib/creators/licenses";
import { majorToMinor, minorToMajor, quoteCreatorNetEarnings } from "@/lib/creators/pricing";

interface Quote {
  sellingPriceMinor: number;
  currency: string;
  grossMinor: number;
  processorFeeMinor: number;
  taxMinor: number;
  netMinor: number;
  creatorShareBps: number;
  platformShareBps: number;
  creatorMinor: number;
  platformMinor: number;
  commissionPercent: number;
}

function money(minor: number, currency: string) {
  return `${currency} ${minorToMajor(minor, currency)}`;
}

export function PublisherPricingPanel({ templateId }: { templateId: string }) {
  const { t } = useLocale();
  const [licenseType, setLicenseType] = useState<CreatorSelectableLicenseType>("FREE");
  const [priceMajor, setPriceMajor] = useState("0.00");
  const [currency, setCurrency] = useState("GHS");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [promotionsLive, setPromotionsLive] = useState(false);

  useEffect(() => {
    fetch(`/api/creators/templates/${templateId}/pricing`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) return;
        const row = d.data.template;
        setLicenseType(isCreatorSelectableLicenseType(row.licenseType) ? row.licenseType : "FREE");
        setCurrency(row.currency ?? "GHS");
        setPriceMajor(minorToMajor(row.priceMinor ?? 0, row.currency ?? "GHS"));
        setQuote(d.data.quote);
        setPromotionsLive(Boolean(d.data.promotionsLive));
      });
  }, [templateId]);

  const localQuote = useMemo(() => {
    if (licenseType === "FREE") {
      return quoteCreatorNetEarnings({ sellingPriceMinor: 0, currency });
    }
    return quoteCreatorNetEarnings({
      sellingPriceMinor: majorToMinor(priceMajor || 0, currency),
      creatorShareBps: quote?.creatorShareBps,
      currency,
    });
  }, [licenseType, priceMajor, currency, quote?.creatorShareBps]);

  const shown = quote && licenseType !== "FREE" ? { ...localQuote, creatorShareBps: quote.creatorShareBps, platformShareBps: quote.platformShareBps, commissionPercent: quote.commissionPercent } : localQuote;

  async function save() {
    setSaving(true);
    setMessage("");
    const res = await fetch(`/api/creators/templates/${templateId}/pricing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        licenseType,
        priceMajor: licenseType === "FREE" ? 0 : Number(priceMajor || 0),
        currency,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage(data.error || t("creators.price_save_failed"));
      return;
    }
    setQuote(data.data.quote);
    setMessage(t("creators.price_saved_future_only"));
  }

  async function previewPaid() {
    const res = await fetch(`/api/creators/templates/${templateId}/pricing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preview: true, priceMajor: Number(priceMajor || 0), currency }),
    });
    const data = await res.json();
    if (res.ok && data.data?.quote) setQuote(data.data.quote);
  }

  return (
    <Card className="card-glow">
      <CardHeader>
        <CardTitle className="text-base">{t("creators.pricing_title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-500">{t("creators.ip_owner_copy")}</p>
        <p className="text-sm text-slate-500">{t("creators.price_future_only")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>{t("creators.license_type")}</span>
            <select
              className="border rounded-md px-2 py-2 text-sm w-full bg-white"
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as CreatorSelectableLicenseType)}
            >
              {CREATOR_SELECTABLE_LICENSE_TYPES.map((id) => (
                <option key={id} value={id}>
                  {t(licenseI18nKey(id))}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span>{t("creators.selling_price")}</span>
            <Input
              inputMode="decimal"
              value={licenseType === "FREE" ? "0.00" : priceMajor}
              disabled={licenseType === "FREE"}
              onChange={(e) => setPriceMajor(e.target.value)}
              onBlur={previewPaid}
            />
          </label>
        </div>
        {licenseType !== "FREE" ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1 text-sm">
            <p className="font-medium">{t("creators.calculator_title")}</p>
            <p>{t("creators.calculator_selling_price")}: {money(shown.sellingPriceMinor, shown.currency)}</p>
            <p>{t("creators.calculator_commission_pct")}: {shown.commissionPercent}%</p>
            <p>{t("creators.calculator_commission_amount")}: {money(shown.platformMinor, shown.currency)}</p>
            <p>{t("creators.calculator_fees")}: {money(shown.processorFeeMinor, shown.currency)}</p>
            <p>{t("creators.calculator_tax")}: {money(shown.taxMinor, shown.currency)}</p>
            <p className="font-semibold">{t("creators.calculator_net")}: {money(shown.creatorMinor, shown.currency)}</p>
            <p className="text-xs text-slate-500">{t("creators.calculator_fees_honesty")}</p>
            <p className="text-xs text-slate-500">{t("creators.split_explain_gross_net")}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">{t("creators.free_listing_note")}</p>
        )}
        <p className="text-xs text-amber-900 bg-amber-50 rounded-lg p-3">
          {promotionsLive ? t("creators.promotions_live") : t("creators.promotions_not_live")}
        </p>
        <p className="text-xs text-slate-500">{t("creators.celepocket_recs_not_live")}</p>
        {message ? <p className="text-sm text-slate-700">{message}</p> : null}
        <Button type="button" onClick={save} disabled={saving}>
          {t("creators.save_pricing")}
        </Button>
      </CardContent>
    </Card>
  );
}
