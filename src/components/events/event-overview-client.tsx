"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard, Heart, Mail, Users, Armchair, Clock, Store, Gift, QrCode, Image, Sparkles,
  MessageSquare, Wallet, Flower2, Video, Archive, Cake, Ticket, Palette, Presentation,
  UserPlus, Calendar, BarChart3, Music, Layers, Mic, BadgeCheck, Star, Tent, Map, BookOpen, Lock,
} from "lucide-react";
import { useEventWorkspace, setActiveEventId } from "@/hooks/use-event-workspace";
import { EventInfoEditor } from "@/components/events/event-info-editor";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel, localizeEventStatus } from "@/lib/guest-search/guest-ops-i18n";
import { localizeWorkspaceLabel } from "@/lib/dashboard/organizer-chrome-i18n";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Heart, Mail, Users, Armchair, Clock, Store, Gift, QrCode, Image, Sparkles,
  MessageSquare, Wallet, UsersRound: Users, Flower2, Video, Archive, Cake, Ticket, Palette,
  Presentation, UserPlus, Calendar, BarChart3, Music, Layers, Mic, BadgeCheck, Star, Tent, Map,
  BookOpen,
};

interface EventOverviewClientProps {
  eventId: string;
  title: string;
  hostName: string;
  eventType: string;
  status: string;
  startDate: string;
  endDate?: string | null;
  description?: string | null;
  venueName?: string | null;
  landmark?: string | null;
  mapsLink?: string | null;
  contactPhone?: string | null;
  dressCode?: string | null;
  expectedGuests?: number | null;
  rsvpDeadline?: string | null;
  city?: string | null;
  isPublic?: boolean;
  publicBillboardOverride?: string | null;
  children?: React.ReactNode;
}

export function EventOverviewClient({
  eventId,
  title,
  hostName,
  eventType,
  status,
  startDate,
  endDate,
  description,
  venueName,
  landmark,
  mapsLink,
  contactPhone,
  dressCode,
  expectedGuests,
  rsvpDeadline,
  city,
  isPublic = false,
  publicBillboardOverride = null,
  children,
}: EventOverviewClientProps) {
  const { t, locale } = useLocale();
  const { workspace, loading } = useEventWorkspace(eventId);
  const dateLocale = locale === "fr" ? "fr-FR" : locale === "zh" ? "zh-CN" : "en-GB";

  useEffect(() => {
    setActiveEventId(eventId);
  }, [eventId]);

  const hostLabel = localizeWorkspaceLabel(workspace?.terminology?.host ?? "Host", t);
  const guestsLabel = localizeWorkspaceLabel(workspace?.terminology?.guests ?? "Guests", t);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">Celeventic</p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="outline">{localizeEventTypeLabel(workspace?.eventType ?? eventType, (workspace?.eventType ?? eventType).replace(/_/g, " "), t)}</Badge>
            <Badge variant={status === "PUBLISHED" || status === "LIVE" ? "success" : status === "DRAFT" ? "warning" : "outline"}>{localizeEventStatus(status, t)}</Badge>
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{title}</h1>
          <p className="text-slate-500 mt-1">
            {hostLabel}: {hostName}
          </p>
          {workspace && (
            <p className="text-sm text-brand-600 mt-1">{t("dashboard.evt_modules", { n: workspace.navigation.length })}</p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {(workspace?.navigation ?? []).map((action) => {
            const Icon = ICON_MAP[action.icon] ?? LayoutDashboard;
            return (
              <Button
                key={action.id}
                variant="outline"
                className={`h-auto py-4 flex-col gap-2 relative ${action.isLocked ? "opacity-60" : ""}`}
                asChild={!action.isLocked}
                disabled={action.isLocked}
              >
                {action.isLocked ? (
                  <div className="flex flex-col items-center gap-2 w-full">
                    <Icon className="h-5 w-5" />
                    <span className="text-center text-sm">{localizeWorkspaceLabel(action.label, t)}</span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Lock className="h-3 w-3" />
                      {action.requiredPlan ?? t("dashboard.ws_upgrade")}
                    </span>
                  </div>
                ) : (
                  <Link href={action.href}>
                    <Icon className="h-5 w-5" />
                    {localizeWorkspaceLabel(action.label, t)}
                  </Link>
                )}
              </Button>
            );
          })}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{localizeWorkspaceLabel(workspace?.terminology?.overview ?? "Event Details", t)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-slate-500">{t("dashboard.evt_date")}</span><span>{new Date(startDate).toLocaleDateString(dateLocale)}</span></div>
              {venueName && <div className="flex justify-between"><span className="text-slate-500">{t("dashboard.evt_venue")}</span><span>{venueName}</span></div>}
              {rsvpDeadline && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{t("dashboard.evt_rsvp_deadline")}</span>
                  <span>{new Date(rsvpDeadline).toLocaleString(dateLocale)}</span>
                </div>
              )}
              {expectedGuests && <div className="flex justify-between"><span className="text-slate-500">{t("dashboard.evt_expected", { guests: guestsLabel })}</span><span>{expectedGuests}</span></div>}
              {description && (
                <p className="text-slate-600 pt-1 border-t border-slate-100 whitespace-pre-wrap">{description}</p>
              )}
            </div>
            <BillboardAnnounceControl
              eventId={eventId}
              initialPublic={isPublic}
              override={publicBillboardOverride}
            />
            <EventInfoEditor
              eventId={eventId}
              initial={{
                title,
                hostName,
                description,
                venueName,
                landmark,
                mapsLink,
                contactPhone,
                dressCode,
                expectedGuests,
                startDate,
                endDate,
                rsvpDeadline,
                city,
              }}
            />
          </CardContent>
        </Card>
        {children}
      </div>
    </div>
  );
}

function BillboardAnnounceControl({
  eventId,
  initialPublic,
  override,
}: {
  eventId: string;
  initialPublic: boolean;
  override?: string | null;
}) {
  const { t } = useLocale();
  const [announced, setAnnounced] = useState(initialPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggle(next: boolean) {
    setAnnounced(next);
    setSaving(true);
    setError("");
    const res = await fetch(`/api/events/${eventId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: next }),
    });
    setSaving(false);
    if (!res.ok) {
      setAnnounced(!next);
      const data = await res.json().catch(() => ({}));
      setError(data.error || t("dashboard.evt_billboard_fail"));
    }
  }

  const adminNote =
    override === "FORCE_PRIVATE"
      ? t("dashboard.evt_billboard_force_private")
      : override === "FORCE_PUBLIC"
        ? t("dashboard.evt_billboard_force_public")
        : t("dashboard.evt_billboard_note");

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{t("dashboard.evt_billboard")}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{adminNote}</p>
        </div>
        <Switch
          checked={announced}
          disabled={saving}
          onCheckedChange={(next) => void toggle(next)}
          aria-label={t("dashboard.evt_billboard")}
        />
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
