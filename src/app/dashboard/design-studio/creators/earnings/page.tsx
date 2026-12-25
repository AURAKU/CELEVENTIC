"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";

interface Earnings {
  currency: string;
  lifetimeMinor: number;
  pendingMinor: number;
  availableMinor: number;
  reservedMinor: number;
  withdrawableMinor: number;
  payoutUnavailableReason: string;
  sales: Array<{
    id: string;
    templateId: string;
    licenseType: string;
    grossMinor: number;
    creatorMinor: number;
    status: string;
    createdAt: string;
  }>;
}

function money(minor: number, currency: string) {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

export default function CreatorEarningsPage() {
  const { t } = useLocale();
  const [data, setData] = useState<Earnings | null>(null);

  useEffect(() => {
    fetch("/api/creators/earnings")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d.data);
      });
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="page-heading">{t("creators.earnings_title")}</h1>
        <p className="page-subtitle">{t("creators.no_fake_stats")}</p>
        <p className="text-sm text-slate-500 mt-2">{t("creators.split_explain_gross_net")}</p>
        <p className="text-sm text-slate-500">{t("creators.revenue_separate")}</p>
      </div>
      <p className="text-sm rounded-lg bg-amber-50 text-amber-950 p-3">
        {data?.payoutUnavailableReason ?? t("creators.payouts_unavailable")}
      </p>
      {data ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Card><CardContent className="p-4"><p className="text-xs">{t("creators.lifetime")}</p><p className="text-xl font-semibold">{money(data.lifetimeMinor, data.currency)}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs">{t("creators.pending")}</p><p className="text-xl font-semibold">{money(data.pendingMinor, data.currency)}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs">{t("creators.available")}</p><p className="text-xl font-semibold">{money(data.availableMinor, data.currency)}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs">{t("creators.withdrawable")}</p><p className="text-xl font-semibold">{money(data.withdrawableMinor, data.currency)}</p></CardContent></Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("creators.commission")}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.sales.length === 0 ? (
                <p className="text-sm text-slate-500">{t("creators.no_fake_stats")}</p>
              ) : (
                data.sales.map((sale) => (
                  <div key={sale.id} className="flex justify-between text-sm border-b border-slate-100 py-2">
                    <span>{sale.licenseType} · {sale.status}</span>
                    <span>{t("creators.gross")} {money(sale.grossMinor, data.currency)} · {money(sale.creatorMinor, data.currency)}</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <p className="text-sm text-slate-500">{t("common.loading")}</p>
      )}
    </div>
  );
}
