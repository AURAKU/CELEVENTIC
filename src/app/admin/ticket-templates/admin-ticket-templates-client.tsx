"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import {
  ELITE_VISUAL_REVIEW,
  listCollections,
  listPremiumTemplates,
  templateCategoryTags,
} from "@/lib/ticketing-studio/catalog";
import {
  COLLECTION_PRESENTATION_DEFAULTS,
  TICKET_PRESENTATION_STYLES,
} from "@/lib/ticketing-studio/presentation-styles";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

export function AdminTicketTemplatesClient() {
  const templates = useMemo(() => listPremiumTemplates(), []);
  const collections = useMemo(() => listCollections(), []);
  const [q, setQ] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [publication, setPublication] = useState<"all" | "published" | "draft" | "archived">("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return templates.filter((template) => {
      if (publication !== "all" && template.publication !== publication) return false;
      if (collectionId && template.collectionId !== collectionId) return false;
      if (!needle) return true;
      const tags = templateCategoryTags(template).join(" ");
      return [template.id, template.title, template.description, template.category, tags]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [templates, q, collectionId, publication]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const counts = useMemo(() => {
    const byPub = { published: 0, draft: 0, archived: 0 };
    for (const template of templates) byPub[template.publication] += 1;
    return byPub;
  }, [templates]);

  return (
    <div className="space-y-6">
      <AdminToolbar
        title="Ticket Templates"
        subtitle="Authoritative premium ticket catalogue inventory. Publish/unpublish remains catalog-code controlled — no live ticket or payment records are changed here. Atelier flagships await founder creative approval."
        count={templates.length}
      />

      <div className="rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-950">
        <p className="font-semibold">Creative transformation</p>
        <p className="mt-1 text-teal-900/80">
          Review the 12 Atelier flagships, DNA records, class families, and working previews before any catalogue-wide rollout.
        </p>
        <Link href="/admin/ticket-creative-review" className="mt-2 inline-block font-semibold text-[#0B8A83] hover:underline">
          Open Atelier creative review →
        </Link>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{templates.length}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Published</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{counts.published}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Draft / archived</p>
          <p className="mt-1 text-2xl font-semibold text-slate-700">
            {counts.draft + counts.archived}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Elite review</p>
          <p className="mt-1 text-sm font-semibold text-amber-800">
            {ELITE_VISUAL_REVIEW.status === "open" ? "Open — visual QA pending" : "Closed"}
          </p>
        </div>
      </div>

      <div className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-3">
        <label className="text-xs font-medium text-slate-600">
          Search
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
            placeholder="Title, id, category"
          />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Collection
          <select
            value={collectionId}
            onChange={(e) => {
              setCollectionId(e.target.value);
              setPage(1);
            }}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-2 text-sm"
          >
            <option value="">All collections</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Publication
          <select
            value={publication}
            onChange={(e) => {
              setPublication(e.target.value as typeof publication);
              setPage(1);
            }}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-2 text-sm"
          >
            <option value="all">All</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Template</th>
              <th className="px-3 py-3">Collection</th>
              <th className="px-3 py-3">Categories</th>
              <th className="px-3 py-3">Formats</th>
              <th className="px-3 py-3">Presentation</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {slice.map((template) => {
              const collection = collections.find((c) => c.id === template.collectionId);
              const tags = templateCategoryTags(template);
              return (
                <tr key={template.id} className="border-b border-slate-100 align-top">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-slate-900">{template.title}</p>
                    <p className="text-xs text-slate-500">{template.id}</p>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{collection?.title ?? template.collectionId}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px]",
                            tag === template.category
                              ? "bg-[#0B8A83]/10 text-[#0B6E68]"
                              : "bg-slate-100 text-slate-600"
                          )}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-slate-700">{template.formats.join(", ")}</td>
                  <td className="px-3 py-3 text-xs text-slate-700">
                    {TICKET_PRESENTATION_STYLES[
                      COLLECTION_PRESENTATION_DEFAULTS[template.collectionId] ?? "classic"
                    ].label.en}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                        template.publication === "published"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-amber-50 text-amber-900"
                      )}
                    >
                      {template.publication}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-1">
                      <Link
                        href={`/tickets/catalogue/preview/${encodeURIComponent(template.id)}`}
                        className="text-xs font-semibold text-[#0B8A83] hover:underline"
                        target="_blank"
                      >
                        Public preview
                      </Link>
                      <Link
                        href={`/admin/ticket-creative-review`}
                        className="text-xs font-semibold text-slate-600 hover:underline"
                      >
                        Creative review
                      </Link>
                      <Link
                        href={`/dashboard/ticketing/studio?template=${encodeURIComponent(template.id)}`}
                        className="text-xs font-semibold text-slate-600 hover:underline"
                      >
                        Open Studio
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <button
          type="button"
          className="min-h-11 rounded-xl border border-slate-200 px-3 disabled:opacity-40"
          disabled={safePage <= 1}
          onClick={() => setPage(safePage - 1)}
        >
          Previous
        </button>
        <span>
          Page {safePage} / {pages} · {filtered.length} templates
        </span>
        <button
          type="button"
          className="min-h-11 rounded-xl border border-slate-200 px-3 disabled:opacity-40"
          disabled={safePage >= pages}
          onClick={() => setPage(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
