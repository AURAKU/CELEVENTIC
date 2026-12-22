"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VendorPortfolioUpload } from "@/components/media/vendor-portfolio-upload";
import { VendorProfilePhotoUpload } from "@/components/vendor-os/vendor-profile-photo-upload";
import { UploadedMedia } from "@/components/media/uploaded-media";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Store, MessageSquare, ExternalLink, Send, Calendar, Users, Package, Clock, Star, Receipt, Trash2 } from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";
import { localizeBookingStatus, localizeVendorLeadStatus, localizeVendorQuoteStatus } from "@/lib/dashboard/organizer-chrome-i18n";

interface VendorMediaItem {
  id: string;
  url: string;
  type: string;
  caption?: string | null;
}

const SECTION_TO_TAB: Record<string, string> = {
  overview: "overview",
  portfolio: "portfolio",
  bookings: "bookings",
  quotes: "quotes",
  clients: "clients",
  services: "services",
  availability: "availability",
  reviews: "reviews",
};

export default function VendorPortalClient() {
  const { t } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section");
  const highlightLead = searchParams.get("lead");
  const initialTab = SECTION_TO_TAB[sectionParam ?? ""] ?? "overview";
  const [activeTab, setActiveTab] = useState(initialTab);

  const [vendor, setVendor] = useState<{ id: string; slug: string; businessName: string; profileImage?: string | null; plan?: { name: string } } | null>(null);
  const [usage, setUsage] = useState<{ limits: Record<string, number>; usage: Record<string, number> } | null>(null);
  const [leads, setLeads] = useState<{ id: string; contactName?: string; status: string; eventType?: string; message?: string }[]>([]);
  const [leadTotal, setLeadTotal] = useState(0);
  const [leadPages, setLeadPages] = useState(1);
  const { page: leadPage, setPage: setLeadPage, appendToParams: appendLeadParams } = usePagination(ADMIN_TABLE_LIMIT);
  const {
    page: bookingPage,
    setPage: setBookingPage,
    appendToParams: appendBookingParams,
  } = usePagination(ADMIN_TABLE_LIMIT);
  const {
    page: quotePage,
    setPage: setQuotePage,
    appendToParams: appendQuoteParams,
  } = usePagination(ADMIN_TABLE_LIMIT);
  const [bookings, setBookings] = useState<{ id: string; status: string; serviceName?: string; organizer?: { name: string } }[]>([]);
  const [bookingTotal, setBookingTotal] = useState(0);
  const [bookingPages, setBookingPages] = useState(1);
  const [quotes, setQuotes] = useState<
    { id: string; title: string; amount: number; status: string; lead?: { contactName?: string } }[]
  >([]);
  const [quoteTotal, setQuoteTotal] = useState(0);
  const [quotePages, setQuotePages] = useState(1);
  const [quoteLead, setQuoteLead] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({ title: "", amount: "", description: "" });
  const [quoteSending, setQuoteSending] = useState(false);
  const [replyLead, setReplyLead] = useState<string | null>(highlightLead);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [portfolioMedia, setPortfolioMedia] = useState<VendorMediaItem[]>([]);
  const [mediaPage, setMediaPage] = useState(1);
  const [mediaPages, setMediaPages] = useState(1);
  const [mediaTotal, setMediaTotal] = useState(0);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);

  function applyLeadsPayload(data: unknown) {
    if (Array.isArray(data)) {
      setLeads(data as typeof leads);
      setLeadTotal(data.length);
      setLeadPages(1);
      return;
    }
    const payload = data as {
      items?: typeof leads;
      total?: number;
      pages?: number;
      page?: number;
    };
    setLeads(payload.items ?? []);
    setLeadTotal(payload.total ?? 0);
    setLeadPages(payload.pages ?? 1);
    if (typeof payload.page === "number") setLeadPage(payload.page);
  }

  function loadLeads() {
    const params = appendLeadParams(new URLSearchParams());
    return fetch(`/api/vendor-os/leads?${params}`).then((r) => r.json()).then((leadsRes) => {
      if (leadsRes.success) applyLeadsPayload(leadsRes.data);
    });
  }

  function loadBookings() {
    const params = appendBookingParams(new URLSearchParams());
    return fetch(`/api/marketplace/bookings?${params}`).then((r) => r.json()).then((res) => {
      if (!res.success) return;
      setBookings(res.data.items ?? []);
      setBookingTotal(res.data.total ?? res.data.items?.length ?? 0);
      setBookingPages(Math.max(1, res.data.pages ?? 1));
      if (typeof res.data.page === "number") setBookingPage(res.data.page);
    });
  }

  function loadQuotes() {
    const params = appendQuoteParams(new URLSearchParams());
    return fetch(`/api/marketplace/quotes?${params}`).then((r) => r.json()).then((res) => {
      if (!res.success) return;
      setQuotes(res.data.items ?? []);
      setQuoteTotal(res.data.total ?? res.data.items?.length ?? 0);
      setQuotePages(Math.max(1, res.data.pages ?? 1));
      if (typeof res.data.page === "number") setQuotePage(res.data.page);
    });
  }

  function loadPortfolioMedia(page = mediaPage) {
    return fetch(`/api/vendor-os/media?page=${page}`).then((r) => r.json()).then((res) => {
      if (!res.success) return;
      const data = res.data;
      const items = Array.isArray(data) ? data : (data?.items ?? []);
      setPortfolioMedia(items);
      setMediaTotal(Number(Array.isArray(data) ? items.length : (data?.total ?? items.length)));
      setMediaPages(Number(Array.isArray(data) ? 1 : (data?.pages ?? 1)));
      setMediaPage(Number(Array.isArray(data) ? 1 : (data?.page ?? page)));
    }).finally(() => setMediaLoaded(true));
  }

  async function deletePortfolioMedia(id: string) {
    setDeletingMediaId(id);
    try {
      const res = await fetch(`/api/vendor-os/media/${id}`, { method: "DELETE" });
      if (res.ok) {
        await loadPortfolioMedia(mediaPage);
        await refreshUsage();
      }
    } finally {
      setDeletingMediaId(null);
    }
  }

  useEffect(() => {
    const leadParams = appendLeadParams(new URLSearchParams());
    const bookingParams = appendBookingParams(new URLSearchParams());
    Promise.all([
      fetch("/api/vendor-os/me").then((r) => r.json()),
      fetch(`/api/vendor-os/leads?${leadParams}`).then((r) => r.json()),
      fetch(`/api/marketplace/bookings?${bookingParams}`).then((r) => r.json()),
    ]).then(([me, leadsRes, bookingsRes]) => {
      if (me.success && me.data) {
        setVendor(me.data.vendor);
        setUsage(me.data.usage);
      }
      if (leadsRes.success) applyLeadsPayload(leadsRes.data);
      if (bookingsRes.success) {
        setBookings(bookingsRes.data.items ?? []);
        setBookingTotal(bookingsRes.data.total ?? bookingsRes.data.items?.length ?? 0);
        setBookingPages(Math.max(1, bookingsRes.data.pages ?? 1));
        if (typeof bookingsRes.data.page === "number") setBookingPage(bookingsRes.data.page);
      }
      setLoading(false);
    });
    void loadPortfolioMedia();
    void loadQuotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) void loadLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadPage]);

  useEffect(() => {
    if (!loading) void loadBookings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingPage]);

  useEffect(() => {
    if (!loading) void loadQuotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotePage]);

  useEffect(() => {
    if (sectionParam && SECTION_TO_TAB[sectionParam]) {
      setActiveTab(SECTION_TO_TAB[sectionParam]);
    }
  }, [sectionParam]);

  useEffect(() => {
    if (highlightLead) setActiveTab("bookings");
  }, [highlightLead]);

  function handleTabChange(tab: string) {
    setActiveTab(tab);
    router.replace(`/dashboard/vendor-portal?section=${tab}`, { scroll: false });
  }

  async function refreshUsage() {
    const me = await fetch("/api/vendor-os/me").then((r) => r.json());
    if (me.success && me.data) setUsage(me.data.usage);
  }

  async function sendQuote(leadId: string) {
    const amount = Number(quoteForm.amount);
    if (!amount || amount <= 0) return;
    setQuoteSending(true);
    const res = await fetch("/api/marketplace/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId,
        title: quoteForm.title || "Service quote",
        amount,
        description: quoteForm.description,
        depositPercent: 30,
      }),
    });
    setQuoteSending(false);
    if (res.ok) {
      setQuoteLead(null);
      setQuoteForm({ title: "", amount: "", description: "" });
      await loadLeads();
      await loadQuotes();
    }
  }

  async function markDelivered(bookingId: string) {
    await fetch(`/api/marketplace/bookings/${bookingId}/deliver`, { method: "POST" });
    await loadBookings();
  }

  async function sendReply(leadId: string) {
    if (!reply.trim()) return;
    setSending(true);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, body: reply.trim() }),
    });
    setSending(false);
    if (res.ok) {
      setReply("");
      setReplyLead(null);
      await loadLeads();
    }
  }

  if (loading) return <p className="text-slate-500 py-12 text-center">{t("dashboard.vpo_loading")}</p>;

  if (!vendor) {
    return (
      <div className="text-center py-16 space-y-4">
        <Store className="h-12 w-12 mx-auto text-[#0B8A83]" />
        <h1 className="text-2xl font-bold">{t("dashboard.vpo_heading")}</h1>
        <p className="text-slate-500">{t("dashboard.vpo_create")}</p>
        <Button asChild className="bg-[#0B8A83]"><Link href="/dashboard/vendor-portal/signup">{t("dashboard.vp_start")}</Link></Button>
      </div>
    );
  }

  const imagePct = usage && usage.limits.imageLimit > 0
    ? Math.round((usage.usage.images / usage.limits.imageLimit) * 100) : 0;

  const leadsList = (
    <div className="space-y-3">
      {leadTotal === 0 ? (
        <p className="text-slate-500 text-sm">{t("dashboard.vp_no_leads")}</p>
      ) : leads.length === 0 ? (
        <p className="text-slate-500 text-sm">{t("dashboard.vp_leads_page_empty")}</p>
      ) : leads.map((l) => (
        <div key={l.id} className={`rounded-lg border p-3 text-sm space-y-2 ${highlightLead === l.id ? "border-brand-400 bg-brand-50/30" : ""}`}>
          <div className="flex justify-between items-start gap-2">
            <div>
              <p className="font-medium">{l.contactName ?? t("dashboard.vp_organizer")}</p>
              <p className="text-xs text-slate-500">{l.eventType ? localizeEventTypeLabel(l.eventType, l.eventType.replace(/_/g, " "), t) : t("dashboard.vp_enquiry")}</p>
              {l.message && <p className="text-xs text-slate-600 mt-1">{l.message}</p>}
            </div>
            <Badge variant="outline">{localizeVendorLeadStatus(l.status, t)}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href={`/dashboard/messages?thread=${encodeURIComponent(`lead:${l.id}`)}`}>{t("dashboard.vp_open_thread")}</Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => setReplyLead(replyLead === l.id ? null : l.id)}>
              {t("dashboard.vp_quick_reply")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setQuoteLead(quoteLead === l.id ? null : l.id)}>
              <Receipt className="h-3.5 w-3.5 mr-1" /> {t("dashboard.vp_send_quote")}
            </Button>
          </div>
          {quoteLead === l.id && (
            <div className="border-t pt-2 space-y-2">
              <div><Label className="text-xs">{t("dashboard.vp_quote_title")}</Label><Input value={quoteForm.title} onChange={(e) => setQuoteForm((f) => ({ ...f, title: e.target.value }))} placeholder={t("dashboard.vp_quote_title_ph")} /></div>
              <div><Label className="text-xs">{t("dashboard.vp_amount")}</Label><Input type="number" value={quoteForm.amount} onChange={(e) => setQuoteForm((f) => ({ ...f, amount: e.target.value }))} /></div>
              <Textarea value={quoteForm.description} onChange={(e) => setQuoteForm((f) => ({ ...f, description: e.target.value }))} rows={2} placeholder={t("dashboard.vp_included")} />
              <Button size="sm" onClick={() => void sendQuote(l.id)} disabled={quoteSending}>{t("dashboard.vp_send_quote")}</Button>
            </div>
          )}
          {replyLead === l.id && (
            <div className="flex gap-2 pt-1">
              <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} placeholder={t("dashboard.vp_reply_ph")} className="resize-none" />
              <Button size="sm" onClick={() => sendReply(l.id)} disabled={sending || !reply.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ))}
      <PaginationBar
        page={leadPage}
        pages={leadPages}
        total={leadTotal}
        limit={ADMIN_TABLE_LIMIT}
        onPageChange={(p) => {
          setLeadPage(p);
        }}
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          {vendor.profileImage ? (
            <UploadedMedia
              src={vendor.profileImage}
              alt=""
              className="h-14 w-14 rounded-xl border-2 border-white shadow-md object-cover shrink-0"
              width={56}
              height={56}
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-[#0B8A83]/10 flex items-center justify-center text-xl font-bold text-[#0B8A83] shrink-0 border border-[#0B8A83]/20">
              {vendor.businessName[0]}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold">{vendor.businessName}</h1>
            <p className="page-subtitle">{t("dashboard.vp_portal_plan", { plan: vendor.plan?.name === "Free Plan" || !vendor.plan?.name ? t("dashboard.vp_free_plan") : vendor.plan.name })}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/messages"><MessageSquare className="h-4 w-4" /> {t("dashboard.vp_messages")}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/vendors/${vendor.slug}`} target="_blank"><ExternalLink className="h-4 w-4" /> {t("dashboard.vp_public")}</Link>
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">{t("dashboard.vp_tab_overview")}</TabsTrigger>
          <TabsTrigger value="portfolio">{t("dashboard.vp_tab_portfolio")}</TabsTrigger>
          <TabsTrigger value="bookings">{t("dashboard.vp_tab_bookings")}</TabsTrigger>
          <TabsTrigger value="quotes">{t("dashboard.vp_tab_quotes")}</TabsTrigger>
          <TabsTrigger value="clients">{t("dashboard.vp_tab_clients")}</TabsTrigger>
          <TabsTrigger value="services">{t("dashboard.vp_tab_services")}</TabsTrigger>
          <TabsTrigger value="availability">{t("dashboard.vp_tab_availability")}</TabsTrigger>
          <TabsTrigger value="reviews">{t("dashboard.vp_tab_reviews")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">{t("dashboard.vp_photo")}</CardTitle></CardHeader>
            <CardContent>
              <VendorProfilePhotoUpload
                profileImage={vendor.profileImage}
                onUpdated={(url) => setVendor((v) => (v ? { ...v, profileImage: url } : v))}
              />
              <p className="text-xs text-slate-500 mt-3">{t("dashboard.vp_photo_hint")}</p>
            </CardContent>
          </Card>
          <div className="grid sm:grid-cols-2 gap-4">
            <Card>
              <CardContent className="pt-5 text-center">
                <MessageSquare className="h-5 w-5 mx-auto text-[#D4A63A] mb-1" />
                <p className="text-2xl font-bold">{leads.filter((l) => l.status === "NEW").length}</p>
                <p className="text-xs text-slate-500">{t("dashboard.vp_new_leads")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>{t("dashboard.vp_portfolio_images")}</span>
                  <span>{usage ? `${usage.usage.images}/${usage.limits.imageLimit}` : t("dashboard.vp_none")}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#0B8A83] rounded-full transition-all" style={{ width: `${Math.min(imagePct, 100)}%` }} />
                </div>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("dashboard.vp_quick")}</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => handleTabChange("portfolio")}>{t("dashboard.vp_upload_portfolio")}</Button>
              <Button variant="outline" size="sm" onClick={() => handleTabChange("bookings")}>{t("dashboard.vp_view_bookings")}</Button>
              <Button variant="outline" size="sm" asChild><Link href={`/vendors/${vendor.slug}`} target="_blank">{t("dashboard.vp_edit_public")}</Link></Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portfolio" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">{t("dashboard.vp_upload_title")}</CardTitle></CardHeader>
            <CardContent>
              <VendorPortfolioUpload
                onUploaded={() => {
                  void refreshUsage();
                  void loadPortfolioMedia(10_000);
                }}
              />
              <p className="text-xs text-slate-500 mt-3">{t("dashboard.vp_upload_limits")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">{t("dashboard.vp_your_portfolio")}</CardTitle></CardHeader>
            <CardContent>
              {!mediaLoaded ? (
                <p className="text-sm text-slate-500">{t("dashboard.vp_portfolio_loading")}</p>
              ) : mediaTotal === 0 ? (
                <p className="text-sm text-slate-500">{t("dashboard.vp_portfolio_empty")}</p>
              ) : portfolioMedia.length === 0 ? (
                <p className="text-sm text-slate-500">{t("dashboard.vp_portfolio_page_empty")}</p>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {portfolioMedia.map((m) => (
                      <div key={m.id} className="relative rounded-lg border overflow-hidden aspect-square bg-slate-100">
                        <UploadedMedia
                          src={m.url}
                          alt={m.caption ?? t("dashboard.vp_item")}
                          className="w-full h-full object-cover"
                          video={m.type === "video"}
                          controls={m.type === "video"}
                          autoPlay={false}
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="secondary"
                          className="absolute top-1.5 right-1.5 h-7 w-7 opacity-90"
                          onClick={() => void deletePortfolioMedia(m.id)}
                          disabled={deletingMediaId === m.id}
                          aria-label={t("dashboard.vp_remove")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  {mediaPages > 1 ? (
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">
                        {t("dashboard.vp_page_of", { page: mediaPage, pages: mediaPages })}
                      </p>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={mediaPage <= 1}
                          onClick={() => void loadPortfolioMedia(mediaPage - 1)}
                        >
                          {t("dashboard.vp_prev")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={mediaPage >= mediaPages}
                          onClick={() => void loadPortfolioMedia(mediaPage + 1)}
                        >
                          {t("dashboard.vp_next")}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookings" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Calendar className="h-4 w-4" /> {t("dashboard.vp_active_bookings")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {bookingTotal === 0 ? (
                <p className="text-slate-500 text-sm">{t("dashboard.vp_no_bookings")}</p>
              ) : (
                <>
                  {bookings.length === 0 ? (
                    <p className="text-slate-500 text-sm">{t("dashboard.vp_bookings_page_empty")}</p>
                  ) : null}
                  {bookings.map((b) => (
                    <div key={b.id} className="rounded-lg border p-3 text-sm flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="font-medium">{b.serviceName ?? t("dashboard.vp_booking")}</p>
                        <p className="text-xs text-slate-500">{b.organizer?.name ?? t("dashboard.vp_organizer")}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{localizeBookingStatus(b.status, t)}</Badge>
                        {["DEPOSIT_PAID", "CONFIRMED", "IN_PROGRESS"].includes(b.status) && (
                          <Button size="sm" variant="outline" onClick={() => void markDelivered(b.id)}>{t("dashboard.vp_mark_delivered")}</Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <PaginationBar
                    page={bookingPage}
                    pages={bookingPages}
                    total={bookingTotal}
                    limit={ADMIN_TABLE_LIMIT}
                    onPageChange={setBookingPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4" /> {t("dashboard.vp_leads")}</CardTitle></CardHeader>
            <CardContent>{leadsList}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quotes" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="h-4 w-4" /> {t("dashboard.vp_sent_quotes")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {quoteTotal === 0 ? (
                <p className="text-sm text-slate-500">{t("dashboard.vp_no_quotes")}</p>
              ) : (
                <>
                  {quotes.length === 0 ? (
                    <p className="text-sm text-slate-500">{t("dashboard.vp_quotes_page_empty")}</p>
                  ) : null}
                  {quotes.map((q) => (
                    <div key={q.id} className="rounded-lg border p-3 text-sm flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="font-medium">{q.title}</p>
                        <p className="text-xs text-slate-500">{q.lead?.contactName ?? t("dashboard.vp_lead")}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{q.amount}</span>
                        <Badge variant="outline">{localizeVendorQuoteStatus(q.status, t)}</Badge>
                      </div>
                    </div>
                  ))}
                  <PaginationBar
                    page={quotePage}
                    pages={quotePages}
                    total={quoteTotal}
                    limit={ADMIN_TABLE_LIMIT}
                    onPageChange={setQuotePage}
                  />
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("dashboard.vp_from_lead")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-slate-600">{t("dashboard.vp_from_lead_hint")}</p>
              <Button variant="outline" size="sm" onClick={() => handleTabChange("bookings")}>
                {t("dashboard.vp_open_leads")}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clients" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> {t("dashboard.vp_tab_clients")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-600">{t("dashboard.vp_clients_hint")}</p>
              {leadsList}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="services" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Package className="h-4 w-4" /> {t("dashboard.vp_tab_services")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-600">{t("dashboard.vp_services_hint")}</p>
              <Button asChild><Link href={`/vendors/${vendor.slug}`} target="_blank">{t("dashboard.vp_edit_services")}</Link></Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="availability" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Clock className="h-4 w-4" /> {t("dashboard.vp_tab_availability")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-600">{t("dashboard.vp_avail_hint")}</p>
              <Button variant="outline" asChild><Link href="/dashboard/messages">{t("dashboard.vp_open_messages")}</Link></Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reviews" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Star className="h-4 w-4" /> {t("dashboard.vp_tab_reviews")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-600">{t("dashboard.vp_reviews_hint")}</p>
              <Button variant="outline" asChild><Link href={`/vendors/${vendor.slug}`} target="_blank">{t("dashboard.vp_public_reviews")}</Link></Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
