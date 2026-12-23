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

const PAGE_SIZE = 4;
const SAMPLE = syntheticTicketContext();

function previewScale(format: TicketFormat) {
  if (format === "portrait") return 0.15;
  if (format === "landscape") return 0.11;
  return 0.16;
}

export function TicketTemplateLibrary({ onUse }: { onUse: (id: string, format: TicketFormat) => void }) {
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
      setError(cause instanceof Error ? cause.message : "This template could not be opened");
    }
  }

  return (
    <section className="border-b border-white/10 px-4 py-4 lg:px-6" data-ticket-library="premium" aria-labelledby="premium-template-heading">
      <style>{`@media (prefers-reduced-motion: no-preference) { .ticket-template-card { animation: ticket-card-in 240ms ease; } [data-ticket-motion="glow"] { animation: ticket-glow 2.8s ease-in-out infinite; } } @keyframes ticket-card-in { from { opacity: 0; } to { opacity: 1; } } @keyframes ticket-glow { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }`}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="premium-template-heading" className="font-serif text-xl text-white">Premium collections</h2>
          <p className="max-w-3xl text-sm text-slate-400">{publishedCount} published templates across {collections.length - preparing.length} collections. {preparing.length} collections are in preparation and have no templates yet.</p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-12">
        <label className="text-xs text-slate-300 xl:col-span-3">
          Search
          <input aria-label="Search templates" value={query} onChange={(event) => setQuery(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2" placeholder="Search title or collection" />
        </label>
        <label className="text-xs text-slate-300 xl:col-span-2">
          Collection
          <select aria-label="Template collection" value={collectionId} onChange={(event) => setCollectionId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2">
            <option value="">All collections</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>{collection.title}{collection.publication === "published" ? "" : " (in preparation)"}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-300 xl:col-span-2">
          Event type
          <select aria-label="Event type" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950 px-2">
            <option value="">All event types</option>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <div className="text-xs text-slate-300 xl:col-span-3">
          Format
          <div className="mt-1 flex flex-wrap gap-1 xl:flex-nowrap">
            {(["portrait", "landscape", "compact"] as TicketFormatId[]).map((item) => (
              <button key={item} type="button" aria-pressed={format === item} className="min-h-11 rounded-full border border-white/10 px-3 text-sm capitalize aria-pressed:bg-white aria-pressed:text-slate-950" onClick={() => setFormat(item)}>{item}</button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-2 xl:col-span-2">
          <button type="button" aria-pressed={favoritesOnly} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => { setFavoritesOnly((value) => !value); setRecentOnly(false); }}>Favorites</button>
          <button type="button" aria-pressed={recentOnly} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => { setRecentOnly((value) => !value); setFavoritesOnly(false); }}>Recent</button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-rose-300" role="alert">{error}</p> : null}
      {!ready ? <p className="mt-4 text-sm text-slate-400">Loading templates</p> : null}
      {ready && result.total === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-sm text-slate-300" role="status">
          {selectedCollection && selectedCollection.publication !== "published"
            ? `${selectedCollection.title} is in preparation. No published templates are available in this collection yet.`
            : favoritesOnly
              ? "No favorite templates yet. Mark a published template to keep it here."
              : recentOnly
                ? "No recently used templates yet."
                : "No templates match this search."}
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
                    <button type="button" className="min-h-11 flex-1 rounded-full bg-amber-300 px-3 text-sm font-semibold text-slate-950" onClick={() => openTemplate(template.id)}>Use this template</button>
                    <button type="button" aria-pressed={favorite} aria-label={favorite ? `Remove ${template.title} from favorites` : `Save ${template.title} as a favorite`} className="min-h-11 rounded-full border border-white/10 px-3 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-100" onClick={() => persist(toggleFavorite(prefs, template.id))}>{favorite ? "Saved" : "Save"}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex items-center justify-between text-sm text-slate-300">
            <button type="button" className="min-h-11 rounded-full border border-white/10 px-3 disabled:opacity-40" disabled={result.page <= 1} onClick={() => setPage(result.page - 1)}>Previous</button>
            <span>Page {result.page} of {result.pages}</span>
            <button type="button" className="min-h-11 rounded-full border border-white/10 px-3 disabled:opacity-40" disabled={!result.hasMore} onClick={() => setPage(result.page + 1)}>Next</button>
          </div>
        </>
      ) : null}
    </section>
  );
}
