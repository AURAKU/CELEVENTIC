"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Send, History } from "lucide-react";
import { GUEST_TIERS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { EventPicker } from "@/components/dashboard/event-picker";
import { useEventContext } from "@/hooks/use-event-context";
import { PaginationBar } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeCampaignStatus } from "@/lib/dashboard/organizer-chrome-i18n";

type CampaignRow = {
  id: string;
  name: string;
  channel: string;
  status: string;
  recipientCount: number;
  totalCost: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
};

const DEFAULT_MESSAGE_EN = "Hello {{guest_name}}, you are invited to our event! RSVP here: [link]";

function dateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

export default function CampaignsPage() {
  const { t } = useLocale();
  return (
    <Suspense fallback={<p className="text-slate-500 py-12 text-center">{t("dashboard.camp_loading")}</p>}>
      <CampaignsContent />
    </Suspense>
  );
}

function CampaignsContent() {
  const { t, locale } = useLocale();
  const searchParams = useSearchParams();
  const channelParam = searchParams.get("channel");
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const defaultMessage = t("dashboard.camp_default_msg", { token: "{{guest_name}}" });
  const [form, setForm] = useState({
    name: "",
    channel: "WHATSAPP" as "WHATSAPP" | "SMS" | "EMAIL",
    message: DEFAULT_MESSAGE_EN,
    recipients: "",
  });
  const [preview, setPreview] = useState<{ estimatedCost: number; recipientCount: number } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [history, setHistory] = useState<CampaignRow[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (channelParam === "EMAIL" || channelParam === "SMS" || channelParam === "WHATSAPP") {
      setForm((f) => ({ ...f, channel: channelParam }));
    }
  }, [channelParam]);

  useEffect(() => {
    setHistoryPage(1);
  }, [eventId]);

  useEffect(() => {
    setForm((f) => (f.message === DEFAULT_MESSAGE_EN ? { ...f, message: defaultMessage } : f));
  }, [defaultMessage]);

  async function loadHistory(currentPage = historyPage) {
    if (!eventId) {
      setHistory([]);
      setHistoryTotal(0);
      setHistoryPages(1);
      return;
    }
    setHistoryLoading(true);
    const params = new URLSearchParams({
      eventId,
      page: String(currentPage),
      limit: String(DEFAULT_LIMIT),
    });
    const res = await fetch(`/api/campaigns?${params}`);
    const data = await res.json();
    if (res.ok) {
      setHistory(data.data.items ?? []);
      setHistoryTotal(data.data.total ?? 0);
      setHistoryPages(data.data.pages ?? 1);
    }
    setHistoryLoading(false);
  }

  useEffect(() => {
    void loadHistory(historyPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, historyPage]);

  async function handlePreview() {
    const recipientList = form.recipients.split("\n").filter(Boolean);
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "preview",
        channel: form.channel,
        message: form.message,
        recipientCount: recipientList.length,
      }),
    });
    const data = await res.json();
    if (res.ok) setPreview(data.data);
    else setError(data.error);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!eventId) {
      setError(t("dashboard.camp_need_event"));
      return;
    }

    const recipientList = form.recipients.split("\n").filter(Boolean).map((line) => {
      const [name, contact] = line.split(",").map((s) => s.trim());
      return { name, contact: contact || name };
    });

    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        name: form.name,
        channel: form.channel,
        message: form.message,
        recipients: recipientList,
      }),
    });

    const data = await res.json();
    if (res.ok) {
      setSuccess(t("dashboard.camp_created", { count: recipientList.length }));
      setForm({ ...form, name: "", recipients: "" });
      setHistoryPage(1);
      void loadHistory(1);
    } else {
      setError(data.error || t("dashboard.camp_fail"));
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">{t("dashboard.camp_title")}</h1>
        <p className="page-subtitle">{t("dashboard.camp_lede")}</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-brand-600" /> {t("dashboard.camp_new")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>{t("dashboard.camp_name")}</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required disabled={!eventId} />
            </div>
            <div className="space-y-2">
              <Label>{t("dashboard.camp_channel")}</Label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v as typeof form.channel })} disabled={!eventId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="EMAIL">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("dashboard.camp_message", { token: "{{guest_name}}" })}</Label>
              <Textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} rows={4} disabled={!eventId} />
            </div>
            <div className="space-y-2">
              <Label>{t("dashboard.camp_recipients")}</Label>
              <Textarea
                value={form.recipients}
                onChange={(e) => setForm({ ...form, recipients: e.target.value })}
                placeholder={"John Doe, +233201234567\nJane Smith, jane@email.com"}
                rows={5}
                disabled={!eventId}
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {success && <p className="text-sm text-green-600">{success}</p>}
            <div className="flex flex-col sm:flex-row gap-2">
              <Button type="button" variant="outline" onClick={handlePreview} disabled={!eventId} className="min-h-[44px] touch-manipulation">
                {t("dashboard.camp_preview")}
              </Button>
              <Button type="submit" disabled={!eventId} className="min-h-[44px] touch-manipulation">
                <Send className="h-4 w-4" /> {t("dashboard.camp_create")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {preview && (
        <Card className="bg-brand-50 border-brand-200">
          <CardContent className="p-4 text-sm">
            <p>{t("dashboard.camp_count", { count: preview.recipientCount })}</p>
            <p>{t("dashboard.camp_cost", { amount: formatCurrency(preview.estimatedCost, "GHS", locale) })}</p>
            <p className="page-subtitle">{t("dashboard.camp_tiers", { tiers: GUEST_TIERS.join(", ") })}</p>
          </CardContent>
        </Card>
      )}

      {eventId && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-brand-600" /> {t("dashboard.camp_history")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <p className="text-sm text-slate-500 py-4 text-center">{t("dashboard.camp_loading")}</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">{t("dashboard.camp_empty")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-slate-500">
                      <th className="py-2 pr-3 font-medium">{t("dashboard.camp_col_name")}</th>
                      <th className="py-2 pr-3 font-medium">{t("dashboard.camp_col_channel")}</th>
                      <th className="py-2 pr-3 font-medium">{t("dashboard.camp_col_status")}</th>
                      <th className="py-2 pr-3 font-medium">{t("dashboard.camp_col_recipients")}</th>
                      <th className="py-2 pr-3 font-medium">{t("dashboard.camp_col_cost")}</th>
                      <th className="py-2 font-medium">{t("dashboard.camp_col_created")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((c) => (
                      <tr key={c.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">{c.name}</td>
                        <td className="py-2 pr-3">{c.channel}</td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline">{localizeCampaignStatus(c.status, t)}</Badge>
                        </td>
                        <td className="py-2 pr-3">{c.recipientCount}</td>
                        <td className="py-2 pr-3">{formatCurrency(c.totalCost, "GHS", locale)}</td>
                        <td className="py-2 text-slate-500">
                          {new Date(c.createdAt).toLocaleDateString(dateLocale(locale), {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationBar
              page={historyPage}
              pages={historyPages}
              total={historyTotal}
              limit={DEFAULT_LIMIT}
              onPageChange={setHistoryPage}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
