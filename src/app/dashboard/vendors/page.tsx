"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Star } from "lucide-react";
import { VENDOR_CATEGORIES } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeVendorCategory } from "@/lib/dashboard/organizer-chrome-i18n";

interface Vendor {
  id: string;
  businessName: string;
  category: string;
  location: string | null;
  rating: string;
  isVerified: boolean;
  services: { name: string; priceFrom: string }[];
}

export default function VendorsPage() {
  const { t, locale } = useLocale();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const { page, setPage, resetPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [category, setCategory] = useState("");
  const [bookingVendor, setBookingVendor] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    const params = appendToParams(new URLSearchParams());
    if (category) params.set("category", category);
    fetch(`/api/vendors?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) return;
        const list = Array.isArray(d.data)
          ? d.data
          : Array.isArray(d.data?.vendors)
            ? d.data.vendors
            : Array.isArray(d.data?.items)
              ? d.data.items
              : [];
        setVendors(list);
        setTotal(d.data?.total ?? list.length);
        setPages(d.data?.pages ?? 1);
      })
      .catch(() => {
        setVendors([]);
        setTotal(0);
        setPages(1);
      });
  }, [appendToParams, category]);

  useEffect(() => {
    load();
  }, [load]);

  function selectCategory(next: string) {
    setCategory(next);
    resetPage();
  }

  async function requestBooking(vendorId: string) {
    setError("");
    setMessage("");
    setLoading(true);
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "book", vendorId, eventId: eventId || undefined, notes }),
    });
    const d = await res.json();
    if (res.ok) {
      setMessage(t("dashboard.mktp_sent", { name: vendors.find((v) => v.id === vendorId)?.businessName ?? "" }));
      setBookingVendor(null);
      setNotes("");
    } else {
      setError(d.error || t("dashboard.mktp_fail"));
    }
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.mktp_title")}</h1>
        <p className="page-subtitle">{t("dashboard.mktp_lede")}</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} label={t("dashboard.mktp_link_event")} />
        </CardContent>
      </Card>

      {message && <p className="text-sm text-green-600">{message}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Button variant={!category ? "default" : "outline"} size="sm" onClick={() => selectCategory("")}>
          {t("dashboard.mktp_all")}
        </Button>
        {VENDOR_CATEGORIES.map((item) => (
          <Button
            key={item}
            variant={category === item ? "default" : "outline"}
            size="sm"
            onClick={() => selectCategory(item)}
          >
            {localizeVendorCategory(item, t)}
          </Button>
        ))}
      </div>

      {vendors.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">
            {t("dashboard.mktp_empty")}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vendors.map((v) => (
              <Card key={v.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base">{v.businessName}</CardTitle>
                    {v.isVerified && <Badge variant="success">{t("dashboard.mktp_verified")}</Badge>}
                  </div>
                  <p className="text-sm text-slate-500">
                    {localizeVendorCategory(v.category, t)}
                    {v.location ? ` · ${v.location}` : ""}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-1 text-sm mb-3">
                    <Star className="h-4 w-4 text-gold-400 fill-gold-400" />
                    <span>{Number(v.rating).toFixed(1)}</span>
                  </div>
                  {v.services?.[0] && (
                    <p className="text-sm text-slate-600">
                      {t("dashboard.mktp_from", { amount: formatCurrency(v.services[0].priceFrom, "GHS", locale) })}
                    </p>
                  )}
                  {bookingVendor === v.id ? (
                    <div className="mt-3 space-y-2">
                      <div className="space-y-1">
                        <Label>{t("dashboard.mktp_notes")}</Label>
                        <Input
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={t("dashboard.mktp_notes_ph")}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" onClick={() => requestBooking(v.id)} disabled={loading}>
                          {loading ? t("dashboard.mktp_sending") : t("dashboard.mktp_confirm")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setBookingVendor(null)}>
                          {t("dashboard.mktp_cancel")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-3"
                      onClick={() => setBookingVendor(v.id)}
                    >
                      {t("dashboard.mktp_request")}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
          <PaginationBar page={page} pages={pages} total={total} limit={PUBLIC_GRID_LIMIT} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
