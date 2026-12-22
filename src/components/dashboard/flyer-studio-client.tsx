"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Image,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Upload,
  Sparkles,
  Wand2,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EventPicker } from "@/components/dashboard/event-picker";
import { PaginationBar } from "@/components/ui/pagination";
import { useEventContext } from "@/hooks/use-event-context";
import { usePagination } from "@/hooks/use-pagination";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeFlyerStatus, localizeFlyerType } from "@/lib/dashboard/organizer-chrome-i18n";

interface Design {
  id: string;
  name: string;
  type: string;
  status: string;
  config?: { designTemplateId?: string; templateId?: string } | null;
}

interface Template {
  id: string;
  name: string;
  type: string;
  description?: string;
  gradient?: string;
}

const FLYER_FORMATS = ["FLYER", "POSTER", "BANNER", "SOCIAL_MEDIA"] as const;

export function FlyerStudioClient() {
  const { t } = useLocale();
  const router = useRouter();
  const { events, eventId, setEventId, loading: eventsLoading } = useEventContext();
  const [designs, setDesigns] = useState<Design[]>([]);
  const [designTotal, setDesignTotal] = useState(0);
  const [designPages, setDesignPages] = useState(1);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [form, setForm] = useState({ name: "", type: "FLYER" });
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { page, setPage, resetPage, appendToParams } = usePagination(PUBLIC_GRID_LIMIT);

  async function loadDesigns() {
    const params = appendToParams(new URLSearchParams());
    if (eventId) params.set("eventId", eventId);
    const res = await fetch(`/api/flyers?${params}`);
    const d = await res.json();
    if (d.success) {
      const payload = d.data.designs;
      if (Array.isArray(payload)) {
        setDesigns(payload);
        setDesignTotal(payload.length);
        setDesignPages(1);
      } else {
        setDesigns(payload?.items ?? []);
        setDesignTotal(payload?.total ?? 0);
        setDesignPages(payload?.pages ?? 1);
      }
      setTemplates(d.data.templates ?? []);
    }
  }

  useEffect(() => {
    resetPage();
  }, [eventId, resetPage]);

  useEffect(() => {
    void loadDesigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, page]);

  function exportUrl(design: Design) {
    const templateId = design.config?.designTemplateId;
    if (templateId) return `/dashboard/design-studio/builder/${templateId}`;
    return "/dashboard/design-studio/generated";
  }

  async function createDesign(payload: {
    name: string;
    type: string;
    templateId?: string;
    config?: Record<string, unknown>;
  }) {
    setCreating(true);
    setError("");
    const res = await fetch("/api/flyers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: payload.name,
        type: payload.type,
        templateId: payload.templateId,
        config: payload.config,
        eventId: eventId || undefined,
      }),
    });
    const d = await res.json();
    setCreating(false);
    if (res.ok) {
      setForm({ name: "", type: "FLYER" });
      await loadDesigns();
      const design = d.data?.design ?? d.data;
      const templateId = d.data?.designTemplateId ?? design?.config?.designTemplateId;
      if (templateId) {
        router.push(`/dashboard/design-studio/builder/${templateId}`);
      }
      return design as Design;
    }
    setError(d.error || t("flyer.create_fail"));
    return null;
  }

  async function createFromForm(e: React.FormEvent) {
    e.preventDefault();
    await createDesign(form);
  }

  async function createFromTemplate(template: Template) {
    await createDesign({
      name: `${template.name}`,
      type: template.type,
      templateId: template.id,
    });
  }

  async function designAction(id: string, action: "publish" | "duplicate" | "delete") {
    setBusyId(id);
    setError("");
    if (action === "delete") {
      if (!confirm(t("flyer.delete_confirm"))) {
        setBusyId(null);
        return;
      }
      const res = await fetch(`/api/flyers/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || t("flyer.delete_fail"));
      }
    } else {
      const res = await fetch(`/api/flyers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || t("flyer.action_fail"));
      }
    }
    setBusyId(null);
    await loadDesigns();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t("flyer.title")}</h1>
          <p className="page-subtitle">{t("flyer.lede")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/design-studio"><Sparkles className="h-4 w-4 mr-1" /> {t("dashboard.dst_title")}</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/design-studio/ai"><Wand2 className="h-4 w-4 mr-1" /> {t("flyer.ai")}</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/design-studio/generated"><Upload className="h-4 w-4 mr-1" /> {t("flyer.exports")}</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4">
          <EventPicker events={events} value={eventId} onChange={setEventId} loading={eventsLoading} label={t("flyer.link_event")} />
          {eventId && (
            <p className="text-xs text-slate-500 mt-2">
              {t("flyer.event_linked")}
            </p>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Plus className="h-4 w-4" /> {t("flyer.blank")}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createFromForm} className="space-y-3">
              <div className="space-y-1"><Label>{t("flyer.name")}</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder={t("flyer.name_ph")} /></div>
              <div className="space-y-1">
                <Label>{t("flyer.format")}</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FLYER_FORMATS.map((format) => (
                      <SelectItem key={format} value={format}>{localizeFlyerType(format, t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={creating}>
                {creating ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> {t("flyer.creating")}</> : t("flyer.create_open")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><Image className="h-5 w-5" /> {t("flyer.my_designs")}</CardTitle></CardHeader>
          <CardContent>
            {designs.length === 0 ? (
              <p className="text-center text-slate-500 py-8">{t("flyer.empty")}</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {designs.map((design) => (
                  <div key={design.id} className="p-4 rounded-xl border bg-white hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{design.name}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <Badge variant="outline">{localizeFlyerType(design.type, t)}</Badge>
                          <Badge variant={design.status === "PUBLISHED" ? "success" : "warning"}>{localizeFlyerStatus(design.status, t)}</Badge>
                        </div>
                      </div>
                      {busyId === design.id && <Loader2 className="h-4 w-4 animate-spin text-slate-400 shrink-0" />}
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <Button size="sm" className="gap-1" asChild>
                        <Link href={exportUrl(design)}>
                          <Pencil className="h-3.5 w-3.5" /> {t("flyer.edit")}
                        </Link>
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1" asChild>
                        <Link href={exportUrl(design)}>
                          <ExternalLink className="h-3.5 w-3.5" /> {t("flyer.open_editor")}
                        </Link>
                      </Button>
                      {design.status !== "PUBLISHED" && (
                        <Button size="sm" variant="outline" onClick={() => void designAction(design.id, "publish")}>{t("flyer.publish")}</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => void designAction(design.id, "duplicate")}>
                        <Copy className="h-3.5 w-3.5 mr-1" /> {t("flyer.duplicate")}
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-600 col-span-2" onClick={() => void designAction(design.id, "delete")}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> {t("flyer.delete")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <PaginationBar
              page={page}
              pages={designPages}
              total={designTotal}
              limit={PUBLIC_GRID_LIMIT}
              onPageChange={setPage}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("flyer.library")}</CardTitle>
          <p className="text-sm text-slate-500">{t("flyer.library_lede")}</p>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                disabled={creating}
                onClick={() => void createFromTemplate(template)}
                className={cn(
                  "rounded-xl border p-4 text-left hover:border-[#0B8A83] hover:shadow-md transition-all disabled:opacity-50",
                  "bg-white"
                )}
              >
                <div className={cn("h-20 rounded-lg mb-3 bg-gradient-to-br", template.gradient ?? "from-teal-100 to-gold-100")} />
                <p className="font-semibold text-slate-900">{template.name}</p>
                <p className="text-xs text-slate-500 mt-1">{template.description ?? localizeFlyerType(template.type, t)}</p>
                <p className="text-xs text-[#0B8A83] font-medium mt-2">{t("flyer.use_template")}</p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
