import type { TemplateBlock, TemplateSchema } from "@/types/template-engine";
import { TICKET_COLLECTIONS } from "./collections";
import { COLLECTION_MODULES } from "./registry";
import {
  listDiscoverableCategories,
  templateCategoryTags,
  templateMatchesCategory,
} from "./category-tags";
import { ELITE_VISUAL_REVIEW, PHASE1_OPEN_LIMITS } from "./types";
import type { PremiumBlueprint, PremiumTemplate, TemplatePublication, TicketCollection, TicketFormatId } from "./types";

export { ELITE_VISUAL_REVIEW, PHASE1_OPEN_LIMITS, TICKET_COLLECTIONS };
export { listDiscoverableCategories, templateCategoryTags, templateMatchesCategory };
export type { PremiumTemplate, TemplatePublication, TicketCollection, TicketFormatId };

const TEMPLATES: PremiumTemplate[] = COLLECTION_MODULES.flatMap((module) => module.templates);

export function listCollections(): TicketCollection[] {
  return TICKET_COLLECTIONS.map((collection) => ({ ...collection }));
}

export function listPremiumTemplates(): PremiumTemplate[] {
  return TEMPLATES.map((template) => ({ ...template, formats: [...template.formats], contrast: template.contrast.map((item) => ({ ...item })) }));
}

export function findPremiumTemplate(id: string): PremiumTemplate | null {
  return TEMPLATES.find((template) => template.id === id) ?? null;
}

export function isPremiumTemplateId(value: string): boolean {
  return TEMPLATES.some((template) => template.id === value);
}

export function premiumContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  for (const collection of COLLECTION_MODULES) {
    const surface = collection.contrastSurface(id, format, blockKey);
    if (surface) return surface;
  }
  return null;
}

export interface TemplateQuery {
  query?: string;
  collectionId?: string;
  category?: string;
  format?: TicketFormatId;
  publication?: TemplatePublication | "all";
  ids?: string[];
  page?: number;
  limit?: number;
}

export function queryPremiumTemplates(input: TemplateQuery = {}) {
  const publication = input.publication ?? "published";
  const needle = input.query?.trim().toLowerCase() ?? "";
  const filtered = TEMPLATES.filter((template) => {
    if (publication !== "all" && template.publication !== publication) return false;
    if (input.collectionId && template.collectionId !== input.collectionId) return false;
    if (input.category && !templateMatchesCategory(template, input.category)) return false;
    if (input.format && !template.formats.includes(input.format)) return false;
    if (input.ids && !input.ids.includes(template.id)) return false;
    if (!needle) return true;
    const collection = TICKET_COLLECTIONS.find((item) => item.id === template.collectionId);
    const tagHay = templateCategoryTags(template).join(" ");
    const haystack = [template.id, template.title, template.description, template.category, tagHay, template.style, collection?.title ?? ""].join(" ").toLowerCase();
    return haystack.includes(needle);
  });
  const limit = Math.min(24, Math.max(1, Math.floor(input.limit ?? 4)));
  const pages = Math.max(1, Math.ceil(filtered.length / limit));
  const page = Math.min(pages, Math.max(1, Math.floor(input.page ?? 1)));
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
    pages,
    hasMore: page < pages,
  };
}

export function premiumBlueprint(id: string, format: TicketFormatId, canvas: { width: number; height: number }): PremiumBlueprint | null {
  const template = findPremiumTemplate(id);
  if (!template) return null;
  for (const collection of COLLECTION_MODULES) {
    const blocks = collection.blocks(id, format, canvas);
    if (blocks) return { template, blocks };
  }
  return null;
}

export function premiumSchema(id: string, format: TicketFormatId, canvas: { width: number; height: number }, blocks: TemplateBlock[]): TemplateSchema | null {
  const template = findPremiumTemplate(id);
  if (!template) return null;
  return {
    template_id: template.id,
    templateVersion: template.version,
    name: template.title,
    category: template.category,
    style: template.style,
    productType: "TICKET_DESIGN",
    canvas: { width: canvas.width, height: canvas.height, background: template.tokens.background },
    blocks,
    colorPalette: {
      background: template.tokens.background,
      accent: template.tokens.accent,
      ink: template.tokens.ink,
    },
    fontPairing: { heading: template.tokens.headingFont, body: template.tokens.bodyFont },
    variables: ["{{qr_credential}}", "{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}"],
  };
}

const HERO_FAN_IDS = [
  "atelier-headliner-billboard",
  "atelier-editorial-vip",
  "atelier-carnival-ink",
] as const;

function cloneTemplate(template: PremiumTemplate): PremiumTemplate {
  return {
    ...template,
    formats: [...template.formats],
    contrast: template.contrast.map((item) => ({ ...item })),
  };
}

/** Published Atelier flagships for the catalogue hero fan — skipped if unpublished. */
export function catalogueHeroFanTemplates(): PremiumTemplate[] {
  return HERO_FAN_IDS.map((id) => TEMPLATES.find((item) => item.id === id))
    .filter((item): item is PremiumTemplate => Boolean(item && item.publication === "published"))
    .map(cloneTemplate);
}

/**
 * Glance rail: Atelier flagships first, then one look from each other collection
 * so hosts can scan many designs without paging.
 */
export function selectCatalogueGlance(limit = 12): PremiumTemplate[] {
  const cap = Math.min(24, Math.max(1, Math.floor(limit)));
  const published = TEMPLATES.filter((template) => template.publication === "published");
  const atelier = published.filter((template) => template.collectionId === "atelier");
  const picked: PremiumTemplate[] = [];
  const seen = new Set<string>();
  const atelierCap = Math.min(atelier.length, Math.max(6, Math.ceil(cap * 0.55)));
  for (const item of atelier) {
    if (picked.length >= atelierCap) break;
    picked.push(item);
    seen.add(item.id);
  }
  const firstByCollection = new Map<string, PremiumTemplate>();
  for (const item of published) {
    if (seen.has(item.id) || firstByCollection.has(item.collectionId)) continue;
    firstByCollection.set(item.collectionId, item);
  }
  for (const item of firstByCollection.values()) {
    if (picked.length >= cap) break;
    picked.push(item);
    seen.add(item.id);
  }
  for (const item of published) {
    if (picked.length >= cap) break;
    if (seen.has(item.id)) continue;
    picked.push(item);
  }
  return picked.map(cloneTemplate);
}
