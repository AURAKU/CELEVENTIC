"use client";

import { useEffect, useMemo, useState } from "react";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import {
  listCollections,
  listPremiumTemplates,
  queryPremiumTemplates,
  type TicketFormatId,
} from "@/lib/ticketing-studio/catalog";
import { readTemplatePrefs, rememberTemplate, toggleFavorite, writeTemplatePrefs, type TemplatePrefs } from "@/lib/ticketing-studio/catalog/prefs";
import { createTicketSnapshot, syntheticTicketContext, type TicketFormat } from "@/lib/ticketing-studio/model";
import { useLocale } from "@/components/i18n/locale-provider";

const PAGE_SIZE = 4;
const SAMPLE = syntheticTicketContext();

function previewScale(format: TicketFormat) {
  if (format === "portrait") return 0.15;
  if (format === "landscape") return 0.11;
  return 0.16;
}

export function TicketTemplateLibrary({ onUse }: { onUse: (id: string, format: TicketFormat) => void }) {
  const { t } = useLocale();
  const collections = useMemo(() => listCollections(), []);
  const categories = useMemo(() => [...new Set(collections.map((collection) => collection.category))], [collections]);
  const allowedIds = useMemo(() => listPremiumTemplates().map((template) => template.id), []);
  const [query, setQuery] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [category, setCategory] = useState("");
  const [format, setFormat] = useState<TicketFormat>("portrait");
  const [page, setPage] = useState(1);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [recentOnly, setRecentOnly] = useState(false);
  const [prefs, setPrefs] = useState<TemplatePrefs>({ favorites: [], recent: [] });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPrefs(readTemplatePrefs(window.localStorage, allowedIds));
    setReady(true);
  }, [allowedIds]);

  useEffect(() => {
    setPage(1);
  }, [query, collectionId, category, format, favoritesOnly, recentOnly]);

  const selectedCollection = collections.find((collection) => collection.id === collectionId) ?? null;
  const idFilter = favoritesOnly ? prefs.favorites : recentOnly ? prefs.recent : undefined;
  const result = queryPremiumTemplates({
    query,
    collectionId: collectionId || undefined,
    category: category || undefined,
    format,
    publication: "published",
    ids: idFilter,
    page,
    limit: PAGE_SIZE,
  });
  const publishedCount = listPremiumTemplates().filter((template) => template.publication === "published").length;
  const preparing = collections.filter((collection) => collection.publication !== "published");

  function persist(next: TemplatePrefs) {
    setPrefs(writeTemplatePrefs(window.localStorage, next, allowedIds));
  }

  function openTemplate(id: string) {
    try {
      persist(rememberTemplate(prefs, id));
      onUse(id, format);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("ticketing.lib_no_match"));
    }
  }

  return (
    <section className="border-b border-white/10 px-4 py-4 lg:px-6" data-ticket-library="premium" aria-labelledby="premium-template-heading">
      <style>{`@media (prefers-reduced-motion: no-preference) { .ticket-template-card { animation: ticket-card-in 240ms ease; } [data-ticket-motion="glow"] { animation: ticket-glow 2.8s ease-in-out infinite; } } @keyframes ticket-card-in { from { opacity: 0; } to { opacity: 1; } } @keyframes ticket-glow { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }`}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="premium-template-heading" className="font-serif text-xl text-white">{t("ticketing.lib_heading")}</h2>
          <p className="max-w-3xl text-sm text-slate-400">{t("ticketing.lib_summary", { published: publishedCount, collections: collections.length - preparing.length, preparing: preparing.length })}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-12">
        <label className="text-xs text-slate-300 xl:col-span-3">
          {t("ticketing.lib_search")}
          <input aria-label={t("ticketing.lib_search_aria")} value={query} onChange={(event) => setQuery(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2" placeholder={t("ticketing.lib_search_placeholder")} />
        </label>
        <label className="text-xs text-slate-300 xl:col-span-2">
          {t("ticketing.lib_collection")}
          <select aria-label={t("ticketing.lib_collection_aria")} value={collectionId} onChange={(event) => setCollectionId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2">
            <option value="">{t("ticketing.lib_all_collections")}</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>{collection.title}{collection.publication === "published" ? "" : ` ${t("ticketing.lib_in_preparation")}`}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-300 xl:col-span-2">
          {t("ticketing.lib_event_type")}
          <select aria-label={t("ticketing.lib_event_type_aria")} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2">
            <option value="">{t("ticketing.lib_all_event_types")}</option>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <div className="text-xs text-slate-300 xl:col-span-3">
          {t("ticketing.lib_format")}
          <div className="mt-1 flex flex-wrap gap-1 xl:flex-nowrap">
            {(["portrait", "landscape", "compact"] as TicketFormatId[]).map((item) => (
              <button key={item} type="button" aria-pressed={format === item} className="min-h-11 rounded-full border border-white/10 px-3 text-sm capitalize aria-pressed:bg-white aria-pressed:text-slate-950" onClick={() => setFormat(item)}>{t(`ticketing.lib_format_${item}`)}</button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-2 xl:col-span-2">
          <button type="button" aria-pressed={favoritesOnly} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => { setFavoritesOnly((value) => !value); setRecentOnly(false); }}>{t("ticketing.lib_favorites")}</button>
          <button type="button" aria-pressed={recentOnly} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => { setRecentOnly((value) => !value); setFavoritesOnly(false); }}>{t("ticketing.lib_recent")}</button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-rose-300" role="alert">{error}</p> : null}
      {!ready ? <p className="mt-4 text-sm text-slate-400">{t("ticketing.lib_loading")}</p> : null}
      {ready && result.total === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-sm text-slate-300" role="status">
          {selectedCollection && selectedCollection.publication !== "published"
            ? t("ticketing.lib_preparing", { title: selectedCollection.title })
            : favoritesOnly
              ? t("ticketing.lib_no_favorites")
              : recentOnly
                ? t("ticketing.lib_no_recent")
                : t("ticketing.lib_no_match")}
        </p>
      ) : null}
      {ready && result.total > 0 ? (
        <>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {result.items.map((template) => {
              const snapshot = createTicketSnapshot(template.id, format);
              const favorite = prefs.favorites.includes(template.id);
              return (
                <li key={template.id} className="ticket-template-card rounded-2xl border border-white/10 bg-white/5 p-3" data-premium-template={template.id}>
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
                  <h3 className="mt-3 text-sm font-semibold text-white">{template.title}</h3>
                  <p className="mt-1 min-h-10 text-xs leading-5 text-slate-400">{template.description}</p>
                  <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-amber-200/80">{template.category} · v{template.version}</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="min-h-11 flex-1 rounded-full bg-amber-300 px-3 text-sm font-semibold text-slate-950" onClick={() => openTemplate(template.id)}>{t("ticketing.lib_use")}</button>
                    <button type="button" aria-pressed={favorite} aria-label={favorite ? t("ticketing.lib_unsave_aria", { title: template.title }) : t("ticketing.lib_save_aria", { title: template.title })} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => persist(toggleFavorite(prefs, template.id))}>{favorite ? t("ticketing.lib_saved") : t("ticketing.lib_save")}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex items-center justify-between text-sm text-slate-300">
            <button type="button" className="min-h-11 rounded-full border border-white/10 px-3 disabled:opacity-40" disabled={result.page <= 1} onClick={() => setPage(result.page - 1)}>{t("ticketing.lib_previous")}</button>
            <span>{t("ticketing.lib_page", { page: result.page, pages: result.pages })}</span>
            <button type="button" className="min-h-11 rounded-full border border-white/10 px-3 disabled:opacity-40" disabled={!result.hasMore} onClick={() => setPage(result.page + 1)}>{t("ticketing.lib_next")}</button>
          </div>
        </>
      ) : null}
    </section>
  );
}
