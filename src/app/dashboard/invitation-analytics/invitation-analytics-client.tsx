"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { BarChart3, Users, Eye, TrendingUp } from "lucide-react";
import { PaginatedSection } from "@/components/ui/paginated-section";
import { useLocale } from "@/components/i18n/locale-provider";

interface AnalyticsData {
  summary: {
    totalOrders: number;
    revenue: number;
    templateViews: number;
    inviteOpens: number;
    rsvpRate: number;
    openRate: number;
    checkoutConversion: number;
    checkoutAbandonment: number;
  };
  guestCrm: {
    invited: number;
    opened: number;
    accepted: number;
    declined: number;
    maybe: number;
    checkedIn: number;
    noResponse: number;
  };
  packageBreakdown: Record<string, number>;
  templateBreakdown: Record<string, number>;
  addonBreakdown: Record<string, number>;
}

export function InvitationAnalyticsClient() {
  const { t } = useLocale();
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/invitation-os/analytics")
      .then((r) => r.json())
      .then((d) => { if (d.success) setData(d.data); });
  }, []);

  if (!data) return <p className="text-slate-500 py-12 text-center">{t("dashboard.analytics_loading")}</p>;

  const { summary, guestCrm } = data;
  const packageRows = Object.entries(data.packageBreakdown).map(([name, count]) => ({ name, count }));
  const templateRows = Object.entries(data.templateBreakdown).map(([name, count]) => ({ name, count }));
  const addonRows = Object.entries(data.addonBreakdown).map(([name, count]) => ({ name, count }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-[#0B8A83]" />
          {t("dashboard.analytics_title")}
        </h1>
        <p className="page-subtitle">{t("dashboard.analytics_lede")}</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold">{summary.totalOrders}</p>
            <p className="text-xs text-slate-500">{t("dashboard.analytics_orders")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold text-[#0B8A83]">{formatCurrency(summary.revenue)}</p>
            <p className="text-xs text-slate-500">{t("dashboard.analytics_revenue")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold flex items-center gap-1">
              <Eye className="h-5 w-5 text-[#D4A63A]" />
              {summary.openRate}%
            </p>
            <p className="text-xs text-slate-500">{t("dashboard.analytics_open_rate")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-3xl font-bold flex items-center gap-1">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              {summary.rsvpRate}%
            </p>
            <p className="text-xs text-slate-500">{t("dashboard.analytics_rsvp_rate")}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" /> {t("dashboard.analytics_crm")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-sm">
            {[
              { label: t("dashboard.analytics_invited"), value: guestCrm.invited, color: "text-slate-700" },
              { label: t("dashboard.analytics_opened"), value: guestCrm.opened, color: "text-blue-600" },
              { label: t("dashboard.analytics_accepted"), value: guestCrm.accepted, color: "text-emerald-600" },
              { label: t("dashboard.analytics_declined"), value: guestCrm.declined, color: "text-red-600" },
              { label: t("dashboard.analytics_maybe"), value: guestCrm.maybe, color: "text-amber-600" },
              { label: t("dashboard.analytics_checked_in"), value: guestCrm.checkedIn, color: "text-[#0B8A83]" },
              { label: t("dashboard.analytics_no_response"), value: guestCrm.noResponse, color: "text-slate-400" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border p-3">
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-slate-500 mt-1 whitespace-nowrap">{s.label}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">{t("dashboard.analytics_packages")}</CardTitle></CardHeader>
          <CardContent>
            <PaginatedSection
              items={packageRows}
              limit={10}
              keyFor={(row) => row.name}
              listClassName="space-y-2 text-sm"
              renderItem={(row) => (
                <div className="stack-mobile capitalize min-w-0">
                  <span className="truncate min-w-0">{row.name}</span>
                  <strong className="shrink-0">{row.count}</strong>
                </div>
              )}
              empty={<p className="text-sm text-slate-500">{t("dashboard.analytics_no_packages")}</p>}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{t("dashboard.analytics_templates")}</CardTitle></CardHeader>
          <CardContent>
            <PaginatedSection
              items={templateRows}
              limit={10}
              keyFor={(row) => row.name}
              listClassName="space-y-2 text-sm"
              renderItem={(row) => (
                <div className="stack-mobile min-w-0">
                  <span className="truncate min-w-0">{row.name}</span>
                  <strong className="shrink-0">{row.count}</strong>
                </div>
              )}
              empty={<p className="text-sm text-slate-500">{t("dashboard.analytics_no_templates")}</p>}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{t("dashboard.analytics_addons")}</CardTitle></CardHeader>
          <CardContent>
            <PaginatedSection
              items={addonRows}
              limit={10}
              keyFor={(row) => row.name}
              listClassName="space-y-2 text-sm"
              renderItem={(row) => (
                <div className="stack-mobile min-w-0">
                  <span className="truncate min-w-0">{row.name}</span>
                  <strong className="shrink-0">{row.count}</strong>
                </div>
              )}
              empty={<p className="text-slate-500">{t("dashboard.analytics_no_addons")}</p>}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("dashboard.analytics_funnel")}</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4 text-sm">
          <div><span className="text-slate-500">{t("dashboard.analytics_views")}</span><p className="text-xl font-bold">{summary.templateViews}</p></div>
          <div><span className="text-slate-500">{t("dashboard.analytics_opens")}</span><p className="text-xl font-bold">{summary.inviteOpens}</p></div>
          <div><span className="text-slate-500">{t("dashboard.analytics_abandon")}</span><p className="text-xl font-bold">{summary.checkoutAbandonment}</p></div>
        </CardContent>
      </Card>
    </div>
  );
}
