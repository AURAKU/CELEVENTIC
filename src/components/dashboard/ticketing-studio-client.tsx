"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Ticket,
  BarChart3,
  ShoppingBag,
  Tag,
  QrCode,
  Pencil,
  Trash2,
  ExternalLink,
  Copy,
  Loader2,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeTicketTypeLabel } from "@/lib/dashboard/organizer-chrome-i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { customerShareOrigin } from "@/lib/app-url";
import { TICKET_TYPES } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { ADMIN_TABLE_LIMIT, PROMO_LIST_LIMIT, SALES_CHANNEL_LIMIT, SALES_DATE_LIMIT, TICKET_TYPE_LIMIT } from "@/lib/pagination";

interface TicketItem {
  id: string;
  name: string;
  type: string;
  description?: string | null;
  price: string | number;
  soldCount: number;
  maxQuantity?: number | null;
  status: string;
}

interface TicketOrder {
  id: string;
  buyerName: string;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  quantity: number;
  totalAmount: number;
  status: string;
  promoCode?: string | null;
  createdAt: string;
  ticket: { name: string; type: string };
  payments?: { id: string; status: string; amount: number; provider: string }[];
  admission?: { issued: number; admitted: number } | null;
}

interface TicketStats {
  ticketTypes: number;
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  cancelledOrders?: number;
  expiredOrders?: number;
  totalSold: number;
  totalCapacity: number | null;
  revenueGhs: number;
  grossSales?: number;
  refundedSales?: number;
  netSales?: number;
  issuanceAllowance?: number | null;
  fees?: null;
  commandCenter?: {
    discounts: number;
    refundRequiredCases: number;
    issuedAdmissions: number;
    remainingInventory: number | null;
    activeReservations: number;
    checkedInGuests: number;
    attendanceRate: number | null;
    pendingPayments: number;
    successfulCollections: number;
    merchantBalance: null;
    pendingSettlement: null;
    salesChannels?: { channel: string; orders: number }[];
    salesChannelsComplete?: boolean;
    gateActivity?: { gate: string; scans: number }[];
    issuedAdmissionsComplete?: boolean;
    classPerformance?: { name: string; offerClass: string; sold: number; remaining: number | null }[];
    salesOverTime?: { day: string; amount: number; orders: number }[];
  };
  salesByClass?: {
    items: { id: string; name: string; offerClass?: string; soldCount: number; maxQuantity: number | null; price: number }[];
    page: number;
    pages: number;
    total: number;
    limit: number;
  };
  salesByDate?: {
    items: { day: string; amount: number; orders: number }[];
    page: number;
    pages: number;
    total: number;
    limit: number;
  };
  salesByChannel?: {
    items: { channel: string; orders: number }[];
    page: number;
    pages: number;
    total: number;
    limit: number;
  };
  tickets: { id: string; name: string; soldCount: number; maxQuantity: number | null; price: number }[];
}

interface TicketPromo {
  id: string;
  code: string;
  discountPercent: number;
  discountFixed?: number;
  maxUses?: number;
  usedCount: number;
  active: boolean;
}

export function TicketingStudioClient() {
  const { t } = useLocale();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const { page: ordersPage, setPage: setOrdersPage, appendToParams: ordersPageParams } = usePagination(ADMIN_TABLE_LIMIT);
  const { page: classPage, setPage: setClassPage, appendToParams: classPageParams } = usePagination(ADMIN_TABLE_LIMIT);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketPages, setTicketPages] = useState(1);
  const [ticketTotal, setTicketTotal] = useState(0);
  const [ticketLimit, setTicketLimit] = useState(TICKET_TYPE_LIMIT);
  const [orders, setOrders] = useState<TicketOrder[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPages, setOrdersPages] = useState(1);
  const [salesDayPage, setSalesDayPage] = useState(1);
  const [channelPage, setChannelPage] = useState(1);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [promos, setPromos] = useState<TicketPromo[]>([]);
  const [promoPage, setPromoPage] = useState(1);
  const [promoPages, setPromoPages] = useState(1);
  const [promoTotal, setPromoTotal] = useState(0);
  const [promoLimit, setPromoLimit] = useState(PROMO_LIST_LIMIT);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [transferFor, setTransferFor] = useState<string | null>(null);
  const [transferName, setTransferName] = useState("");
  const [transferError, setTransferError] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [refundFor, setRefundFor] = useState<string | null>(null);
  const [refundError, setRefundError] = useState("");
  const [refunding, setRefunding] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    type: "FREE",
    price: "0",
    maxQuantity: "",
    description: "",
  });

  const [editForm, setEditForm] = useState({
    name: "",
    type: "FREE",
    price: "0",
    maxQuantity: "",
    description: "",
  });

  const [promoForm, setPromoForm] = useState({
    code: "",
    discountPercent: "10",
    maxUses: "",
  });

  const selectedEvent = events.find((e) => e.id === eventId);

  const loadAll = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    setError("");
    try {
      const orderParams = ordersPageParams(new URLSearchParams({ eventId }));
      const statsParams = classPageParams(new URLSearchParams({ eventId }));
      statsParams.set("datePage", String(salesDayPage));
      statsParams.set("channelPage", String(channelPage));
      const ticketParams = new URLSearchParams({ eventId });
      ticketParams.set("page", String(ticketPage));
      const promoParams = new URLSearchParams({ eventId });
      promoParams.set("page", String(promoPage));
      const [tRes, oRes, sRes, pRes] = await Promise.all([
        fetch(`/api/tickets?${ticketParams}`),
        fetch(`/api/tickets/orders?${orderParams}`),
        fetch(`/api/tickets/stats?${statsParams}`),
        fetch(`/api/tickets/promos?${promoParams}`),
      ]);
      const [tData, oData, sData, pData] = await Promise.all([
        tRes.json(),
        oRes.json(),
        sRes.json(),
        pRes.json(),
      ]);
      if (tRes.ok) {
        setTickets(tData.data?.items ?? []);
        setTicketPages(tData.data?.pages ?? 1);
        setTicketTotal(tData.data?.total ?? 0);
        setTicketLimit(tData.data?.limit ?? TICKET_TYPE_LIMIT);
        const returnedTicket = Number(tData.data?.page);
        if (Number.isFinite(returnedTicket) && returnedTicket !== ticketPage) setTicketPage(returnedTicket);
      }
      if (oRes.ok) {
        setOrders(oData.data.items ?? []);
        setOrdersTotal(oData.data.total ?? 0);
        setOrdersPages(oData.data.pages ?? 1);
      }
      if (sRes.ok) {
        setStats(sData.data);
        const returned = Number(sData.data?.salesByClass?.page);
        if (Number.isFinite(returned) && returned !== classPage) setClassPage(returned);
        const returnedDate = Number(sData.data?.salesByDate?.page);
        if (Number.isFinite(returnedDate) && returnedDate !== salesDayPage) setSalesDayPage(returnedDate);
        const returnedChannel = Number(sData.data?.salesByChannel?.page);
        if (Number.isFinite(returnedChannel) && returnedChannel !== channelPage) setChannelPage(returnedChannel);
      }
      if (pRes.ok) {
        setPromos(pData.data?.items ?? []);
        setPromoPages(pData.data?.pages ?? 1);
        setPromoTotal(pData.data?.total ?? 0);
        setPromoLimit(pData.data?.limit ?? PROMO_LIST_LIMIT);
        const returnedPromo = Number(pData.data?.page);
        if (Number.isFinite(returnedPromo) && returnedPromo !== promoPage) setPromoPage(returnedPromo);
      }
    } catch {
      setError(t("ecosystem.tickets_load_error"));
    } finally {
      setLoading(false);
    }
  }, [channelPage, classPage, classPageParams, eventId, ordersPageParams, promoPage, salesDayPage, setClassPage, t, ticketPage]);

  useEffect(() => {
    if (eventId) void loadAll();
  }, [eventId, loadAll]);

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        name: form.name,
        type: form.type,
        price: parseFloat(form.price),
        maxQuantity: form.maxQuantity ? parseInt(form.maxQuantity, 10) : undefined,
        description: form.description || undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setForm({ name: "", type: "FREE", price: "0", maxQuantity: "", description: "" });
      void loadAll();
    } else {
      setError(data.error || t("dashboard.tix_err_create"));
    }
  }

  function startEdit(ticket: TicketItem) {
    setEditingId(ticket.id);
    setEditForm({
      name: ticket.name,
      type: ticket.type,
      price: String(ticket.price),
      maxQuantity: ticket.maxQuantity ? String(ticket.maxQuantity) : "",
      description: ticket.description ?? "",
    });
  }

  async function saveEdit() {
    if (!editingId) return;
    const res = await fetch(`/api/tickets/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editForm.name,
        type: editForm.type,
        price: parseFloat(editForm.price),
        maxQuantity: editForm.maxQuantity ? parseInt(editForm.maxQuantity, 10) : null,
        description: editForm.description || undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingId(null);
      void loadAll();
    } else {
      setError(data.error || t("dashboard.tix_err_update"));
    }
  }

  async function removeTicket(id: string, name: string) {
    if (!confirm(t("dashboard.tix_remove_confirm", { name }))) return;
    const res = await fetch(`/api/tickets/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) setError(data.error || t("dashboard.tix_err_delete"));
    void loadAll();
  }

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!eventId) return;
    const res = await fetch("/api/tickets/promos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        code: promoForm.code,
        discountPercent: parseFloat(promoForm.discountPercent),
        maxUses: promoForm.maxUses ? parseInt(promoForm.maxUses, 10) : undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPromoForm({ code: "", discountPercent: "10", maxUses: "" });
      void loadAll();
    } else {
      setError(data.error || t("dashboard.tix_err_promo"));
    }
  }

  async function deletePromo(id: string) {
    if (!eventId) return;
    await fetch(`/api/tickets/promos?eventId=${eventId}&id=${id}`, { method: "DELETE" });
    void loadAll();
  }

  async function markSoldOut(ticket: TicketItem) {
    const res = await fetch(`/api/tickets/offers/${ticket.id}/state`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inventoryState: "SOLD_OUT" }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || t("dashboard.tix_err_sold_out"));
    void loadAll();
  }

  async function togglePublish(ticket: TicketItem) {
    const action = ticket.status === "PAID" ? "unpublish" : "publish";
    const res = await fetch(`/api/tickets/${ticket.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || t("dashboard.tix_err_publish"));
    void loadAll();
  }

  async function transferOrder(orderId: string) {
    const buyerName = transferName.trim();
    if (buyerName.length < 2) {
      setTransferError(t("dashboard.tix_holder_err"));
      return;
    }
    setTransferring(true);
    setTransferError("");
    try {
      const res = await fetch(`/api/tickets/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "transfer", buyerName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTransferError(data.error || t("dashboard.tix_err_transfer"));
        return;
      }
      setTransferFor(null);
      setTransferName("");
      await loadAll();
    } catch {
      setTransferError(t("dashboard.tix_err_transfer"));
    } finally {
      setTransferring(false);
    }
  }

  async function refundOrder(orderId: string) {
    setRefunding(orderId);
    setRefundError("");
    try {
      const res = await fetch(`/api/tickets/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refund" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRefundError(data.error || t("dashboard.tix_err_refund"));
        return;
      }
      setRefundFor(null);
      await loadAll();
    } catch {
      setRefundError(t("dashboard.tix_err_refund"));
    } finally {
      setRefunding(null);
    }
  }

  function exportOrdersCsv() {
    if (!orders.length) return;
    const header = [t("dashboard.tix_buyer"), t("dashboard.tix_email"), t("dashboard.tix_phone"), t("dashboard.tix_ticket"), t("dashboard.tix_qty"), t("dashboard.tix_admitted"), t("dashboard.tix_total"), t("dashboard.tix_promo"), t("dashboard.tix_status"), t("dashboard.tix_payment"), t("dashboard.tix_date")];
    const rows = orders.map((o) => [
      o.buyerName,
      o.buyerEmail ?? "",
      o.buyerPhone ?? "",
      o.ticket.name,
      String(o.quantity),
      o.admission && o.admission.issued > 0 ? `${o.admission.admitted}/${o.admission.issued}` : "",
      String(o.totalAmount),
      o.promoCode ?? "",
      o.status,
      o.payments?.[0]?.status ?? "",
      o.createdAt,
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ticket-orders-${eventId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copyPublicLink() {
    if (!selectedEvent?.slug) return;
    const url = `${customerShareOrigin(window.location.origin)}/events/${selectedEvent.slug}`;
    void navigator.clipboard.writeText(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">Celeventic</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">{t("ecosystem.tickets_title")}</h1>
          <p className="page-subtitle mt-2 text-slate-700 dark:text-slate-200">
            {t("ecosystem.tickets_intro")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/qr-admission">
              <QrCode className="h-4 w-4 mr-1" /> {t("dashboard.tix_qr_admission")}
            </Link>
          </Button>
          {selectedEvent?.slug && (
            <Button variant="outline" size="sm" onClick={copyPublicLink}>
              <Copy className="h-4 w-4 mr-1" /> {t("dashboard.tix_copy_sales")}
            </Button>
          )}
          {selectedEvent?.slug && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/events/${selectedEvent.slug}`} target="_blank">
                <ExternalLink className="h-4 w-4 mr-1" /> {t("dashboard.tix_public_page")}
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
        </CardContent>
      </Card>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

      {!eventId ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500">{t("ecosystem.tickets_select_prompt")}</CardContent>
        </Card>
      ) : (
        <>
          {stats && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_revenue")}</p>
                  <p className="text-2xl font-bold text-[#0B8A83]">{formatCurrency(stats.netSales ?? stats.revenueGhs)}</p>
                  <p className="text-[11px] text-slate-500">
                    {t("dashboard.tix_gross", { amount: formatCurrency(stats.grossSales ?? stats.revenueGhs) })}
                    {stats.refundedSales ? ` · ${t("dashboard.tix_refunded", { amount: formatCurrency(stats.refundedSales) })}` : ""}
                    {stats.issuanceAllowance != null ? ` · ${t("dashboard.tix_allowance", { n: stats.issuanceAllowance })}` : ""}
                    {stats.fees == null ? ` · ${t("dashboard.tix_fees_unset")}` : ""}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_sold")}</p>
                  <p className="text-2xl font-bold">{stats.totalSold}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_orders")}</p>
                  <p className="text-2xl font-bold">{stats.paidOrders} <span className="text-sm font-normal text-slate-400">{t("dashboard.tix_paid")}</span></p>
                  <p className="text-[11px] text-slate-500">
                    {t("dashboard.tix_cancelled_expired", { cancelled: stats.cancelledOrders ?? 0, expired: stats.expiredOrders ?? 0 })}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_pending")}</p>
                  <p className="text-2xl font-bold text-amber-600">{stats.pendingOrders}</p>
                  {stats.commandCenter ? (
                    <p className="text-[11px] text-slate-500">
                      {t("dashboard.tix_reservations", { n: stats.commandCenter.activeReservations })}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
              {stats.commandCenter ? (
                <>
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_admitted")}</p>
                      <p className="text-2xl font-bold">{stats.commandCenter.checkedInGuests}</p>
                      <p className="text-[11px] text-slate-500">
                        {t("dashboard.tix_issued", { n: stats.commandCenter.issuedAdmissions })}
                        {stats.commandCenter.attendanceRate == null
                          ? ""
                          : ` · ${t("dashboard.tix_of_issued", { pct: Math.round(stats.commandCenter.attendanceRate * 100) })}`}
                        {stats.commandCenter.issuedAdmissionsComplete === false
                          ? ` · ${t("dashboard.tix_latest_creds")}`
                          : ""}
                      </p>
                      {stats.commandCenter.gateActivity && stats.commandCenter.gateActivity.length > 0 ? (
                        <p className="mt-1 text-[11px] text-slate-500">
                          {t("dashboard.tix_gates", { list: stats.commandCenter.gateActivity.map((row) => `${row.gate} ${row.scans}`).join(", ") })}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_refund_review")}</p>
                      <p className="text-2xl font-bold">{stats.commandCenter.refundRequiredCases}</p>
                      <p className="text-[11px] text-slate-500">
                        {t("dashboard.tix_discounts_collected", { discounts: formatCurrency(stats.commandCenter.discounts), collected: formatCurrency(stats.commandCenter.successfulCollections) })}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-xs text-slate-500 uppercase tracking-wide">{t("dashboard.tix_inventory")}</p>
                      <p className="text-2xl font-bold">
                        {stats.commandCenter.remainingInventory == null ? t("dashboard.tix_open") : stats.commandCenter.remainingInventory}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t("dashboard.tix_no_settlement")}
                      </p>
                    </CardContent>
                  </Card>
                </>
              ) : null}
            </div>
          )}

          <Tabs defaultValue="types" className="space-y-4">
            <TabsList className="flex flex-wrap h-auto gap-1">
              <TabsTrigger value="types" className="gap-1.5"><Ticket className="h-3.5 w-3.5" /> {t("dashboard.tix_tab_types")}</TabsTrigger>
              <TabsTrigger value="orders" className="gap-1.5"><ShoppingBag className="h-3.5 w-3.5" /> {t("dashboard.tix_tab_orders")}</TabsTrigger>
              <TabsTrigger value="promos" className="gap-1.5"><Tag className="h-3.5 w-3.5" /> {t("dashboard.tix_tab_promos")}</TabsTrigger>
              <TabsTrigger value="analytics" className="gap-1.5"><BarChart3 className="h-3.5 w-3.5" /> {t("dashboard.tix_tab_analytics")}</TabsTrigger>
            </TabsList>

            <TabsContent value="types" className="space-y-4">
              <div className="grid lg:grid-cols-3 gap-6">
                <Card>
                  <CardHeader><CardTitle className="text-base">{t("dashboard.tix_create_type")}</CardTitle></CardHeader>
                  <CardContent>
                    <form onSubmit={createTicket} className="space-y-3">
                      <div className="space-y-1"><Label>{t("dashboard.tix_name")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                      <div className="space-y-1">
                        <Label>{t("dashboard.tix_type")}</Label>
                        <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{TICKET_TYPES.map((item) => (<SelectItem key={item.value} value={item.value}>{localizeTicketTypeLabel(item.value, item.label, t)}</SelectItem>))}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1"><Label>{t("dashboard.tix_price_ghs")}</Label><Input type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
                      <div className="space-y-1"><Label>{t("dashboard.tix_max_qty")}</Label><Input type="number" min={1} value={form.maxQuantity} onChange={(e) => setForm({ ...form, maxQuantity: e.target.value })} placeholder={t("dashboard.tix_unlimited")} /></div>
                      <div className="space-y-1"><Label>{t("dashboard.tix_description")}</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
                      <Button type="submit" className="w-full">{t("dashboard.tix_create")}</Button>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {t("dashboard.tix_draft_note")}
                      </p>
                    </form>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Ticket className="h-5 w-5" /> {t("dashboard.tix_types_heading")}
                      {loading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {tickets.length > 0 ? (
                      <div className="space-y-3">
                        {tickets.map((ticket) => (
                          <div key={ticket.id} className="rounded-lg border p-4">
                            {editingId === ticket.id ? (
                              <div className="space-y-3">
                                <div className="grid sm:grid-cols-2 gap-3">
                                  <div><Label>{t("dashboard.tix_name")}</Label><Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></div>
                                  <div>
                                    <Label>{t("dashboard.tix_type")}</Label>
                                    <Select value={editForm.type} onValueChange={(v) => setEditForm({ ...editForm, type: v })}>
                                      <SelectTrigger><SelectValue /></SelectTrigger>
                                      <SelectContent>{TICKET_TYPES.map((item) => (<SelectItem key={item.value} value={item.value}>{localizeTicketTypeLabel(item.value, item.label, t)}</SelectItem>))}</SelectContent>
                                    </Select>
                                  </div>
                                  <div><Label>{t("dashboard.tix_price")}</Label><Input type="number" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} /></div>
                                  <div><Label>{t("dashboard.tix_max_qty_short")}</Label><Input type="number" value={editForm.maxQuantity} onChange={(e) => setEditForm({ ...editForm, maxQuantity: e.target.value })} /></div>
                                </div>
                                <Textarea value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} rows={2} />
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={() => void saveEdit()}>{t("common.save")}</Button>
                                  <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>{t("common.cancel")}</Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="font-medium">{ticket.name}</p>
                                  <div className="flex flex-wrap gap-2 mt-1">
                                    <Badge variant="outline">{localizeTicketTypeLabel(ticket.type, ticket.type, t)}</Badge>
                                    <Badge variant={ticket.status === "PAID" ? "success" : ticket.status === "PENDING" ? "warning" : "secondary"}>
                                      {ticket.status === "PAID" ? t("dashboard.tix_live") : ticket.status === "PENDING" ? t("dashboard.tix_draft") : ticket.status}
                                    </Badge>
                                  </div>
                                  {ticket.description && <p className="text-sm text-slate-500 mt-2">{ticket.description}</p>}
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="font-bold">{formatCurrency(ticket.price)}</p>
                                  <p className="text-xs text-slate-500">{t("dashboard.tix_sold_count", { sold: ticket.soldCount })}{ticket.maxQuantity ? ` / ${ticket.maxQuantity}` : ""}</p>
                                  <div className="flex gap-1 mt-2 justify-end">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-8 w-8"
                                      title={ticket.status === "PAID" ? t("dashboard.tix_unpublish") : t("dashboard.tix_publish")}
                                      onClick={() => void togglePublish(ticket)}
                                    >
                                      {ticket.status === "PAID" ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-[#0B8A83]" />}
                                    </Button>
                                    <Button size="icon" variant="ghost" className="h-8 w-8" title={t("dashboard.tix_sold_out_title")} onClick={() => void markSoldOut(ticket)}>
                                      <span className="text-[10px] font-semibold">SO</span>
                                    </Button>
                                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(ticket)}><Pencil className="h-3.5 w-3.5" /></Button>
                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600" onClick={() => void removeTicket(ticket.id, ticket.name)}><Trash2 className="h-3.5 w-3.5" /></Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center text-slate-500 py-8">
                        {ticketTotal > 0 ? t("dashboard.tix_none_page") : t("dashboard.tix_none")}
                      </p>
                    )}
                    <PaginationBar
                      page={ticketPage}
                      pages={ticketPages}
                      total={ticketTotal}
                      limit={ticketLimit}
                      onPageChange={setTicketPage}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="orders">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{t("dashboard.tix_orders_heading")}</CardTitle>
                    {typeof stats?.commandCenter?.pendingPayments === "number" ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {t("dashboard.tix_pending_pay", { amount: formatCurrency(stats.commandCenter.pendingPayments) })}
                        {stats.pendingOrders > 500 ? ` · ${t("dashboard.tix_pending_cap")}` : ""}
                      </p>
                    ) : null}
                  </div>
                  {orders.length > 0 && (
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={exportOrdersCsv}>
                      <Download className="h-3.5 w-3.5" /> {t("dashboard.tix_export")}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  {orders.length === 0 ? (
                    <p className="text-center text-slate-500 py-8">{t("dashboard.tix_no_orders")}</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-slate-500">
                          <th className="p-2">{t("dashboard.tix_buyer")}</th>
                          <th className="p-2">{t("dashboard.tix_ticket")}</th>
                          <th className="p-2">{t("dashboard.tix_qty")}</th>
                          <th className="p-2">{t("dashboard.tix_admitted")}</th>
                          <th className="p-2">{t("dashboard.tix_total")}</th>
                          <th className="p-2">{t("dashboard.tix_promo")}</th>
                          <th className="p-2">{t("dashboard.tix_payment")}</th>
                          <th className="p-2">{t("dashboard.tix_status")}</th>
                          <th className="p-2">{t("dashboard.tix_date")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map((o) => (
                          <tr key={o.id} className="border-b last:border-0">
                            <td className="p-2">
                              <p className="font-medium">{o.buyerName}</p>
                              <p className="text-xs text-slate-400">{o.buyerEmail ?? o.buyerPhone ?? "—"}</p>
                              {o.status === "PAID" && (o.admission?.admitted ?? 0) === 0 ? (
                                <div className="mt-2 space-y-2">
                                  {transferFor === o.id ? (
                                    <form
                                      className="space-y-1"
                                      onSubmit={(event) => {
                                        event.preventDefault();
                                        void transferOrder(o.id);
                                      }}
                                    >
                                      <Input
                                        value={transferName}
                                        onChange={(event) => setTransferName(event.target.value)}
                                        placeholder={t("dashboard.tix_holder")}
                                        aria-label={t("dashboard.tix_holder")}
                                        required
                                        minLength={2}
                                      />
                                      <p className="text-xs text-slate-500">
                                        {t("dashboard.tix_transfer_note")}
                                      </p>
                                      {transferError ? (
                                        <p role="alert" className="text-xs text-red-600">{transferError}</p>
                                      ) : null}
                                      <div className="flex gap-1">
                                        <Button type="submit" size="sm" disabled={transferring}>
                                          {transferring ? t("dashboard.tix_transferring") : t("dashboard.tix_issue_replacement")}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          disabled={transferring}
                                          onClick={() => setTransferFor(null)}
                                        >
                                          {t("common.cancel")}
                                        </Button>
                                      </div>
                                    </form>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setTransferFor(o.id);
                                        setTransferName("");
                                        setTransferError("");
                                      }}
                                    >
                                      {t("dashboard.tix_transfer")}
                                    </Button>
                                  )}
                                  {refundFor === o.id ? (
                                    <div className="space-y-1">
                                      <p className="text-xs text-slate-500">
                                        {t("dashboard.tix_refund_note")}
                                      </p>
                                      {refundError ? (
                                        <p role="alert" className="text-xs text-red-600">{refundError}</p>
                                      ) : null}
                                      <div className="flex gap-1">
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={refunding === o.id}
                                          onClick={() => void refundOrder(o.id)}
                                        >
                                          {refunding === o.id ? t("dashboard.tix_refunding") : t("dashboard.tix_refund_revoke")}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          disabled={refunding === o.id}
                                          onClick={() => setRefundFor(null)}
                                        >
                                          {t("common.cancel")}
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setRefundFor(o.id);
                                        setRefundError("");
                                      }}
                                    >
                                      {t("dashboard.tix_refund")}
                                    </Button>
                                  )}
                                </div>
                              ) : null}
                            </td>
                            <td className="p-2">{o.ticket.name}</td>
                            <td className="p-2">{o.quantity}</td>
                            <td className="p-2">
                              {o.admission && o.admission.issued > 0
                                ? `${o.admission.admitted}/${o.admission.issued}`
                                : "—"}
                            </td>
                            <td className="p-2 font-medium">{formatCurrency(o.totalAmount)}</td>
                            <td className="p-2 text-xs">{o.promoCode ?? "—"}</td>
                            <td className="p-2">
                              <Badge variant={o.payments?.[0]?.status === "SUCCESSFUL" ? "success" : "outline"}>
                                {o.payments?.[0]?.status ?? (o.totalAmount === 0 ? t("dashboard.tix_status_free") : "—")}
                              </Badge>
                            </td>
                            <td className="p-2"><Badge variant={o.status === "PAID" ? "success" : "warning"}>{o.status}</Badge></td>
                            <td className="p-2 text-slate-500">{formatDate(o.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <PaginationBar page={ordersPage} pages={ordersPages} total={ordersTotal} limit={ADMIN_TABLE_LIMIT} onPageChange={setOrdersPage} className="px-4 pb-4" />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="promos">
              <div className="grid lg:grid-cols-3 gap-6">
                <Card>
                  <CardHeader><CardTitle className="text-base">{t("dashboard.tix_create_promo")}</CardTitle></CardHeader>
                  <CardContent>
                    <form onSubmit={createPromo} className="space-y-3">
                      <div><Label>{t("dashboard.tix_code")}</Label><Input value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })} placeholder="SAVE10" required /></div>
                      <div><Label>{t("dashboard.tix_discount")}</Label><Input type="number" min={0} max={100} value={promoForm.discountPercent} onChange={(e) => setPromoForm({ ...promoForm, discountPercent: e.target.value })} /></div>
                      <div><Label>{t("dashboard.tix_max_uses")}</Label><Input type="number" min={1} value={promoForm.maxUses} onChange={(e) => setPromoForm({ ...promoForm, maxUses: e.target.value })} /></div>
                      <Button type="submit" className="w-full">{t("dashboard.tix_create_promo_btn")}</Button>
                    </form>
                  </CardContent>
                </Card>
                <Card className="lg:col-span-2">
                  <CardHeader><CardTitle className="text-base">{t("dashboard.tix_active_promos")}</CardTitle></CardHeader>
                  <CardContent>
                    {promos.length > 0 ? (
                      <div className="space-y-2">
                        {promos.map((p) => (
                          <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
                            <div>
                              <p className="font-mono font-semibold">{p.code}</p>
                              <p className="text-xs text-slate-500">{t("dashboard.tix_promo_uses", { pct: p.discountPercent, used: p.usedCount, max: p.maxUses ? ` / ${p.maxUses}` : "" })}</p>
                            </div>
                            <Button size="sm" variant="ghost" className="text-red-600" onClick={() => void deletePromo(p.id)}>{t("dashboard.tix_remove")}</Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-sm">
                        {promoTotal > 0 ? t("dashboard.tix_no_promos_page") : t("dashboard.tix_no_promos")}
                      </p>
                    )}
                    <PaginationBar
                      page={promoPage}
                      pages={promoPages}
                      total={promoTotal}
                      limit={promoLimit}
                      onPageChange={setPromoPage}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="analytics">
              <Card>
                <CardHeader><CardTitle className="text-base">{t("dashboard.tix_sales_breakdown")}</CardTitle></CardHeader>
                <CardContent>
                  {stats?.salesByClass && stats.salesByClass.total > 0 && stats.salesByClass.items.length > 0 ? (
                    <div className="space-y-4">
                      {stats.salesByClass.items.map((ticket) => {
                        const pct = ticket.maxQuantity ? Math.round((ticket.soldCount / ticket.maxQuantity) * 100) : null;
                        return (
                          <div key={ticket.id}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="font-medium">{ticket.name}{ticket.offerClass ? ` · ${ticket.offerClass}` : ""}</span>
                              <span className="text-slate-500">{ticket.soldCount}{ticket.maxQuantity ? ` / ${ticket.maxQuantity}` : ""} · {formatCurrency(ticket.price)}</span>
                            </div>
                            {pct !== null && (
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-full bg-[#0B8A83] rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-slate-500 text-sm">
                      {(stats?.salesByClass?.total ?? 0) > 0
                        ? t("dashboard.tix_no_classes_page")
                        : t("dashboard.tix_no_classes")}
                    </p>
                  )}
                  <PaginationBar
                    page={stats?.salesByClass?.page ?? classPage}
                    pages={stats?.salesByClass?.pages ?? 1}
                    total={stats?.salesByClass?.total ?? 0}
                    limit={stats?.salesByClass?.limit ?? ADMIN_TABLE_LIMIT}
                    onPageChange={setClassPage}
                  />
                  <div className="mt-6">
                    <p className="text-xs uppercase tracking-wide text-slate-500">{t("dashboard.tix_sales_by_date")}</p>
                    {stats?.salesByDate && stats.salesByDate.total > 0 && stats.salesByDate.items.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-sm">
                        {stats.salesByDate.items.map((row) => (
                          <li key={row.day} className="flex justify-between">
                            <span>{row.day}</span>
                            <span className="text-slate-500">{t("dashboard.tix_day_orders", { n: row.orders, amount: formatCurrency(row.amount) })}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-slate-500 text-sm">
                        {(stats?.salesByDate?.total ?? 0) > 0
                          ? t("dashboard.tix_no_days_page")
                          : t("dashboard.tix_no_days")}
                      </p>
                    )}
                    <PaginationBar
                      page={stats?.salesByDate?.page ?? salesDayPage}
                      pages={stats?.salesByDate?.pages ?? 1}
                      total={stats?.salesByDate?.total ?? 0}
                      limit={stats?.salesByDate?.limit ?? SALES_DATE_LIMIT}
                      onPageChange={setSalesDayPage}
                      className="mt-2"
                    />
                  </div>
                  <div className="mt-6">
                    <p className="text-xs uppercase tracking-wide text-slate-500">{t("dashboard.tix_channels")}</p>
                    {stats?.salesByChannel && stats.salesByChannel.total > 0 && stats.salesByChannel.items.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-sm">
                        {stats.salesByChannel.items.map((row) => (
                          <li key={row.channel} className="flex justify-between">
                            <span>{row.channel}</span>
                            <span className="text-slate-500">{t("dashboard.tix_channel_orders", { n: row.orders })}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-slate-500 text-sm">
                        {(stats?.salesByChannel?.total ?? 0) > 0
                          ? t("dashboard.tix_no_channels_page")
                          : t("dashboard.tix_no_channels")}
                      </p>
                    )}
                    <PaginationBar
                      page={stats?.salesByChannel?.page ?? channelPage}
                      pages={stats?.salesByChannel?.pages ?? 1}
                      total={stats?.salesByChannel?.total ?? 0}
                      limit={stats?.salesByChannel?.limit ?? SALES_CHANNEL_LIMIT}
                      onPageChange={setChannelPage}
                      className="mt-2"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
