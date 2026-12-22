"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  listCollections,
  listDiscoverableCategories,
  listPremiumTemplates,
  queryPremiumTemplates,
  type TicketFormatId,
} from "@/lib/ticketing-studio/catalog";
import { ticketCategoryLabel } from "@/lib/ticketing-studio/catalog/category-labels";
import {
  readTemplatePrefs,
  rememberTemplate,
  toggleFavorite,
  writeTemplatePrefs,
  type TemplatePrefs,
} from "@/lib/ticketing-studio/catalog/prefs";
import { createTicketSnapshot, syntheticTicketContext, type TicketFormat } from "@/lib/ticketing-studio/model";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;
const SAMPLE = syntheticTicketContext();

function previewScale(format: TicketFormat) {
  if (format === "portrait") return 0.14;
  if (format === "landscape") return 0.1;
  return 0.15;
}

/**
 * Template-first Ticketing catalogue — mirrors Invitation Catalogue discovery.
 * `public` = browse without an account (landing /tickets/catalogue).
 * `dashboard` = signed-in host surface (/dashboard/tickets).
 */
export function TicketCatalogueClient({
  variant = "dashboard",
}: {
  variant?: "dashboard" | "public";
} = {}) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isPublic = variant === "public";
  const previewBase = isPublic ? "/tickets/catalogue/preview" : "/dashboard/tickets/preview";

  const collections = useMemo(() => listCollections().filter((c) => c.publication === "published"), []);
  const categories = useMemo(
    () => listDiscoverableCategories(listPremiumTemplates()),
    []
  );
  const allowedIds = useMemo(
    () => listPremiumTemplates().filter((t) => t.publication === "published").map((t) => t.id),
    []
  );
  const publishedCount = allowedIds.length;

  const q = searchParams.get("q") ?? "";
  const collectionId = searchParams.get("collection") ?? "";
  const category = searchParams.get("category") ?? "";
  const format = (searchParams.get("format") as TicketFormat | null) ?? "portrait";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const view = searchParams.get("view") ?? "all"; // all | favorites | recent | featured

  const [searchInput, setSearchInput] = useState(q);
  const [prefs, setPrefs] = useState<TemplatePrefs>({ favorites: [], recent: [] });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPrefs(readTemplatePrefs(window.localStorage, allowedIds));
    setReady(true);
  }, [allowedIds]);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    if (searchInput === q) return;
    const id = window.setTimeout(() => setParams({ q: searchInput || null, page: null }), 300);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function setParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const idFilter =
    view === "favorites" ? prefs.favorites : view === "recent" ? prefs.recent : undefined;

  const featuredIds =
    view === "featured"
      ? listPremiumTemplates()
          .filter((t) => t.publication === "published" && t.collectionId === "elite")
          .map((t) => t.id)
      : undefined;

  const result = queryPremiumTemplates({
    query: q,
    collectionId: collectionId || undefined,
    category: category || undefined,
    format: (["portrait", "landscape", "compact"] as TicketFormatId[]).includes(format)
      ? format
      : "portrait",
    publication: "published",
    ids: featuredIds ?? idFilter,
    page,
    limit: PAGE_SIZE,
  });

  function persist(next: TemplatePrefs) {
    setPrefs(writeTemplatePrefs(window.localStorage, next, allowedIds));
  }

  function openStudioWithTemplate(id: string) {
    persist(rememberTemplate(prefs, id));
    const studio = `/dashboard/ticketing/studio?template=${encodeURIComponent(id)}&format=${encodeURIComponent(format)}`;
    if (isPublic) {
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(studio)}`);
      return;
    }
    router.push(studio);
  }

  const secondary = isPublic
    ? [
        {
          href: "/auth/login?callbackUrl=%2Ftickets%2Fmy",
          label: t("ticketing.cat_my_tickets") || "My purchased tickets",
        },
        {
          href: "/auth/login?callbackUrl=%2Fdashboard%2Ftickets%2Fmanage",
          label: t("ticketing.cat_manage") || "Manage campaigns",
        },
        {
          href: "/auth/login?callbackUrl=%2Fdashboard%2Fticketing%2Fstudio",
          label: t("ticketing.cat_my_designs") || "My ticket designs",
        },
        {
          href: "/guide/tickets-organizer",
          label: t("ticketing.cat_guide") || "Ticketing Guide",
        },
      ]
    : [
        {
          href: "/tickets/my",
          label: t("ticketing.cat_my_tickets") || "My purchased tickets",
        },
        {
          href: "/dashboard/tickets/manage",
          label: t("ticketing.cat_manage") || "Manage campaigns",
        },
        {
          href: "/dashboard/ticketing/studio",
          label: t("ticketing.cat_my_designs") || "My ticket designs",
        },
        {
          href: "/guide/tickets-organizer",
          label: t("ticketing.cat_guide") || "Ticketing Guide",
        },
      ];

  return (
    <div className="space-y-5" data-ticket-catalogue="primary">
      <header className="space-y-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">
            {t("ticketing.cat_eyebrow") || "Celeventic · Ticketing"}
          </p>
          <h1 className="page-heading mt-1">
            {t("ticketing.cat_title") || "Ticket Template Catalogue"}
          </h1>
          <p className="page-subtitle mt-1 max-w-2xl">
            {t("ticketing.cat_intro") ||
              "Explore designed ticket templates first — then customize in Ticket Studio and configure sales."}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {publishedCount}{" "}
            {t("ticketing.cat_published_count") || "published templates"} · {collections.length}{" "}
            {t("ticketing.cat_collections") || "collections"}
          </p>
        </div>
        <nav
          aria-label={t("ticketing.cat_secondary_nav") || "Ticketing shortcuts"}
          className="flex flex-wrap gap-2"
        >
          {secondary.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-[#0B8A83]/40 hover:text-[#0B6E68] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1.4fr)_minmax(12rem,1fr)_minmax(12rem,1fr)]">
        <label className="min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300 sm:col-span-2 xl:col-span-1">
          {t("ticketing.cat_search") || "Search"}
          <input
            aria-label={t("ticketing.cat_search") || "Search templates"}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            placeholder={t("ticketing.cat_search_ph") || "Title or collection"}
          />
        </label>
        <label className="min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300">
          {t("ticketing.cat_collection") || "Collection"}
          <select
            aria-label={t("ticketing.cat_collection") || "Collection"}
            value={collectionId}
            onChange={(e) => setParams({ collection: e.target.value || null, page: null })}
            className="mt-1 min-h-11 w-full min-w-[12rem] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t("ticketing.cat_all_collections") || "All collections"}</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300">
          {t("ticketing.cat_category") || "Category"}
          <select
            aria-label={t("ticketing.cat_category") || "Category"}
            value={category}
            onChange={(e) => setParams({ category: e.target.value || null, page: null })}
            className="mt-1 min-h-11 w-full min-w-[12rem] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">{t("ticketing.cat_all_categories") || "All categories"}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {ticketCategoryLabel(c, locale)}
              </option>
            ))}
          </select>
        </label>
        <div className="min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300 sm:col-span-2 xl:col-span-3">
          {t("ticketing.cat_format") || "Format"}
          <div className="mt-1 flex flex-wrap gap-1">
            {(["portrait", "landscape", "compact"] as TicketFormatId[]).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={format === item}
                className={cn(
                  "min-h-11 rounded-full border px-3 text-sm capitalize",
                  format === item
                    ? "border-[#0B8A83] bg-[#0B8A83] text-white"
                    : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
                )}
                onClick={() => setParams({ format: item, page: null })}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-end gap-1 sm:col-span-2 xl:col-span-3">
          {(
            [
              ["all", t("ticketing.cat_view_all") || "All"],
              ["featured", t("ticketing.cat_view_featured") || "Featured"],
              ["favorites", t("ticketing.cat_view_saved") || "Saved"],
              ["recent", t("ticketing.cat_view_recent") || "Recent"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              className={cn(
                "min-h-11 rounded-full border px-3 text-sm",
                view === id
                  ? "border-amber-500/60 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
                  : "border-slate-200 dark:border-slate-700"
              )}
              onClick={() => setParams({ view: id === "all" ? null : id, page: null })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!ready ? (
        <p className="text-sm text-slate-500">{t("ticketing.cat_loading") || "Loading templates…"}</p>
      ) : result.total === 0 ? (
        <p
          className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300"
          role="status"
        >
          {view === "favorites"
            ? t("ticketing.cat_empty_saved") || "No saved templates yet."
            : view === "recent"
              ? t("ticketing.cat_empty_recent") || "No recently used templates yet."
              : t("ticketing.cat_empty") || "No templates match these filters."}
        </p>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {result.items.map((template) => {
              const snapshot = createTicketSnapshot(template.id, format);
              const favorite = prefs.favorites.includes(template.id);
              return (
                <li
                  key={template.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
                  data-premium-template={template.id}
                >
                  <div className="overflow-hidden rounded-xl bg-slate-950 p-2">
                    <TemplateCanvas
                      canvas={snapshot.schema.canvas}
                      blocks={snapshot.schema.blocks}
                      context={SAMPLE}
                      scale={previewScale(format)}
                      interactive={false}
                      qrSrc="/api/ticketing/studio/qr"
                      emptyImageLabel="Artwork"
                      emptyLogoLabel="Sponsor"
                    />
                  </div>
                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0B8A83]">
                    {ticketCategoryLabel(template.category, locale)}
                  </p>
                  <h2 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {template.title}
                  </h2>
                  <p className="mt-1 min-h-10 text-xs leading-5 text-slate-600 dark:text-slate-300">
                    {template.description}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {template.formats.join(" · ")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={`${previewBase}/${encodeURIComponent(template.id)}?format=${encodeURIComponent(format)}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:border-[#0B8A83]/50 dark:border-slate-700 dark:text-slate-100"
                    >
                      {t("ticketing.cat_preview") || "Preview"}
                    </Link>
                    <button
                      type="button"
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#0B8A83] px-3 text-sm font-semibold text-white hover:bg-[#0a7a74]"
                      onClick={() => openStudioWithTemplate(template.id)}
                    >
                      {t("ticketing.cat_use") || "Use this template"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={favorite}
                      aria-label={
                        favorite
                          ? `Remove ${template.title} from favorites`
                          : `Save ${template.title}`
                      }
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-3 text-sm dark:border-slate-700"
                      onClick={() => persist(toggleFavorite(prefs, template.id))}
                    >
                      {favorite
                        ? t("ticketing.cat_saved") || "Saved"
                        : t("ticketing.cat_save") || "Save"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
            <button
              type="button"
              className="min-h-11 rounded-xl border border-slate-200 px-3 disabled:opacity-40 dark:border-slate-700"
              disabled={result.page <= 1}
              onClick={() => setParams({ page: String(result.page - 1) })}
            >
              {t("ticketing.cat_prev") || "Previous"}
            </button>
            <span>
              {t("ticketing.cat_page") || "Page"} {result.page} / {result.pages}
            </span>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-slate-200 px-3 disabled:opacity-40 dark:border-slate-700"
              disabled={!result.hasMore}
              onClick={() => setParams({ page: String(result.page + 1) })}
            >
              {t("ticketing.cat_next") || "Next"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
