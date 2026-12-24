"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/i18n/locale-provider";
import { HelpLink } from "@/components/layout/help-link";
import type { SellerBusinessCategory } from "@/lib/sellers/categories";

interface CategoryRow {
  category: SellerBusinessCategory;
  recordedMinor: number;
  pendingMinor: number;
  availableMinor: number;
  liveMoney: boolean;
  honestyNote: string;
  transactionCount: number;
}

interface Overview {
  currency: string;
  lifetimeRecordedMinor: number;
  pendingMinor: number;
  availableMinor: number;
  withdrawableMinor: number;
  payoutUnavailableReason: string;
  categories: CategoryRow[];
}

function money(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

const CATEGORY_KEYS: Record<SellerBusinessCategory, string> = {
  CREATOR_TEMPLATE: "sellers.category_creator_template",
  VENDOR_SERVICE: "sellers.category_vendor_service",
  MERCHANT_PRODUCT: "sellers.category_merchant_product",
  WHOLESALE: "sellers.category_wholesale",
  SERVICE_BOOKING: "sellers.category_service_booking",
  EVENT_TICKET: "sellers.category_event_ticket",
};

export default function SellerEarningsPage() {
  const { t } = useLocale();
  const [data, setData] = useState<Overview | null>(null);

  useEffect(() => {
    fetch("/api/sellers/earnings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d.data);
      });
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="page-heading">{t("sellers.earnings_title")}</h1>
        <p className="page-subtitle">{t("sellers.earnings_lede")}</p>
        <p className="text-sm text-slate-500 mt-2">{t("sellers.net_share_explain")}</p>
        <p className="text-sm text-slate-500">{t("creators.revenue_separate")}</p>
        <HelpLink href="/guide/celeventic-creators" />
      </div>
      <p className="text-sm rounded-lg bg-amber-50 text-amber-950 p-3">
        {data?.payoutUnavailableReason ?? t("sellers.payouts_unavailable")}
      </p>
      {data ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs">{t("creators.lifetime")}</p>
                <p className="text-xl font-semibold">{money(data.lifetimeRecordedMinor, data.currency)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs">{t("creators.pending")}</p>
                <p className="text-xl font-semibold">{money(data.pendingMinor, data.currency)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs">{t("creators.available")}</p>
                <p className="text-xl font-semibold">{money(data.availableMinor, data.currency)}</p>
              </CardContent>
            </Card>
          </div>
          <p className="text-xs text-slate-500">{t("sellers.not_live_money")}</p>
          {data.categories.map((row) => (
            <Card key={row.category}>
              <CardHeader>
                <CardTitle className="text-base">{t(CATEGORY_KEYS[row.category])}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xl font-semibold">{money(row.recordedMinor, data.currency)}</p>
                <p className="text-sm text-slate-500">{row.honestyNote}</p>
                {!row.liveMoney ? <p className="text-xs">{t("sellers.not_live_money")}</p> : null}
                {row.category === "CREATOR_TEMPLATE" ? (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/dashboard/design-studio/creators/earnings">{t("creators.earnings_title")}</Link>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </>
      ) : (
        <p className="text-sm text-slate-500">{t("common.loading")}</p>
      )}
    </div>
  );
}
