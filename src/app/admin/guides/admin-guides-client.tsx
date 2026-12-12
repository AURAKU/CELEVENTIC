"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Eye, Plus, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { ADMIN_TABLE_LIMIT } from "@/lib/pagination";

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
  const [guides, setGuides] = useState<GuideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [analytics, setAnalytics] = useState<{ totals: { views: number; yes: number; no: number }; guides: Array<{ slug: string; title: string; viewCount: number; helpfulYes: number; helpfulNo: number }> } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const query = debouncedQ ? `&q=${encodeURIComponent(debouncedQ)}` : "";
    void fetch(`/api/admin/guides?page=${page}&limit=${ADMIN_TABLE_LIMIT}${query}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const items = Array.isArray(data.items) ? data.items : [];
        setGuides(items);
        setPages(typeof data.pages === "number" ? data.pages : 1);
        setTotal(typeof data.total === "number" ? data.total : 0);
        const returned = Number(data.page);
        if (Number.isFinite(returned)) {
          setPage((current) => (current === returned ? current : returned));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, debouncedQ, reloadKey]);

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

  const setStatus = async (id: string, status: string) => {
    await fetch(`/api/admin/guides/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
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

  const createDraft = async () => {
    const title = `New guide ${new Date().toISOString().slice(0, 10)}`;
    const res = await fetch("/api/admin/guides", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        summary: "Draft guide",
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
        title="Celeventic Guide"
        subtitle="Create, publish, and feature Learn Celeventic tutorials."
      />

      <div className="flex flex-wrap gap-2 items-center">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter guides…"
          className="max-w-xs"
        />
        <Button type="button" onClick={createDraft}>
          <Plus className="h-4 w-4 mr-1.5" /> New draft
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={seed}>
          <RefreshCw className="h-4 w-4 mr-1.5" /> Seed catalog
        </Button>
      </div>

      {analytics ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 grid sm:grid-cols-3 gap-4 text-sm">
          <div><p className="text-slate-500">Total views</p><p className="text-2xl font-semibold">{analytics.totals.views}</p></div>
          <div><p className="text-slate-500">Helpful yes</p><p className="text-2xl font-semibold">{analytics.totals.yes}</p></div>
          <div><p className="text-slate-500">Not really</p><p className="text-2xl font-semibold">{analytics.totals.no}</p></div>
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : guides.length === 0 ? (
        <p className="text-sm text-slate-500">
          {total > 0 ? "No guides on this page." : "No guides yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Actions</th>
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
                      {g.adminOnly ? " · admin only" : ""}
                      {g.hasVideo ? " · video" : " · motion"}
                      {` · ${g.stepCount} steps`}
                    </p>
                  </td>
                  <td className="px-4 py-3">{g.role}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded-md border border-slate-200 px-2 py-1"
                      value={g.status}
                      onChange={(e) => void setStatus(g.id, e.target.value)}
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="ARCHIVED">ARCHIVED</option>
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
                        <Link href={`/admin/guides/${g.id}`}>Edit</Link>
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
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={page >= pages}
            onClick={() => setPage((current) => Math.min(pages, current + 1))}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
