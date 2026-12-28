"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Layout, Upload, Wand2, Store, ArrowRight, Palette } from "lucide-react";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { useLocale } from "@/components/i18n/locale-provider";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export default function DesignStudioPage() {
  const { t } = useLocale();
  const { events, eventId, setEventId, loading } = useEventContext();
  const paths = [
    { id: "template", title: t("dashboard.dst_template"), desc: t("dashboard.dst_template_desc"), icon: Layout, href: "/dashboard/design-studio/templates", color: "bg-brand-50 text-brand-700" },
    { id: "ai", title: t("dashboard.dst_intel"), desc: t("dashboard.dst_intel_desc"), icon: Wand2, href: "/dashboard/design-studio/ai", color: "bg-purple-50 text-purple-700" },
    { id: "inspiration", title: t("dashboard.dst_insp"), desc: t("dashboard.dst_insp_desc"), icon: Upload, href: "/dashboard/inspiration", color: "bg-amber-50 text-amber-700" },
    { id: "blank", title: t("dashboard.dst_blank"), desc: t("dashboard.dst_blank_desc"), icon: Palette, href: "/dashboard/design-studio/builder/new", color: "bg-slate-100 text-slate-700" },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <AppFamilyNav family="creative" />
      <div>
        <h1 className="page-heading flex items-center gap-2">
          <Sparkles className="h-7 w-7 text-brand-600" /> {t("dashboard.dst_title")}
        </h1>
        <p className="page-subtitle">
          {t("dashboard.dst_lede")}
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={loading} label={t("dashboard.dst_event")} />
        </CardContent>
      </Card>

      <div className="grid sm:grid-cols-2 gap-4">
        {paths.map((p) => (
          <Link key={p.id} href={eventId ? `${p.href}?eventId=${eventId}` : p.href}>
            <Card className="card-glow hover:shadow-[0_12px_40px_rgba(11,138,131,0.12)] h-full cursor-pointer">
              <CardContent className="p-6">
                <div className={`inline-flex p-3 rounded-xl mb-4 ${p.color}`}>
                  <p.icon className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-lg">{p.title}</h3>
                <p className="text-sm page-subtitle">{p.desc}</p>
                <span className="inline-flex items-center gap-1 text-sm text-brand-600 mt-4 font-medium">
                  {t("dashboard.dst_start")} <ArrowRight className="h-4 w-4" />
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Store className="h-4 w-4" /> {t("dashboard.dst_market")}</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-slate-500 mb-4">{t("dashboard.dst_market_lede")}</p>
            <Button asChild variant="outline"><Link href="/dashboard/design-studio/marketplace">{t("dashboard.dst_browse")}</Link></Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">{t("dashboard.dst_quick")}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/invitations">{t("dashboard.dst_invite")}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/flyers">{t("dashboard.dst_flyer")}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/inspiration">{t("dashboard.dst_engine")}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/design-studio/assets">{t("dashboard.dst_assets")}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/design-studio/generated">{t("dashboard.dst_generated")}</Link></Button>
            <Button asChild size="sm" variant="outline"><Link href="/dashboard/design-studio/creators">{t("creators.nav")}</Link></Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
