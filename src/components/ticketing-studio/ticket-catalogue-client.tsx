"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TemplateCanvas } from "@/components/template-engine/template-canvas";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  catalogueHeroFanTemplates,
  listCollections,
  listDiscoverableCategories,
  listPremiumTemplates,
  queryPremiumTemplates,
  selectCatalogueGlance,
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
import styles from "@/components/ticketing-studio/ticket-catalogue.module.css";

const PAGE_SIZE = 24;
const SAMPLE = syntheticTicketContext();

function previewScale(format: TicketFormat, density: "grid" | "rail" | "hero") {
  if (density === "hero") {
    if (format === "portrait") return 0.13;
    if (format === "landscape") return 0.09;
    return 0.16;
  }
  if (density === "rail") {
    if (format === "portrait") return 0.2;
    if (format === "landscape") return 0.14;
    return 0.24;
  }
  if (format === "portrait") return 0.15;
  if (format === "landscape") return 0.1;
  return 0.17;
}

function formatLabel(format: TicketFormatId, t: (key: string) => string) {
  if (format === "portrait") return t("ticketing.lib_format_portrait");
  if (format === "landscape") return t("ticketing.lib_format_landscape");
  return t("ticketing.lib_format_compact");
}

function TicketPreview({
  templateId,
  format,
  density,
  artwork,
  sponsor,
}: {
  templateId: string;
  format: TicketFormat;
  density: "grid" | "rail" | "hero";
  artwork: string;
  sponsor: string;
}) {
  const snapshot = createTicketSnapshot(templateId, format);
  return (
    <TemplateCanvas
      canvas={snapshot.schema.canvas}
      blocks={snapshot.schema.blocks}
      context={SAMPLE}
      scale={previewScale(format, density)}
      interactive={false}
      qrSrc="/api/ticketing/studio/qr"
      emptyImageLabel={artwork}
      emptyLogoLabel={sponsor}
    />
  );
}

function TicketCard({
  templateId,
  title,
  categoryLabel,
  description,
  formatLabels,
  format,
  density,
  previewHref,
  favorite,
  onUse,
  onToggleFavorite,
  t,
}: {
  templateId: string;
  title: string;
  categoryLabel: string;
  description: string;
  formatLabels: string;
  format: TicketFormat;
  density: "grid" | "rail";
  previewHref: string;
  favorite: boolean;
  onUse: () => void;
  onToggleFavorite: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const artwork = t("ticketing.prev_artwork");
  const sponsor = t("ticketing.prev_sponsor");
  return (
    <article
      className={cn(styles.card, density === "grid" && styles.cardGrid)}
      data-premium-template={templateId}
    >
      <div className={styles.stage}>
        <Link
          href={previewHref}
          className={styles.stageLink}
          aria-label={t("ticketing.cat_open_preview_aria", { title })}
        >
          <TicketPreview
            templateId={templateId}
            format={format}
            density={density}
            artwork={artwork}
            sponsor={sponsor}
          />
        </Link>
        {density === "grid" ? (
          <div className={styles.stageActions}>
            <button type="button" className={styles.use} onClick={onUse}>
              {t("ticketing.cat_use")}
            </button>
          </div>
        ) : null}
      </div>
      <div className={styles.body}>
        <p className={styles.kicker}>{categoryLabel}</p>
        <h2 className={styles.name}>{title}</h2>
        {density === "grid" ? (
          <>
            <p className={styles.blurb}>{description}</p>
            <p className={styles.formats}>{formatLabels}</p>
          </>
        ) : null}
        <div className={styles.actions}>
          <button type="button" className={styles.use} onClick={onUse}>
            {t("ticketing.cat_use")}
          </button>
          <Link href={previewHref} className={styles.preview}>
            {t("ticketing.cat_preview")}
          </Link>
          {density === "grid" ? (
            <button
              type="button"
              aria-pressed={favorite}
              aria-label={
                favorite
                  ? t("ticketing.lib_unsave_aria", { title })
                  : t("ticketing.lib_save_aria", { title })
              }
              className={cn(styles.save, favorite && styles.saveOn)}
              onClick={onToggleFavorite}
            >
              {favorite ? t("ticketing.cat_saved") : t("ticketing.cat_save")}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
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
  const categories = useMemo(() => listDiscoverableCategories(listPremiumTemplates()), []);
  const allowedIds = useMemo(
    () => listPremiumTemplates().filter((item) => item.publication === "published").map((item) => item.id),
    []
  );
  const publishedCount = allowedIds.length;

  const q = searchParams.get("q") ?? "";
  const collectionId = searchParams.get("collection") ?? "";
  const category = searchParams.get("category") ?? "";
  const format = (searchParams.get("format") as TicketFormat | null) ?? "portrait";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const view = searchParams.get("view") ?? "all";

  const [searchInput, setSearchInput] = useState(q);
  const [prefs, setPrefs] = useState<TemplatePrefs>({ favorites: [], recent: [] });
  const [ready, setReady] = useState(false);
  const [creatorTickets, setCreatorTickets] = useState<
    Array<{ id: string; name: string; slug: string; licenseType: string; originOfficial: boolean }>
  >([]);

  useEffect(() => {
    setPrefs(readTemplatePrefs(window.localStorage, allowedIds));
    setReady(true);
  }, [allowedIds]);

  useEffect(() => {
    fetch("/api/creators/discover?productType=TICKET&limit=24")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setCreatorTickets(d.data.items ?? []);
      })
      .catch(() => {
        setCreatorTickets([]);
      });
  }, []);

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
          .filter((item) => item.publication === "published" && item.collectionId === "elite")
          .map((item) => item.id)
      : undefined;

  const safeFormat: TicketFormat = (["portrait", "landscape", "compact"] as TicketFormatId[]).includes(
    format
  )
    ? format
    : "portrait";

  const result = queryPremiumTemplates({
    query: q,
    collectionId: collectionId || undefined,
    category: category || undefined,
    format: safeFormat,
    publication: "published",
    ids: featuredIds ?? idFilter,
    page,
    limit: PAGE_SIZE,
  });

  const glanceOpen = view === "all" && !q && !collectionId && !category && page === 1;
  const glanceItems = glanceOpen ? selectCatalogueGlance(12) : [];
  const heroFan = catalogueHeroFanTemplates();
  const showsAtelier =
    collectionId === "atelier" ||
    glanceItems.some((item) => item.collectionId === "atelier") ||
    result.items.some((item) => item.collectionId === "atelier");

  function persist(next: TemplatePrefs) {
    setPrefs(writeTemplatePrefs(window.localStorage, next, allowedIds));
  }

  function openStudioWithTemplate(id: string) {
    persist(rememberTemplate(prefs, id));
    const studio = `/dashboard/ticketing/studio?template=${encodeURIComponent(id)}&format=${encodeURIComponent(safeFormat)}`;
    if (isPublic) {
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(studio)}`);
      return;
    }
    router.push(studio);
  }

  const secondary = isPublic
    ? [
        { href: "/auth/login?callbackUrl=%2Ftickets%2Fmy", label: t("ticketing.cat_my_tickets") },
        {
          href: "/auth/login?callbackUrl=%2Fdashboard%2Ftickets%2Fmanage",
          label: t("ticketing.cat_manage"),
        },
        {
          href: "/auth/login?callbackUrl=%2Fdashboard%2Fticketing%2Fstudio",
          label: t("ticketing.cat_my_designs"),
        },
        { href: "/guide/tickets-organizer", label: t("ticketing.cat_guide") },
      ]
    : [
        { href: "/tickets/my", label: t("ticketing.cat_my_tickets") },
        { href: "/dashboard/tickets/manage", label: t("ticketing.cat_manage") },
        { href: "/dashboard/ticketing/studio", label: t("ticketing.cat_my_designs") },
        { href: "/guide/tickets-organizer", label: t("ticketing.cat_guide") },
      ];

  function previewHref(id: string) {
    return `${previewBase}/${encodeURIComponent(id)}?format=${encodeURIComponent(safeFormat)}`;
  }

  function cardCopy(template: { category: string; description: string; formats: TicketFormatId[] }) {
    return {
      categoryLabel: ticketCategoryLabel(template.category, locale),
      description: template.description,
      formatLabels: template.formats.map((item) => formatLabel(item, t)).join(" · "),
    };
  }

  return (
    <div className={styles.page} data-ticket-catalogue="primary">
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>{t("ticketing.cat_eyebrow")}</p>
          <h1 className={styles.title}>{t("ticketing.cat_title")}</h1>
          <p className={styles.intro}>{t("ticketing.cat_intro")}</p>
          <ol className={styles.journey} aria-label={t("ticketing.cat_journey_aria")}>
            {[
              t("ticketing.cat_step_choose"),
              t("ticketing.cat_step_customize"),
              t("ticketing.cat_step_sell"),
            ].map((label, index) => (
              <li key={label} className={styles.step}>
                <span className={styles.stepNum} aria-hidden>
                  {index + 1}
                </span>
                <span className={styles.stepLabel}>{label}</span>
              </li>
            ))}
          </ol>
          <p className={styles.meta}>
            {publishedCount} {t("ticketing.cat_published_count")} · {collections.length}{" "}
            {t("ticketing.cat_collections")}
          </p>
          {showsAtelier ? <p className={styles.note}>{t("ticketing.atelier_review_note")}</p> : null}
          <nav aria-label={t("ticketing.cat_secondary_nav")} className={styles.shortcuts}>
            {secondary.map((item) => (
              <Link key={item.href} href={item.href} className={styles.shortcut}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        {heroFan.length > 0 ? (
          <div className={styles.fan} role="group" aria-label={t("ticketing.cat_hero_fan_aria")}>
            {heroFan.map((template) => (
              <div key={template.id} className={styles.fanTicket}>
                <TicketPreview
                  templateId={template.id}
                  format="portrait"
                  density="hero"
                  artwork={t("ticketing.prev_artwork")}
                  sponsor={t("ticketing.prev_sponsor")}
                />
              </div>
            ))}
          </div>
        ) : null}
      </header>

      <div className={styles.toolbar} data-ticket-catalogue-toolbar="">
        <input
          aria-label={t("ticketing.cat_search")}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className={styles.search}
          placeholder={t("ticketing.cat_search_ph")}
        />
        <div className={styles.filters}>
          <select
            aria-label={t("ticketing.cat_collection")}
            value={collectionId}
            onChange={(e) => setParams({ collection: e.target.value || null, page: null })}
            className={styles.select}
          >
            <option value="">{t("ticketing.cat_all_collections")}</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            aria-label={t("ticketing.cat_category")}
            value={category}
            onChange={(e) => setParams({ category: e.target.value || null, page: null })}
            className={styles.select}
          >
            <option value="">{t("ticketing.cat_all_categories")}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {ticketCategoryLabel(c, locale)}
              </option>
            ))}
          </select>
          {(["portrait", "landscape", "compact"] as TicketFormatId[]).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={safeFormat === item}
              className={cn(styles.chip, safeFormat === item && styles.chipOn)}
              onClick={() => setParams({ format: item, page: null })}
            >
              {formatLabel(item, t)}
            </button>
          ))}
          {(
            [
              ["all", t("ticketing.cat_view_all")],
              ["featured", t("ticketing.cat_view_featured")],
              ["favorites", t("ticketing.cat_view_saved")],
              ["recent", t("ticketing.cat_view_recent")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              className={cn(styles.chip, view === id && styles.chipGold)}
              onClick={() => setParams({ view: id === "all" ? null : id, page: null })}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          className={styles.collectionRail}
          role="toolbar"
          aria-label={t("ticketing.cat_browse_collections")}
        >
          <button
            type="button"
            aria-pressed={!collectionId}
            className={styles.collectionChip}
            onClick={() => setParams({ collection: null, page: null })}
          >
            {t("ticketing.cat_all_collections")}
          </button>
          {collections.map((collection) => (
            <button
              key={collection.id}
              type="button"
              aria-pressed={collectionId === collection.id}
              className={styles.collectionChip}
              onClick={() =>
                setParams({
                  collection: collectionId === collection.id ? null : collection.id,
                  page: null,
                })
              }
            >
              {collection.title}
            </button>
          ))}
        </div>
      </div>

      {glanceItems.length > 0 ? (
        <section className={styles.railWrap} data-ticket-catalogue-rail="">
          <div className={styles.railHead}>
            <h2 className={styles.railLabel}>{t("ticketing.cat_glance")}</h2>
            <p className={styles.railHint}>{t("ticketing.cat_glance_hint")}</p>
          </div>
          <div className={styles.rail}>
            {glanceItems.map((template) => (
              <div key={template.id} className={styles.railCard}>
                <TicketCard
                  templateId={template.id}
                  title={template.title}
                  {...cardCopy(template)}
                  format={safeFormat}
                  density="rail"
                  previewHref={previewHref(template.id)}
                  favorite={prefs.favorites.includes(template.id)}
                  onUse={() => openStudioWithTemplate(template.id)}
                  onToggleFavorite={() => persist(toggleFavorite(prefs, template.id))}
                  t={t}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {!ready ? (
        <p className={styles.loading}>{t("ticketing.cat_loading")}</p>
      ) : result.total === 0 ? (
        <p className={styles.empty} role="status">
          {view === "favorites"
            ? t("ticketing.cat_empty_saved")
            : view === "recent"
              ? t("ticketing.cat_empty_recent")
              : t("ticketing.cat_empty")}
        </p>
      ) : (
        <>
          <div className={styles.gridHead}>
            <h2 className={styles.railLabel}>{t("ticketing.cat_results")}</h2>
            <p className={styles.railHint}>
              {t("ticketing.cat_showing", { shown: result.items.length, total: result.total })}
            </p>
          </div>
          <ul className={styles.grid} data-ticket-catalogue-grid="">
            {result.items.map((template) => (
              <li key={template.id}>
                <TicketCard
                  templateId={template.id}
                  title={template.title}
                  {...cardCopy(template)}
                  format={safeFormat}
                  density="grid"
                  previewHref={previewHref(template.id)}
                  favorite={prefs.favorites.includes(template.id)}
                  onUse={() => openStudioWithTemplate(template.id)}
                  onToggleFavorite={() => persist(toggleFavorite(prefs, template.id))}
                  t={t}
                />
              </li>
            ))}
          </ul>
          <div className={styles.pager}>
            <button
              type="button"
              disabled={result.page <= 1}
              onClick={() => setParams({ page: String(result.page - 1) })}
            >
              {t("ticketing.cat_prev")}
            </button>
            <span>
              {t("ticketing.cat_page")} {result.page} / {result.pages}
            </span>
            <button
              type="button"
              disabled={!result.hasMore}
              onClick={() => setParams({ page: String(result.page + 1) })}
            >
              {t("ticketing.cat_next")}
            </button>
          </div>
        </>
      )}
      {creatorTickets.length > 0 ? (
        <section className={styles.railWrap} data-ticket-catalogue-creator="">
          <h2 className={styles.railLabel}>{t("sellers.catalogue_creator_tickets")}</h2>
          <ul className={styles.grid}>
            {creatorTickets.map((item) => (
              <li key={item.id} className={styles.card}>
                <p className={styles.blurb}>{item.name}</p>
                <Link className={styles.use} href={`/dashboard/design-studio/marketplace`}>
                  {t("creators.use_template")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
