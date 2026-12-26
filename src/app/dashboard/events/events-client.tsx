"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PaginationBar } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";
import { EVENT_TYPES } from "@/lib/constants";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventStatus, localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";
import { CelePocketContextDock } from "@/components/celepocket/celepocket-context-dock";

interface EventRow {
  id: string;
  title: string;
  eventType: string;
  status: string;
  startDate: string;
  venueName: string | null;
  _count?: { guests: number; tickets: number; invitations: number };
}

export function EventsClient() {
  const { t } = useLocale();
  const { page, setPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const typeLabel = (type: string) =>
    localizeEventTypeLabel(type, EVENT_TYPES.find((item) => item.value === type)?.label ?? type, t);

  const load = useCallback(async () => {
    setLoading(true);
    const params = appendToParams(new URLSearchParams());
    const res = await fetch(`/api/events?${params}`);
    const d = await res.json();
    if (d.success) {
      setEvents(d.data.items ?? []);
      setTotal(d.data.total ?? 0);
      setPages(d.data.pages ?? 1);
    }
    setLoading(false);
  }, [appendToParams]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("dashboard.events_title")}</h1>
        <Button asChild>
          <Link href="/dashboard/events/create">
            <Plus className="h-4 w-4" /> {t("dashboard.events_create")}
          </Link>
        </Button>
      </div>

      {loading ? (
        <p className="text-slate-500">{t("dashboard.events_loading")}</p>
      ) : events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={t("dashboard.events_empty_title")}
          description={t("dashboard.events_empty_lede")}
          actionLabel={t("dashboard.events_create")}
          actionHref="/dashboard/events/create"
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {events.map((event) => (
              <Link key={event.id} href={`/dashboard/events/${event.id}`}>
                <Card className="hover:shadow-md hover:border-brand-300 transition-all h-full">
                  <CardContent className="p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                      <Badge variant="outline" className="shrink-0 whitespace-nowrap">{typeLabel(event.eventType)}</Badge>
                      <Badge variant={event.status === "PUBLISHED" ? "success" : "warning"} className="shrink-0 whitespace-nowrap">{localizeEventStatus(event.status, t)}</Badge>
                    </div>
                    <h3 className="font-semibold text-lg">{event.title}</h3>
                    <p className="text-sm page-subtitle">{formatDate(event.startDate)}</p>
                    {event.venueName && <p className="text-sm text-slate-400 mt-1">{event.venueName}</p>}
                    <div className="flex gap-4 mt-4 text-xs text-slate-500">
                      <span>{t("dashboard.events_guests", { n: event._count?.guests ?? 0 })}</span>
                      <span>{t("dashboard.events_tickets", { n: event._count?.tickets ?? 0 })}</span>
                      <span>{t("dashboard.events_invites", { n: event._count?.invitations ?? 0 })}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <PaginationBar
            page={page}
            pages={pages}
            total={total}
            limit={PUBLIC_GRID_LIMIT}
            onPageChange={setPage}
          />
        </>
      )}
      <CelePocketContextDock product="events" contextLabel="Events" />
    </div>
  );
}
