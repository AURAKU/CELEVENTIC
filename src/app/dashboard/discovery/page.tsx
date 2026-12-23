"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Compass } from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination";
import { formatDate } from "@/lib/utils";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";

interface Event {
  id: string;
  slug: string;
  title: string;
  eventType: string;
  city: string | null;
  startDate: string;
  isFeatured: boolean;
}

export default function DiscoveryPage() {
  const { t, locale } = useLocale();
  const { page, setPage, resetPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);
  const [events, setEvents] = useState<Event[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [city, setCity] = useState("Accra");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = appendToParams(new URLSearchParams({ city, country: "GH" }));
    const res = await fetch(`/api/discovery?${params}`);
    const d = await res.json();
    if (d.success) {
      setEvents(d.data.events ?? d.data.items ?? []);
      setTotal(d.data.total ?? 0);
      setPages(d.data.pages ?? 1);
    }
    setLoading(false);
  }, [appendToParams, city]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    resetPage();
  }, [city, resetPage]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.disc_title")}</h1>
        <p className="page-subtitle">{t("dashboard.disc_lede")}</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {["Accra", "Kumasi", "Takoradi", "Tamale"].map((c) => (
          <button
            key={c}
            onClick={() => setCity(c)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${city === c ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-brand-50"}`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-slate-500 text-center py-12">{t("dashboard.disc_loading")}</p>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500 flex flex-col items-center gap-2">
            <Compass className="h-8 w-8 text-brand-300" />
            {t("dashboard.disc_empty", { city })}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {events.map((event) => (
              <Link key={event.id} href={`/e/${event.slug}`} className="block group">
                <Card className="hover:shadow-md transition-shadow h-full group-hover:border-brand-300">
                  <div className="h-32 bg-gradient-to-br from-teal-100 to-gold-100 rounded-t-xl" />
                  <CardContent className="p-4">
                    <div className="flex gap-2 mb-2">
                      <Badge variant="outline">{localizeEventTypeLabel(event.eventType, event.eventType.replace(/_/g, " "), t)}</Badge>
                      {event.isFeatured && <Badge variant="secondary">{t("dashboard.disc_featured")}</Badge>}
                    </div>
                    <p className="font-semibold group-hover:text-brand-700">{event.title}</p>
                    <p className="text-sm page-subtitle">{formatDate(event.startDate, undefined, locale)} · {event.city}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <PaginationBar page={page} pages={pages} total={total} limit={PUBLIC_GRID_LIMIT} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
