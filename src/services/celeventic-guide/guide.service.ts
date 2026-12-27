import { prisma } from "@/lib/prisma";
import type { Prisma, HelpGuide, GuideStep, HelpGuideRole, HelpGuideStatus, HelpGuideCategory, HelpGuideReviewStatus } from "@prisma/client";
import { ADMIN_TABLE_LIMIT, MAX_LIMIT, PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";
import { CELEVENTIC_GUIDE_CATALOG, getCatalogBySlug } from "@/lib/celeventic-guide/catalog";
import {
  parseJsonStringArray,
  sanitizeGuideSlug,
  sanitizeGuideText,
  toJsonStringArray,
} from "@/lib/celeventic-guide/sanitize";
import { isGuidePubliclyVisible, roleFromUserRole } from "@/lib/celeventic-guide/visibility";
import { guideSearchTokens, searchGuides } from "@/lib/celeventic-guide/search";
import { localizedGuestSearchSlugs } from "@/lib/celeventic-guide/guest-guide-search";
import type { AppLocale } from "@/lib/i18n/constants";
import { resolveRelatedGuides } from "@/lib/celeventic-guide/related";
import type { GuideCatalogEntry, GuideCategory, GuideRole } from "@/lib/celeventic-guide/types";
import { isGuideMarkedNew } from "@/lib/celeventic-guide/guide-new";
import { retainGuideVersion } from "@/services/celeventic-guide/versioning.service";
import { resolveGuidePlayback } from "@/lib/celeventic-guide/media";
import {
  isCatalogOwnedGuideCopy,
  localizeGuestGuideCardForLocale,
} from "@/lib/celeventic-guide/guest-article-i18n";

export type HelpGuideWithSteps = HelpGuide & { steps: GuideStep[] };

/** Auto-publish guides whose scheduledPublishAt has elapsed. */
export async function promoteScheduledGuides() {
  const due = await prisma.helpGuide.findMany({
    where: {
      status: "DRAFT",
      scheduledPublishAt: { lte: new Date() },
      adminOnly: false,
    },
    select: { id: true },
  });
  for (const row of due) {
    await prisma.helpGuide.update({
      where: { id: row.id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
  }
  return due.length;
}

function isCatalogPublic(entry: GuideCatalogEntry) {
  return isGuidePubliclyVisible({
    status: entry.status ?? "PUBLISHED",
    adminOnly: !!entry.adminOnly,
  });
}

/** Published catalog slugs that have no database row yet. A draft or archived row counts as seeded. */
export async function countUnseededPublicCatalogGuides(): Promise<number> {
  const slugs = [
    ...new Set(
      CELEVENTIC_GUIDE_CATALOG.filter(isCatalogPublic).map((entry) => sanitizeGuideSlug(entry.slug))
    ),
  ];
  if (!slugs.length) return 0;
  const present = await prisma.helpGuide.count({ where: { slug: { in: slugs } } });
  return Math.max(0, slugs.length - present);
}

type PublicGuideCard = {
  slug: string;
  title: string;
  summary: string;
  role: HelpGuideRole;
  category: HelpGuideCategory;
  featured: boolean;
  posterUrl: string | null;
  thumbnailUrl: string | null;
  hasVideo: boolean;
  stepCount: number;
};

function publicCardFromCatalog(entry: GuideCatalogEntry): PublicGuideCard {
  return {
    slug: entry.slug,
    title: entry.title,
    summary: entry.summary,
    role: entry.role as HelpGuideRole,
    category: entry.category as HelpGuideCategory,
    featured: !!entry.featured,
    posterUrl: entry.posterUrl ?? null,
    thumbnailUrl: entry.thumbnailUrl ?? entry.posterUrl ?? null,
    hasVideo: !!(entry.videoUrl || entry.mp4Url || entry.webmUrl || entry.mobileVideoUrl),
    stepCount: entry.steps.length,
  };
}

function toPublicGuideCard(row: {
  slug: string;
  title: string;
  summary: string;
  role: HelpGuideRole;
  category: HelpGuideCategory;
  featured: boolean;
  posterUrl: string | null;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  _count: { steps: number };
}): PublicGuideCard {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    role: row.role,
    category: row.category,
    featured: row.featured,
    posterUrl: row.posterUrl,
    thumbnailUrl: row.thumbnailUrl ?? row.posterUrl,
    hasVideo: !!row.videoUrl,
    stepCount: row._count.steps,
  };
}

function listCatalogPublicGuides(opts?: {
  role?: GuideRole | string | null;
  category?: string | null;
  q?: string | null;
  viewerRole?: string | null;
  locale?: AppLocale | null;
}): PublicGuideCard[] {
  let rows = CELEVENTIC_GUIDE_CATALOG.filter(isCatalogPublic);
  if (opts?.role) rows = rows.filter((g) => g.role === opts.role);
  if (opts?.category) rows = rows.filter((g) => g.category === opts.category);

  const preferred: GuideRole | null =
    parsePublicGuideRole(opts?.role == null ? null : String(opts.role)) ??
    roleFromUserRole(opts?.viewerRole ?? null);

  if (opts?.q?.trim()) {
    const hits = searchGuides(opts.q, {
      role: preferred,
      catalog: rows,
      locale: opts.locale,
    });
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    return hits
      .map((h) => bySlug.get(h.slug))
      .filter(Boolean)
      .map((g) => withGuideLocale(publicCardFromCatalog(g!), opts?.locale));
  }

  if (preferred && preferred !== "ADMIN") {
    rows = [...rows].sort((a, b) => {
      const ar = a.role === preferred ? 0 : 1;
      const br = b.role === preferred ? 0 : 1;
      if (ar !== br) return ar - br;
      if (!!a.featured !== !!b.featured) return a.featured ? -1 : 1;
      return a.sortOrder - b.sortOrder;
    });
  } else {
    rows = [...rows].sort((a, b) => {
      if (!!a.featured !== !!b.featured) return a.featured ? -1 : 1;
      return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title);
    });
  }

  return rows.map((g) => withGuideLocale(publicCardFromCatalog(g), opts?.locale));
}

function catalogToGuideWithSteps(entry: GuideCatalogEntry): HelpGuideWithSteps {
  const now = new Date();
  const id = `catalog:${entry.slug}`;
  return {
    id,
    slug: entry.slug,
    title: entry.title,
    summary: entry.summary,
    body: entry.body ?? entry.summary,
    role: entry.role as HelpGuideRole,
    category: entry.category as HelpGuideCategory,
    status: (entry.status ?? "PUBLISHED") as HelpGuideStatus,
    sortOrder: entry.sortOrder,
    featured: !!entry.featured,
    adminOnly: !!entry.adminOnly,
    posterUrl: entry.posterUrl ?? null,
    thumbnailUrl: entry.thumbnailUrl ?? entry.posterUrl ?? null,
    videoUrl: entry.videoUrl ?? null,
    mp4Url: entry.mp4Url ?? null,
    webmUrl: entry.webmUrl ?? null,
    mobileVideoUrl: entry.mobileVideoUrl ?? null,
    desktopVideoUrl: entry.desktopVideoUrl ?? null,
    durationSec: entry.durationSec ?? null,
    captionsEnUrl: entry.captionsEnUrl ?? null,
    captionsFrUrl: entry.captionsFrUrl ?? null,
    voiceoverEnUrl: entry.voiceoverEnUrl ?? null,
    voiceoverFrUrl: entry.voiceoverFrUrl ?? null,
    storyboardKey: entry.storyboardKey ?? entry.slug,
    transcript: entry.transcript ?? "",
    narrationScript: entry.narrationScript ?? entry.transcript ?? "",
    a11yDescription: entry.a11yDescription ?? entry.summary,
    videoProductionRequired: entry.videoProductionRequired !== false,
    featureKey: entry.featureKey ?? null,
    lastVerifiedAt: null,
    verifiedAgainstBuild: null,
    verifiedAgainstFeatureVersion: null,
    reviewStatus: (entry.reviewStatus ?? "CURRENT") as HelpGuideReviewStatus,
    synonyms: toJsonStringArray(entry.synonyms ?? []),
    contextRoutes: toJsonStringArray(entry.contextRoutes ?? []),
    ogTitle: entry.ogTitle ?? entry.title,
    ogDescription: entry.ogDescription ?? entry.summary,
    relatedSlugs: toJsonStringArray(entry.relatedSlugs ?? []),
    analyticsEvents: toJsonStringArray(entry.analyticsEvents ?? []),
    isNew: !!entry.isNew,
    newUntil: entry.newUntil ? new Date(entry.newUntil) : null,
    scheduledPublishAt: null,
    viewCount: 0,
    helpfulYes: 0,
    helpfulNo: 0,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
    steps: entry.steps.map((step, index) => ({
      id: `${id}:${index}`,
      guideId: id,
      sortOrder: index,
      title: step.title,
      body: step.body,
      stepType: step.stepType ?? "motion",
      mediaUrl: null,
      motionKey: step.motionKey ?? null,
      durationMs: step.durationMs ?? null,
      createdAt: now,
      updatedAt: now,
    })),
    feedback: [],
    versions: [],
  } as HelpGuideWithSteps;
}

function catalogGuideBySlug(slug: string, opts?: { viewerIsAdmin?: boolean }) {
  const entry = getCatalogBySlug(sanitizeGuideSlug(slug));
  if (!entry) return null;
  const visible = isGuidePubliclyVisible({
    status: entry.status ?? "PUBLISHED",
    adminOnly: !!entry.adminOnly,
  });
  if (!visible) {
    if (opts?.viewerIsAdmin && entry.adminOnly) return catalogToGuideWithSteps(entry);
    return null;
  }
  return catalogToGuideWithSteps(entry);
}

export async function seedCeleventicGuides(options?: { forceUpdate?: boolean; slugs?: string[] }) {
  let created = 0;
  let updated = 0;

  for (const entry of CELEVENTIC_GUIDE_CATALOG) {
    const slug = sanitizeGuideSlug(entry.slug);
    if (options?.slugs && !options.slugs.includes(slug)) continue;
    const existing = await prisma.helpGuide.findUnique({ where: { slug } });
    const hasVideo = !!(entry.videoUrl || entry.mp4Url || entry.webmUrl || entry.mobileVideoUrl);
    const data = {
      title: sanitizeGuideText(entry.title, 200),
      summary: sanitizeGuideText(entry.summary, 500),
      body: sanitizeGuideText(entry.body ?? entry.summary, 8000),
      role: entry.role as HelpGuideRole,
      category: entry.category as HelpGuideCategory,
      status: (entry.status ?? "PUBLISHED") as HelpGuideStatus,
      sortOrder: entry.sortOrder,
      featured: !!entry.featured,
      adminOnly: !!entry.adminOnly,
      posterUrl: entry.posterUrl ?? null,
      thumbnailUrl: entry.thumbnailUrl ?? entry.posterUrl ?? null,
      videoUrl: entry.videoUrl ?? null,
      mp4Url: entry.mp4Url ?? null,
      webmUrl: entry.webmUrl ?? null,
      mobileVideoUrl: entry.mobileVideoUrl ?? null,
      desktopVideoUrl: entry.desktopVideoUrl ?? null,
      durationSec: entry.durationSec ?? null,
      captionsEnUrl: entry.captionsEnUrl ?? null,
      captionsFrUrl: entry.captionsFrUrl ?? null,
      voiceoverEnUrl: entry.voiceoverEnUrl ?? null,
      voiceoverFrUrl: entry.voiceoverFrUrl ?? null,
      storyboardKey: entry.storyboardKey ?? entry.slug,
      transcript: sanitizeGuideText(entry.transcript ?? "", 12000),
      narrationScript: sanitizeGuideText(entry.narrationScript ?? entry.transcript ?? "", 12000),
      a11yDescription: sanitizeGuideText(entry.a11yDescription ?? entry.summary, 500),
      videoProductionRequired: entry.videoProductionRequired !== false && !hasVideo,
      featureKey: entry.featureKey ?? null,
      isNew: !!entry.isNew,
      synonyms: toJsonStringArray(entry.synonyms ?? []),
      contextRoutes: toJsonStringArray(entry.contextRoutes ?? []),
      relatedSlugs: toJsonStringArray(entry.relatedSlugs ?? []),
      analyticsEvents: toJsonStringArray(entry.analyticsEvents ?? []),
      ogTitle: sanitizeGuideText(entry.ogTitle ?? entry.title, 200),
      ogDescription: sanitizeGuideText(entry.ogDescription ?? entry.summary, 300),
      publishedAt: (entry.status ?? "PUBLISHED") === "PUBLISHED" ? new Date() : null,
    };

    let guideId: string;
    if (!existing) {
      const guide = await prisma.helpGuide.create({ data: { slug, ...data } });
      guideId = guide.id;
      created++;
    } else if (options?.forceUpdate) {
      await prisma.helpGuide.update({ where: { id: existing.id }, data });
      guideId = existing.id;
      updated++;
      await prisma.guideStep.deleteMany({ where: { guideId } });
    } else if (await refreshStaleCatalogGuideCopy(existing.id, slug, data, entry.steps)) {
      updated++;
      continue;
    } else {
      continue;
    }

    for (let i = 0; i < entry.steps.length; i++) {
      const step = entry.steps[i];
      await prisma.guideStep.create({
        data: {
          guideId,
          sortOrder: i,
          title: sanitizeGuideText(step.title, 200),
          body: sanitizeGuideText(step.body, 2000),
          stepType: step.stepType ?? "motion",
          motionKey: step.motionKey ?? null,
          durationMs: step.durationMs ?? null,
        },
      });
    }
  }

  return { created, updated, total: CELEVENTIC_GUIDE_CATALOG.length };
}

async function refreshStaleCatalogGuideCopy(
  guideId: string,
  slug: string,
  data: {
    title: string;
    summary: string;
    body: string;
    ogTitle: string;
    ogDescription: string;
    a11yDescription: string;
  },
  steps: Array<{ title: string; body: string }>
): Promise<boolean> {
  const existing = await prisma.helpGuide.findUnique({
    where: { id: guideId },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
  });
  if (!existing) return false;

  const summaryOwned = isCatalogOwnedGuideCopy(existing.summary, data.summary, `${slug}:summary`);
  const bodyOwned = isCatalogOwnedGuideCopy(
    existing.body,
    data.body,
    `${slug}:body`
  ) || isCatalogOwnedGuideCopy(existing.body, data.summary, `${slug}:body`);
  const stepsOwned =
    existing.steps.length === steps.length &&
    existing.steps.every((step, index) => {
      const seed = steps[index];
      return (
        isCatalogOwnedGuideCopy(step.title, seed?.title) &&
        isCatalogOwnedGuideCopy(step.body, seed?.body, `${slug}:step${index + 1}`)
      );
    });

  if (!summaryOwned && !bodyOwned && !stepsOwned) return false;

  await prisma.helpGuide.update({
    where: { id: guideId },
    data: {
      ...(summaryOwned
        ? {
            summary: data.summary,
            ogDescription: data.ogDescription,
            a11yDescription: data.a11yDescription,
          }
        : {}),
      ...(bodyOwned ? { body: data.body } : {}),
    },
  });

  if (stepsOwned) {
    for (let i = 0; i < existing.steps.length; i++) {
      const seed = steps[i];
      if (!seed) continue;
      await prisma.guideStep.update({
        where: { id: existing.steps[i].id },
        data: {
          title: sanitizeGuideText(seed.title, 200),
          body: sanitizeGuideText(seed.body, 2000),
        },
      });
    }
  }

  return summaryOwned || bodyOwned || stepsOwned;
}

function parsePublicGuideRole(value?: string | null): GuideRole | null {
  if (!value || value === "ALL") return null;
  const role = value.trim().toUpperCase();
  return (ADMIN_GUIDE_ROLES as readonly string[]).includes(role) ? (role as GuideRole) : null;
}

function parsePublicGuideCategory(value?: string | null): HelpGuideCategory | null {
  if (!value || value === "ALL") return null;
  const category = value.trim().toUpperCase().replace(/\s+/g, "_");
  return (ADMIN_GUIDE_CATEGORIES as readonly string[]).includes(category)
    ? (category as HelpGuideCategory)
    : null;
}

function publicGuideWhere(opts?: {
  role?: GuideRole | string | null;
  category?: string | null;
}): Prisma.HelpGuideWhereInput {
  const role = parsePublicGuideRole(opts?.role);
  const category = parsePublicGuideCategory(opts?.category);
  return {
    status: "PUBLISHED",
    adminOnly: false,
    ...(role ? { role: role as HelpGuideRole } : {}),
    ...(category ? { category } : {}),
  };
}

function publicGuideSearchWhere(query: string, locale?: AppLocale | null): Prisma.HelpGuideWhereInput {
  const tokens = guideSearchTokens(query);
  if (!tokens.length) return { slug: { in: [] } };
  const or: Prisma.HelpGuideWhereInput[] = [];
  for (const token of tokens) {
    const slugToken = token.replace(/\s+/g, "-");
    or.push(
      { title: { contains: token } },
      { summary: { contains: token } },
      { slug: { contains: slugToken } },
      { synonyms: { contains: token } }
    );
  }
  const localizedSlugs = localizedGuestSearchSlugs(query, locale, tokens);
  if (localizedSlugs.length > 0) or.push({ slug: { in: localizedSlugs } });
  const roles = ADMIN_GUIDE_ROLES.filter((role) =>
    tokens.some((token) => role.toLowerCase().includes(token))
  );
  if (roles.length > 0) or.push({ role: { in: [...roles] } });
  const categories = ADMIN_GUIDE_CATEGORIES.filter((category) => {
    const label = category.toLowerCase().replace(/_/g, " ");
    return tokens.some((token) => label.includes(token) || category.toLowerCase().includes(token));
  });
  if (categories.length > 0) or.push({ category: { in: [...categories] } });
  return { OR: or };
}

function withGuideLocale(card: PublicGuideCard, locale?: AppLocale | null): PublicGuideCard {
  return localizeGuestGuideCardForLocale(card, locale);
}

function pagePublicGuideCards(cards: PublicGuideCard[], page: number, locale?: AppLocale | null) {
  const localized = cards.map((card) => withGuideLocale(card, locale));
  const total = localized.length;
  const window = listWindow(page, PUBLIC_GRID_LIMIT, total);
  return paginatedResult(
    localized.slice(window.skip, window.skip + window.limit),
    total,
    window.page,
    window.limit
  );
}

const publicGuideCardSelect = {
  slug: true,
  title: true,
  summary: true,
  role: true,
  category: true,
  featured: true,
  posterUrl: true,
  thumbnailUrl: true,
  videoUrl: true,
  _count: { select: { steps: true } },
} satisfies Prisma.HelpGuideSelect;

const publicGuideOrderBy: Prisma.HelpGuideOrderByWithRelationInput[] = [
  { featured: "desc" },
  { sortOrder: "asc" },
  { title: "asc" },
  { id: "asc" },
];

type PublicGuideListOpts = {
  role?: GuideRole | string | null;
  category?: string | null;
  q?: string | null;
  viewerRole?: string | null;
  locale?: AppLocale | null;
};

/** Catalog cards whose slug has no database row. Any stored status, including draft, suppresses the catalog copy. */
async function catalogCardsAbsentFromDatabase(opts?: PublicGuideListOpts): Promise<PublicGuideCard[]> {
  const catalogCards = listCatalogPublicGuides(opts);
  const catalogSlugs = [...new Set(catalogCards.map((card) => card.slug))];
  if (!catalogSlugs.length) return [];
  const existing = await prisma.helpGuide.findMany({
    where: { slug: { in: catalogSlugs } },
    select: { slug: true },
    take: catalogSlugs.length,
  });
  const present = new Set(existing.map((row) => row.slug));
  return catalogCards.filter((card) => !present.has(card.slug));
}

async function loadPublicGuidePage(opts: PublicGuideListOpts | undefined, where: Prisma.HelpGuideWhereInput, page: number) {
  const preferredRole = opts?.role ?? roleFromUserRole(opts?.viewerRole ?? null);
  const rankPreferred = Boolean(preferredRole && preferredRole !== "ADMIN" && !opts?.role);
  const extras = await catalogCardsAbsentFromDatabase(opts);

  let preferredDb = 0;
  let dbTotal = 0;
  if (rankPreferred && preferredRole) {
    preferredDb = await prisma.helpGuide.count({
      where: { AND: [where, { role: preferredRole as HelpGuideRole }] },
    });
    const otherDb = await prisma.helpGuide.count({
      where: { AND: [where, { role: { not: preferredRole as HelpGuideRole } }] },
    });
    dbTotal = preferredDb + otherDb;
  } else {
    dbTotal = await prisma.helpGuide.count({ where });
  }

  const total = dbTotal + extras.length;
  const window = listWindow(page, PUBLIC_GRID_LIMIT, total);
  let rows: Prisma.HelpGuideGetPayload<{ select: typeof publicGuideCardSelect }>[] = [];
  if (window.skip < dbTotal) {
    if (!rankPreferred || !preferredRole) {
      rows = await prisma.helpGuide.findMany({
        where,
        orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { title: "asc" }, { id: "asc" }],
        skip: window.skip,
        take: window.limit,
        select: publicGuideCardSelect,
      });
    } else {
      let need = Math.min(window.limit, dbTotal - window.skip);
      if (window.skip < preferredDb) {
        const preferredRows = await prisma.helpGuide.findMany({
          where: { AND: [where, { role: preferredRole as HelpGuideRole }] },
          orderBy: publicGuideOrderBy,
          skip: window.skip,
          take: Math.min(need, preferredDb - window.skip),
          select: publicGuideCardSelect,
        });
        rows.push(...preferredRows);
        need -= preferredRows.length;
      }
      if (need > 0) {
        const otherRows = await prisma.helpGuide.findMany({
          where: { AND: [where, { role: { not: preferredRole as HelpGuideRole } }] },
          orderBy: publicGuideOrderBy,
          skip: Math.max(0, window.skip - preferredDb),
          take: need,
          select: publicGuideCardSelect,
        });
        rows.push(...otherRows);
      }
    }
  }

  let items = rows.map((row) => withGuideLocale(toPublicGuideCard(row), opts?.locale));
  if (items.length < window.limit && extras.length > 0) {
    const extraSkip = Math.max(0, window.skip - dbTotal);
    const need = window.limit - items.length;
    items = items.concat(
      extras.slice(extraSkip, extraSkip + need).map((card) => withGuideLocale(card, opts?.locale))
    );
  }
  return paginatedResult(items, total, window.page, window.limit);
}

export async function listPublicGuideCategories(): Promise<GuideCategory[]> {
  const catalog = CELEVENTIC_GUIDE_CATALOG.filter((entry) =>
    isGuidePubliclyVisible({
      status: entry.status ?? "PUBLISHED",
      adminOnly: !!entry.adminOnly,
    })
  ).map((entry) => entry.category);
  try {
    const rows = await prisma.helpGuide.findMany({
      where: { status: "PUBLISHED", adminOnly: false },
      distinct: ["category"],
      select: { category: true },
      take: ADMIN_GUIDE_CATEGORIES.length,
    });
    return [...new Set<GuideCategory>([...catalog, ...rows.map((row) => row.category as GuideCategory)])];
  } catch (error) {
    console.warn("[celeventic-guide] listPublicGuideCategories falling back to catalog", error);
    return [...new Set(catalog)];
  }
}

export async function listPublicGuides(opts?: {
  role?: GuideRole | string | null;
  category?: string | null;
  q?: string | null;
  viewerRole?: string | null;
  locale?: AppLocale | null;
  page?: number;
}) {
  const page = opts?.page ?? 1;
  const safe: PublicGuideListOpts = {
    role: parsePublicGuideRole(opts?.role),
    category: parsePublicGuideCategory(opts?.category),
    q: opts?.q ?? null,
    viewerRole: opts?.viewerRole ?? null,
    locale: opts?.locale ?? null,
  };
  try {
    if (safe.q?.trim()) return searchPublicGuidePage({ ...safe, page });
    return loadPublicGuidePage(safe, publicGuideWhere(safe), page);
  } catch (error) {
    console.warn("[celeventic-guide] listPublicGuides falling back to catalog", error);
    return pagePublicGuideCards(listCatalogPublicGuides(safe), page, safe.locale);
  }
}

export async function getPublicGuideBySlug(slug: string, opts?: { viewerIsAdmin?: boolean }) {
  try {
    const guide = await prisma.helpGuide.findUnique({
      where: { slug: sanitizeGuideSlug(slug) },
      include: { steps: { orderBy: { sortOrder: "asc" } } },
    });
    if (!guide) return catalogGuideBySlug(slug, opts);

    const visible = isGuidePubliclyVisible({
      status: guide.status,
      adminOnly: guide.adminOnly,
    });

    if (!visible) {
      if (opts?.viewerIsAdmin && guide.adminOnly) return guide;
      return null;
    }

    return guide;
  } catch (error) {
    console.warn("[celeventic-guide] getPublicGuideBySlug falling back to catalog", error);
    return catalogGuideBySlug(slug, opts);
  }
}

async function searchPublicGuidePage(opts: PublicGuideListOpts & { page?: number }) {
  const page = opts.page ?? 1;
  const where: Prisma.HelpGuideWhereInput = {
    AND: [publicGuideWhere(opts), publicGuideSearchWhere(opts.q ?? "", opts.locale)],
  };
  return loadPublicGuidePage(opts, where, page);
}

export async function getRelatedPublicGuides(guide: HelpGuide, limit = 4) {
  const relatedSlugs = parseJsonStringArray(guide.relatedSlugs);
  const catalogShape = {
    slug: guide.slug,
    relatedSlugs,
    role: guide.role as GuideRole,
    category: guide.category as GuideCatalogCategory,
  };
  try {
    const candidates = await prisma.helpGuide.findMany({
      where: { status: "PUBLISHED", adminOnly: false, slug: { not: guide.slug } },
      orderBy: [{ featured: "desc" }, { sortOrder: "asc" }, { id: "asc" }],
      take: 40,
      select: {
        slug: true,
        title: true,
        summary: true,
        role: true,
        category: true,
      },
    });

    const picked: Array<(typeof candidates)[number]> = [];
    const seen = new Set<string>();
    for (const relatedSlug of relatedSlugs) {
      const hit = candidates.find((c) => c.slug === relatedSlug);
      if (hit && !seen.has(hit.slug)) {
        picked.push(hit);
        seen.add(hit.slug);
      }
      if (picked.length >= limit) return picked;
    }
    for (const c of candidates) {
      if (seen.has(c.slug)) continue;
      if (c.role === guide.role || c.category === guide.category) {
        picked.push(c);
        seen.add(c.slug);
      }
      if (picked.length >= limit) break;
    }
    void catalogShape;
    return picked;
  } catch (error) {
    console.warn("[celeventic-guide] getRelatedPublicGuides falling back to catalog", error);
    return resolveRelatedGuides(catalogShape, CELEVENTIC_GUIDE_CATALOG, limit).map(catalogToGuideWithSteps);
  }
}

type GuideCatalogCategory = HelpGuide["category"];

export async function recordGuideView(slug: string) {
  await prisma.helpGuide
    .update({
      where: { slug },
      data: { viewCount: { increment: 1 } },
    })
    .catch(() => undefined);
}

export async function recordGuideFeedback(slug: string, helpful: boolean, reason?: string) {
  const guide = await prisma.helpGuide.update({
    where: { slug },
    data: helpful ? { helpfulYes: { increment: 1 } } : { helpfulNo: { increment: 1 } },
  });
  const cleaned = (reason || "").trim().slice(0, 500);
  if (cleaned) {
    try {
      await prisma.helpGuideFeedback.create({
        data: { guideId: guide.id, helpful, reason: cleaned },
      });
    } catch {
      /* feedback table may not be migrated yet in some envs */
    }
  }
}

/** Admin dashboard strip: aggregate counters across published + draft guides. */
export async function getGuideAnalyticsSummary() {
  const [totals, topViewed, topHelpful] = await Promise.all([
    prisma.helpGuide.aggregate({
      _sum: { viewCount: true, helpfulYes: true, helpfulNo: true },
      _count: { _all: true },
    }),
    prisma.helpGuide.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { viewCount: "desc" },
      take: 5,
      select: { slug: true, title: true, viewCount: true },
    }),
    prisma.helpGuide.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { helpfulYes: "desc" },
      take: 5,
      select: { slug: true, title: true, helpfulYes: true, helpfulNo: true },
    }),
  ]);

  return {
    guideCount: totals._count._all,
    views: totals._sum.viewCount ?? 0,
    helpfulYes: totals._sum.helpfulYes ?? 0,
    helpfulNo: totals._sum.helpfulNo ?? 0,
    topViewed,
    topHelpful,
  };
}

const ADMIN_GUIDE_ROLES = ["GUEST", "ORGANIZER", "VENDOR", "SCANNER", "ADMIN"] as const;
const ADMIN_GUIDE_CATEGORIES = [
  "GETTING_STARTED",
  "INVITATIONS",
  "RSVP",
  "GUESTS",
  "SEATING",
  "EVENT_GUIDE",
  "ADMISSION",
  "MEMORY",
  "VENDOR",
  "SCANNING",
  "CELEBRATE",
  "PLATFORM",
  "TICKETS",
  "PAYMENTS",
  "GIFTS",
  "MARKETPLACE",
  "WALLET",
  "CONTRIBUTIONS",
  "COMMUNICATIONS",
  "PRIVACY",
  "COLLABORATION",
  "TROUBLESHOOTING",
] as const;

export type AdminGuideListFilters = {
  status?: string | null;
  role?: string | null;
  category?: string | null;
};

function adminGuideSearchWhere(search?: string | null): Prisma.HelpGuideWhereInput {
  const q = search?.trim() ?? "";
  if (!q) return {};
  const needle = q.toLowerCase();
  const or: Prisma.HelpGuideWhereInput[] = [
    { title: { contains: q } },
    { summary: { contains: q } },
    { slug: { contains: q } },
  ];
  const roles = ADMIN_GUIDE_ROLES.filter((role) => role.toLowerCase().includes(needle));
  if (roles.length > 0) or.push({ role: { in: [...roles] } });
  const categories = ADMIN_GUIDE_CATEGORIES.filter((category) => {
    const label = category.toLowerCase().replace(/_/g, " ");
    return label.includes(needle) || category.toLowerCase().includes(needle);
  });
  if (categories.length > 0) or.push({ category: { in: [...categories] } });
  return { OR: or };
}

function adminGuideListWhere(search?: string | null, filters?: AdminGuideListFilters | null): Prisma.HelpGuideWhereInput {
  const and: Prisma.HelpGuideWhereInput[] = [];
  const text = adminGuideSearchWhere(search);
  if (text.OR) and.push(text);
  const status = filters?.status?.trim().toUpperCase() ?? "";
  if (status === "DRAFT" || status === "PUBLISHED" || status === "ARCHIVED") and.push({ status });
  const role = filters?.role?.trim().toUpperCase() ?? "";
  if ((ADMIN_GUIDE_ROLES as readonly string[]).includes(role)) and.push({ role: role as HelpGuideRole });
  const category = filters?.category?.trim().toUpperCase().replace(/\s+/g, "_") ?? "";
  if ((ADMIN_GUIDE_CATEGORIES as readonly string[]).includes(category)) {
    and.push({ category: category as HelpGuideCategory });
  }
  if (and.length === 0) return {};
  if (and.length === 1) return and[0]!;
  return { AND: and };
}

export async function listAdminGuides(
  page = 1,
  limit = ADMIN_TABLE_LIMIT,
  search?: string | null,
  filters?: AdminGuideListFilters | null
) {
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit) || ADMIN_TABLE_LIMIT));
  const where = adminGuideListWhere(search, filters);
  const total = await prisma.helpGuide.count({ where });
  const window = listWindow(page, safeLimit, total);
  const rows = await prisma.helpGuide.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }, { id: "asc" }],
    skip: window.skip,
    take: window.limit,
    select: {
      id: true,
      slug: true,
      title: true,
      role: true,
      category: true,
      status: true,
      featured: true,
      adminOnly: true,
      sortOrder: true,
      videoUrl: true,
      _count: { select: { steps: true } },
    },
  });
  const items = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    role: row.role,
    category: row.category,
    status: row.status,
    featured: row.featured,
    adminOnly: row.adminOnly,
    sortOrder: row.sortOrder,
    hasVideo: Boolean(row.videoUrl),
    stepCount: row._count.steps,
  }));
  return paginatedResult(items, total, window.page, window.limit);
}

export async function getAdminGuide(id: string) {
  return prisma.helpGuide.findUnique({
    where: { id },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
  });
}

export async function createAdminGuide(input: Record<string, unknown>) {
  const slug = sanitizeGuideSlug(input.slug || input.title);
  if (!slug) throw new Error("Slug required");
  const status = String(input.status ?? "DRAFT") as HelpGuideStatus;
  const guide = await prisma.helpGuide.create({
    data: {
      slug,
      title: sanitizeGuideText(input.title, 200),
      summary: sanitizeGuideText(input.summary, 500),
      body: sanitizeGuideText(input.body, 8000),
      role: String(input.role ?? "GUEST") as HelpGuideRole,
      category: String(input.category ?? "PLATFORM") as HelpGuideCategory,
      status,
      sortOrder: Number(input.sortOrder ?? 0) || 0,
      featured: !!input.featured,
      adminOnly: !!input.adminOnly,
      posterUrl: input.posterUrl ? sanitizeGuideText(input.posterUrl, 500) : null,
      thumbnailUrl: input.thumbnailUrl ? sanitizeGuideText(input.thumbnailUrl, 500) : null,
      videoUrl: input.videoUrl ? sanitizeGuideText(input.videoUrl, 500) : null,
      mp4Url: input.mp4Url ? sanitizeGuideText(input.mp4Url, 500) : null,
      webmUrl: input.webmUrl ? sanitizeGuideText(input.webmUrl, 500) : null,
      mobileVideoUrl: input.mobileVideoUrl ? sanitizeGuideText(input.mobileVideoUrl, 500) : null,
      desktopVideoUrl: input.desktopVideoUrl ? sanitizeGuideText(input.desktopVideoUrl, 500) : null,
      durationSec: input.durationSec != null ? Number(input.durationSec) || null : null,
      captionsEnUrl: input.captionsEnUrl ? sanitizeGuideText(input.captionsEnUrl, 500) : null,
      captionsFrUrl: input.captionsFrUrl ? sanitizeGuideText(input.captionsFrUrl, 500) : null,
      storyboardKey: input.storyboardKey ? sanitizeGuideSlug(input.storyboardKey) : null,
      transcript: sanitizeGuideText(input.transcript, 12000),
      narrationScript: sanitizeGuideText(input.narrationScript, 12000),
      a11yDescription: sanitizeGuideText(input.a11yDescription ?? input.summary, 500),
      videoProductionRequired: input.videoProductionRequired != null ? !!input.videoProductionRequired : true,
      featureKey: input.featureKey ? sanitizeGuideText(input.featureKey, 80) : null,
      reviewStatus: (input.reviewStatus as HelpGuideReviewStatus) ?? "CURRENT",
      synonyms: toJsonStringArray(Array.isArray(input.synonyms) ? (input.synonyms as string[]) : parseJsonStringArray(input.synonyms)),
      contextRoutes: toJsonStringArray(
        Array.isArray(input.contextRoutes) ? (input.contextRoutes as string[]) : parseJsonStringArray(input.contextRoutes)
      ),
      relatedSlugs: toJsonStringArray(
        Array.isArray(input.relatedSlugs) ? (input.relatedSlugs as string[]) : parseJsonStringArray(input.relatedSlugs)
      ),
      analyticsEvents: toJsonStringArray(
        Array.isArray(input.analyticsEvents)
          ? (input.analyticsEvents as string[])
          : parseJsonStringArray(input.analyticsEvents)
      ),
      ogTitle: sanitizeGuideText(input.ogTitle ?? input.title, 200),
      ogDescription: sanitizeGuideText(input.ogDescription ?? input.summary, 300),
      publishedAt: status === "PUBLISHED" ? new Date() : null,
    },
  });
  return guide;
}

export async function updateAdminGuide(
  id: string,
  input: Record<string, unknown>,
  opts?: { editorId?: string | null; editorLabel?: string | null; skipVersion?: boolean }
) {
  const existing = await prisma.helpGuide.findUnique({
    where: { id },
    include: { steps: { orderBy: { sortOrder: "asc" } } },
  });
  if (!existing) return null;

  if (!opts?.skipVersion) {
    await retainGuideVersion(id, {
      editorId: opts?.editorId,
      editorLabel: opts?.editorLabel,
      note: "pre-edit",
    }).catch(() => undefined);
  }

  const status = input.status != null ? (String(input.status) as HelpGuideStatus) : existing.status;
  const data: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (input.title != null) data.title = sanitizeGuideText(input.title, 200);
  if (input.summary != null) data.summary = sanitizeGuideText(input.summary, 500);
  if (input.body != null) data.body = sanitizeGuideText(input.body, 8000);
  if (input.role != null) data.role = String(input.role);
  if (input.category != null) data.category = String(input.category);
  if (input.status != null) data.status = status;
  if (input.sortOrder != null) data.sortOrder = Number(input.sortOrder) || 0;
  if (input.featured != null) data.featured = !!input.featured;
  if (input.adminOnly != null) data.adminOnly = !!input.adminOnly;
  if (input.posterUrl !== undefined) data.posterUrl = input.posterUrl ? sanitizeGuideText(input.posterUrl, 500) : null;
  if (input.thumbnailUrl !== undefined)
    data.thumbnailUrl = input.thumbnailUrl ? sanitizeGuideText(input.thumbnailUrl, 500) : null;
  if (input.videoUrl !== undefined) data.videoUrl = input.videoUrl ? sanitizeGuideText(input.videoUrl, 500) : null;
  if (input.mp4Url !== undefined) data.mp4Url = input.mp4Url ? sanitizeGuideText(input.mp4Url, 500) : null;
  if (input.webmUrl !== undefined) data.webmUrl = input.webmUrl ? sanitizeGuideText(input.webmUrl, 500) : null;
  if (input.mobileVideoUrl !== undefined)
    data.mobileVideoUrl = input.mobileVideoUrl ? sanitizeGuideText(input.mobileVideoUrl, 500) : null;
  if (input.desktopVideoUrl !== undefined)
    data.desktopVideoUrl = input.desktopVideoUrl ? sanitizeGuideText(input.desktopVideoUrl, 500) : null;
  if (input.durationSec !== undefined)
    data.durationSec = input.durationSec != null ? Number(input.durationSec) || null : null;
  if (input.captionsEnUrl !== undefined)
    data.captionsEnUrl = input.captionsEnUrl ? sanitizeGuideText(input.captionsEnUrl, 500) : null;
  if (input.captionsFrUrl !== undefined)
    data.captionsFrUrl = input.captionsFrUrl ? sanitizeGuideText(input.captionsFrUrl, 500) : null;
  if (input.storyboardKey !== undefined)
    data.storyboardKey = input.storyboardKey ? sanitizeGuideSlug(input.storyboardKey) : null;
  if (input.transcript != null) data.transcript = sanitizeGuideText(input.transcript, 12000);
  if (input.narrationScript != null) data.narrationScript = sanitizeGuideText(input.narrationScript, 12000);
  if (input.a11yDescription != null) data.a11yDescription = sanitizeGuideText(input.a11yDescription, 500);
  if (input.featureKey !== undefined)
    data.featureKey = input.featureKey ? sanitizeGuideText(input.featureKey, 80) : null;
  if (input.reviewStatus != null) data.reviewStatus = String(input.reviewStatus) as HelpGuideReviewStatus;
  if (input.videoProductionRequired != null) data.videoProductionRequired = !!input.videoProductionRequired;
  if (input.synonyms != null)
    data.synonyms = toJsonStringArray(Array.isArray(input.synonyms) ? (input.synonyms as string[]) : parseJsonStringArray(input.synonyms));
  if (input.contextRoutes != null)
    data.contextRoutes = toJsonStringArray(
      Array.isArray(input.contextRoutes) ? (input.contextRoutes as string[]) : parseJsonStringArray(input.contextRoutes)
    );
  if (input.relatedSlugs != null)
    data.relatedSlugs = toJsonStringArray(
      Array.isArray(input.relatedSlugs) ? (input.relatedSlugs as string[]) : parseJsonStringArray(input.relatedSlugs)
    );
  if (input.analyticsEvents != null)
    data.analyticsEvents = toJsonStringArray(
      Array.isArray(input.analyticsEvents)
        ? (input.analyticsEvents as string[])
        : parseJsonStringArray(input.analyticsEvents)
    );
  if (input.ogTitle != null) data.ogTitle = sanitizeGuideText(input.ogTitle, 200);
  if (input.ogDescription != null) data.ogDescription = sanitizeGuideText(input.ogDescription, 300);
  if (input.slug != null) data.slug = sanitizeGuideSlug(input.slug);

  const nextVideo =
    (data.videoUrl as string | null | undefined) ??
    (data.mp4Url as string | null | undefined) ??
    (data.webmUrl as string | null | undefined) ??
    (data.mobileVideoUrl as string | null | undefined);
  if (nextVideo) data.videoProductionRequired = false;

  if (status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    data.publishedAt = new Date();
  }

  await prisma.helpGuide.update({ where: { id }, data });

  if (Array.isArray(input.steps)) {
    await prisma.guideStep.deleteMany({ where: { guideId: id } });
    for (let i = 0; i < (input.steps as unknown[]).length; i++) {
      const step = (input.steps as Record<string, unknown>[])[i];
      await prisma.guideStep.create({
        data: {
          guideId: id,
          sortOrder: Number(step.sortOrder ?? i) || i,
          title: sanitizeGuideText(step.title, 200),
          body: sanitizeGuideText(step.body, 2000),
          stepType: sanitizeGuideText(step.stepType ?? "motion", 40) || "motion",
          motionKey: step.motionKey ? sanitizeGuideText(step.motionKey, 80) : null,
          mediaUrl: step.mediaUrl ? sanitizeGuideText(step.mediaUrl, 500) : null,
          durationMs: step.durationMs != null ? Number(step.durationMs) || null : null,
        },
      });
    }
  }

  return getAdminGuide(id);
}

export async function duplicateAdminGuide(id: string) {
  const source = await getAdminGuide(id);
  if (!source) return null;
  const baseSlug = sanitizeGuideSlug(`${source.slug}-copy`);
  let slug = baseSlug;
  let n = 2;
  while (await prisma.helpGuide.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${n++}`;
  }
  const created = await prisma.helpGuide.create({
    data: {
      slug,
      title: sanitizeGuideText(`${source.title} (Copy)`, 200),
      summary: source.summary,
      body: source.body,
      role: source.role,
      category: source.category,
      status: "DRAFT",
      sortOrder: source.sortOrder + 1,
      featured: false,
      adminOnly: source.adminOnly,
      posterUrl: source.posterUrl,
      videoUrl: source.videoUrl,
      captionsEnUrl: source.captionsEnUrl,
      captionsFrUrl: source.captionsFrUrl,
      storyboardKey: source.storyboardKey,
      transcript: source.transcript,
      synonyms: source.synonyms,
      contextRoutes: source.contextRoutes,
      relatedSlugs: source.relatedSlugs,
      ogTitle: source.ogTitle,
      ogDescription: source.ogDescription,
      publishedAt: null,
    },
  });
  for (const step of source.steps) {
    await prisma.guideStep.create({
      data: {
        guideId: created.id,
        sortOrder: step.sortOrder,
        title: step.title,
        body: step.body,
        stepType: step.stepType,
        mediaUrl: step.mediaUrl,
        motionKey: step.motionKey,
        durationMs: step.durationMs,
      },
    });
  }
  return getAdminGuide(created.id);
}

export async function deleteAdminGuide(id: string) {
  await prisma.helpGuideFeedback.deleteMany({ where: { guideId: id } });
  await prisma.helpGuideVersion.deleteMany({ where: { guideId: id } });
  await prisma.guideStep.deleteMany({ where: { guideId: id } });
  await prisma.helpGuide.delete({ where: { id } });
}
