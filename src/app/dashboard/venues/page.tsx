"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapPin, Users } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";

interface Venue {
  id: string;
  name: string;
  capacity: number;
  location: string;
  priceFrom: string;
  priceTo: string | null;
  mapsLink: string | null;
}

export default function VenuesPage() {
  const { t } = useLocale();
  const { page, setPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [bookingVenue, setBookingVenue] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    const params = appendToParams(new URLSearchParams());
    fetch(`/api/venues?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setVenues(d.data.items ?? []);
          setTotal(d.data.total ?? 0);
          setPages(d.data.pages ?? 1);
        }
      });
  }, [appendToParams]);

  useEffect(() => { load(); }, [load]);

  async function requestBooking(venueId: string) {
    if (!eventDate) {
      setError(t("dashboard.venues_need_date"));
      return;
    }
    setError("");
    setMessage("");
    setLoading(true);
    const res = await fetch("/api/venues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ venueId, eventDate, notes }),
    });
    const d = await res.json();
    if (res.ok) {
      setMessage(t("dashboard.venues_sent", { name: venues.find((v) => v.id === venueId)?.name ?? "" }));
      setBookingVenue(null);
      setEventDate("");
      setNotes("");
    } else {
      setError(d.error || t("dashboard.venues_failed"));
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.venues_title")}</h1>
        <p className="page-subtitle">{t("dashboard.venues_lede")}</p>
      </div>

      {message && <p className="text-sm text-green-600">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {venues.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-slate-500">{t("dashboard.venues_empty")}</CardContent></Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {venues.map((v) => (
            <Card key={v.id}>
              <CardHeader>
                <CardTitle className="text-base">{v.name}</CardTitle>
                <p className="text-sm text-slate-500 flex items-center gap-1"><MapPin className="h-3 w-3" />{v.location}</p>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-slate-600 mb-3">
                  <span className="flex items-center gap-1"><Users className="h-4 w-4" />{t("dashboard.venues_capacity", { n: v.capacity })}</span>
                  <span>{formatCurrency(v.priceFrom)}{v.priceTo ? t("dashboard.venues_to", { price: formatCurrency(v.priceTo) }) : "+"}</span>
                </div>
                {bookingVenue === v.id ? (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label>{t("dashboard.venues_date")}</Label>
                      <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>{t("dashboard.venues_notes")}</Label>
                      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("dashboard.venues_notes_ph")} />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="flex-1" onClick={() => requestBooking(v.id)} disabled={loading}>
                        {loading ? t("dashboard.venues_sending") : t("dashboard.venues_confirm")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setBookingVenue(null)}>{t("common.cancel")}</Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setBookingVenue(v.id)}>{t("dashboard.venues_request")}</Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <PaginationBar page={page} pages={pages} total={total} limit={PUBLIC_GRID_LIMIT} onPageChange={setPage} />
    </div>
  );
}
