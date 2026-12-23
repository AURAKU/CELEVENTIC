"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { formatCurrency } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeBookingStatus } from "@/lib/dashboard/organizer-chrome-i18n";

interface BookingRow {
  id: string;
  status: string;
  serviceName?: string | null;
  agreedAmount: unknown;
  depositAmount?: unknown;
  currency: string;
  eventDate?: string | null;
  vendor?: { businessName: string; slug: string };
}

export function OrganizerBookingsClient() {
  const { t, locale } = useLocale();
  const searchParams = useSearchParams();
  const highlight = searchParams.get("booking");
  const reviewMode = searchParams.get("review") === "1";
  const { page, setPage, appendToParams } = usePagination(ADMIN_TABLE_LIMIT);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [reviewBooking, setReviewBooking] = useState<string | null>(reviewMode ? highlight : null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/marketplace/bookings?${appendToParams(new URLSearchParams())}`);
    const json = await res.json();
    if (json.success) {
      setBookings(json.data.items);
      setTotal(json.data.total);
      setPages(json.data.pages ?? Math.ceil(json.data.total / ADMIN_TABLE_LIMIT));
    }
    setLoading(false);
  }, [appendToParams]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (highlight) setReviewBooking(reviewMode ? highlight : null);
  }, [highlight, reviewMode]);

  async function payBooking(id: string) {
    if (!email.includes("@")) {
      alert(t("dashboard.book_email_invalid"));
      return;
    }
    setPaying(id);
    const res = await fetch(`/api/marketplace/bookings/${id}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    setPaying(null);
    if (json.data?.authorizationUrl) {
      window.location.href = json.data.authorizationUrl;
      return;
    }
    alert(json.error ?? t("dashboard.book_pay_fail"));
  }

  async function confirmComplete(id: string) {
    const res = await fetch(`/api/marketplace/bookings/${id}/complete`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) alert(json.error ?? t("dashboard.book_confirm_fail"));
    void load();
  }

  async function submitReview(id: string) {
    const res = await fetch(`/api/marketplace/bookings/${id}/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment }),
    });
    const json = await res.json();
    if (!res.ok) alert(json.error ?? t("dashboard.book_review_fail"));
    setReviewBooking(null);
    void load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("dashboard.book_title")}</h1>
        <p className="text-slate-500 text-sm">{t("dashboard.book_lede")}</p>
      </div>

      <Card>
        <CardContent className="py-4">
          <Label htmlFor="pay-email">{t("dashboard.book_email")}</Label>
          <Input id="pay-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1 max-w-md" />
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-slate-500">{t("dashboard.book_loading")}</p>
      ) : bookings.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-slate-500">{t("dashboard.book_empty")}</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b.id} className={highlight === b.id ? "border-[#0B8A83]" : ""}>
              <CardContent className="py-4 space-y-3">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="font-medium">{b.vendor?.businessName ?? t("dashboard.book_vendor")}</p>
                    <p className="text-sm text-slate-600">{b.serviceName ?? t("dashboard.book_service")}</p>
                    <p className="text-xs text-slate-500">{formatCurrency(Number(b.agreedAmount), b.currency || "GHS", locale)} {b.currency}</p>
                  </div>
                  <Badge variant="outline">{localizeBookingStatus(b.status, t)}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {["AWAITING_PAYMENT", "DEPOSIT_PAID"].includes(b.status) && (
                    <Button size="sm" disabled={paying === b.id} onClick={() => void payBooking(b.id)}>
                      {b.status === "DEPOSIT_PAID" ? t("dashboard.book_pay_balance") : t("dashboard.book_pay_deposit")}
                    </Button>
                  )}
                  {["IN_PROGRESS", "AWAITING_COMPLETION", "CONFIRMED", "DEPOSIT_PAID"].includes(b.status) && (
                    <Button size="sm" variant="outline" onClick={() => void confirmComplete(b.id)}>{t("dashboard.book_complete")}</Button>
                  )}
                  {b.status === "COMPLETED" && (
                    <Button size="sm" variant="outline" onClick={() => setReviewBooking(b.id)}>{t("dashboard.book_review")}</Button>
                  )}
                  {b.vendor?.slug && (
                    <Button size="sm" variant="ghost" asChild><Link href={`/vendors/${b.vendor.slug}`}>{t("dashboard.book_profile")}</Link></Button>
                  )}
                </div>
                {reviewBooking === b.id && (
                  <div className="border-t pt-3 space-y-2">
                    <Label>{t("dashboard.book_rating")}</Label>
                    <Input type="number" min={1} max={5} value={rating} onChange={(e) => setRating(Number(e.target.value))} className="max-w-[120px]" />
                    <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("dashboard.book_comment_ph")} rows={3} />
                    <Button size="sm" onClick={() => void submitReview(b.id)}>{t("dashboard.book_submit")}</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <PaginationBar page={page} pages={pages} total={total} limit={ADMIN_TABLE_LIMIT} onPageChange={setPage} />
    </div>
  );
}
