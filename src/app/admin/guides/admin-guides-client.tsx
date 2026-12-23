"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Eye, Plus, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeGuideRoleLabel } from "@/lib/celeventic-guide/guide-chrome-i18n";
import { localizeAdminGuideStatus } from "@/lib/dashboard/organizer-chrome-i18n";

type GuideRow = {
  id: string;
  slug: string;
  title: string;
  role: string;
  category: string;
  status: string;
  featured: boolean;
  adminOnly: boolean;
  sortOrder: number;
  hasVideo: boolean;
  stepCount: number;
};

export function AdminGuidesClient() {
  const { t } = useLocale();
  const [guides, setGuides] = useState<GuideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [analytics, setAnalytics] = useState<{ totals: { views: number; yes: number; no: number }; guides: Array<{ slug: string; title: string; viewCount: number; helpfulYes: number; helpfulNo: number }> } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, status]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const query = debouncedQ ? `&q=${encodeURIComponent(debouncedQ)}` : "";
    const statusQuery = status ? `&status=${encodeURIComponent(status)}` : "";
    void fetch(`/api/admin/guides?page=${page}&limit=${ADMIN_TABLE_LIMIT}${query}${statusQuery}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !Array.isArray(data.items)) {
          setError(t("dashboard.admin_guides_load_error"));
          setGuides([]);
          return;
        }
        const items = data.items as GuideRow[];
        setGuides(items);
        setPages(typeof data.pages === "number" ? data.pages : 1);
        setTotal(typeof data.total === "number" ? data.total : 0);
        const returned = Number(data.page);
        if (Number.isFinite(returned)) {
          setPage((current) => (current === returned ? current : returned));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(t("dashboard.admin_guides_load_error"));
          setGuides([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, debouncedQ, status, reloadKey, t]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/admin/guides/analytics");
        if (res.ok) setAnalytics(await res.json());
      } catch { /* ignore */ }
    })();
  }, [reloadKey]);

  const refresh = () => setReloadKey((current) => current + 1);

  const seed = async () => {
    setBusy(true);
    try {
      await fetch("/api/admin/guides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed" }),
      });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (id: string, nextStatus: string) => {
    await fetch(`/api/admin/guides/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    refresh();
  };

  const toggleFeatured = async (g: GuideRow) => {
    await fetch(`/api/admin/guides/${g.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ featured: !g.featured }),
    });
    refresh();
  };

  const duplicate = async (id: string) => {
    await fetch(`/api/admin/guides/${id}/duplicate`, { method: "POST" });
    refresh();
  };

  const remove = async (id: string) => {
    if (!window.confirm(t("dashboard.admin_guides_delete_confirm"))) return;
    const res = await fetch(`/api/admin/guides/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError(t("dashboard.admin_guides_delete_error"));
      return;
    }
    refresh();
  };

  const createDraft = async () => {
    const title = t("dashboard.admin_guides_new_title", {
      date: new Date().toISOString().slice(0, 10),
    });
    const res = await fetch("/api/admin/guides", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        summary: t("dashboard.admin_guides_draft_summary"),
        role: "ORGANIZER",
        category: "PLATFORM",
        status: "DRAFT",
      }),
    });
    const data = await res.json();
    if (data.guide?.id) window.location.href = `/admin/guides/${data.guide.id}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("dashboard.admin_guides_title")}
        subtitle={t("dashboard.admin_guides_lede")}
      />

      <div className="flex flex-wrap gap-2 items-center">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("dashboard.admin_guides_filter")}
          className="max-w-xs"
          aria-label={t("dashboard.admin_guides_search")}
        />
        <select
          className="rounded-md border border-slate-200 px-2 py-2 text-sm"
          value={status}
          aria-label={t("dashboard.admin_guides_status")}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{t("dashboard.admin_guides_all_status")}</option>
          <option value="DRAFT">{localizeAdminGuideStatus("DRAFT", t)}</option>
          <option value="PUBLISHED">{localizeAdminGuideStatus("PUBLISHED", t)}</option>
          <option value="ARCHIVED">{localizeAdminGuideStatus("ARCHIVED", t)}</option>
        </select>
        <Button type="button" onClick={createDraft}>
          <Plus className="h-4 w-4 mr-1.5" /> {t("dashboard.admin_guides_new")}
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={seed}>
          <RefreshCw className="h-4 w-4 mr-1.5" /> {t("dashboard.admin_guides_seed")}
        </Button>
      </div>

      {analytics ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 grid sm:grid-cols-3 gap-4 text-sm">
          <div><p className="text-slate-500">{t("dashboard.admin_guides_views")}</p><p className="text-2xl font-semibold">{analytics.totals.views}</p></div>
          <div><p className="text-slate-500">{t("dashboard.admin_guides_yes")}</p><p className="text-2xl font-semibold">{analytics.totals.yes}</p></div>
          <div><p className="text-slate-500">{t("dashboard.admin_guides_no")}</p><p className="text-2xl font-semibold">{analytics.totals.no}</p></div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-slate-500" role="status">
          {t("dashboard.admin_guides_loading")}
        </p>
      ) : guides.length === 0 ? (
        <p className="text-sm text-slate-500" role="status">
          {total > 0 ? t("dashboard.admin_guides_empty_page") : debouncedQ || status ? t("dashboard.admin_guides_empty_filter") : t("dashboard.admin_guides_empty")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">{t("dashboard.admin_guides_title_col")}</th>
                <th className="px-4 py-3 font-medium">{t("dashboard.admin_guides_role")}</th>
                <th className="px-4 py-3 font-medium">{t("dashboard.admin_guides_status")}</th>
                <th className="px-4 py-3 font-medium">{t("dashboard.admin_guides_order")}</th>
                <th className="px-4 py-3 font-medium">{t("dashboard.admin_guides_actions")}</th>
              </tr>
            </thead>
            <tbody>
              {guides.map((g) => (
                <tr key={g.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 flex items-center gap-2">
                      {g.featured && <Star className="h-3.5 w-3.5 text-gold-500 fill-gold-500" />}
                      <Link href={`/admin/guides/${g.id}`} className="hover:text-brand-700">
                        {g.title}
                      </Link>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      /guide/{g.slug}
                      {g.adminOnly ? ` · ${t("dashboard.admin_guides_admin_only")}` : ""}
                      {g.hasVideo ? ` · ${t("dashboard.admin_guides_video")}` : ` · ${t("dashboard.admin_guides_motion")}`}
                      {` · ${t("dashboard.admin_guides_steps", { n: g.stepCount })}`}
                    </p>
                  </td>
                  <td className="px-4 py-3">{localizeGuideRoleLabel(g.role, t)}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded-md border border-slate-200 px-2 py-1"
                      value={g.status}
                      onChange={(e) => void updateStatus(g.id, e.target.value)}
                    >
                      <option value="DRAFT">{localizeAdminGuideStatus("DRAFT", t)}</option>
                      <option value="PUBLISHED">{localizeAdminGuideStatus("PUBLISHED", t)}</option>
                      <option value="ARCHIVED">{localizeAdminGuideStatus("ARCHIVED", t)}</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">{g.sortOrder}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <Button type="button" size="sm" variant="ghost" asChild>
                        <Link href={`/guide/${g.slug}`} target="_blank">
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => void toggleFeatured(g)}>
                        <Star className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => void duplicate(g.id)}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="outline" asChild>
                        <Link href={`/admin/guides/${g.id}`}>{t("dashboard.admin_guides_edit")}</Link>
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => void remove(g.id)}>
                        {t("dashboard.admin_guides_delete")}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label={t("dashboard.admin_guides_pages")} className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-slate-500">
            {t("dashboard.admin_guides_page_of", { page, pages })}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            {t("dashboard.admin_guides_prev")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage((current) => Math.min(pages, current + 1))}
          >
            {t("dashboard.admin_guides_next")}
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
