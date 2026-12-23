import type { PremiumTemplate } from "./types";

/**
 * Extra discovery tags for ticket templates.
 * Primary `template.category` stays the authoritative record field —
 * these tags enable multi-category browse without duplicating templates.
 */

/** Canonical discovery categories (brief §5), including primary catalog values. */
export const TICKET_DISCOVERY_CATEGORIES = [
  "Concert",
  "Cinema",
  "Sports",
  "Festival",
  "Nightlife",
  "Conference",
  "Exhibition",
  "Luxury",
  "Fashion",
  "Education",
  "Religious",
  "Community",
  "Tours",
  "General admission",
  "Celebration",
  "Theatre",
  "Technology",
  "Wedding",
] as const;

export type TicketDiscoveryCategory = (typeof TICKET_DISCOVERY_CATEGORIES)[number];

const TAGS_BY_PRIMARY: Partial<Record<string, string[]>> = {
  Concert: ["Nightlife"],
  Nightlife: ["Concert", "Festival"],
  Festival: ["Concert", "Community"],
  Cinema: ["Nightlife"],
  Sports: ["General admission"],
  Conference: ["Exhibition", "Education"],
  Exhibition: ["Conference", "Fashion"],
  Luxury: ["Fashion", "Nightlife"],
  Celebration: ["Community", "Luxury"],
  Theatre: ["Concert", "Luxury"],
  Community: ["Education", "Religious"],
  Technology: ["Tours", "Conference"],
  Wedding: ["Religious", "Celebration"],
  "General admission": ["Community", "Tours"],
};

const TAGS_BY_COLLECTION: Partial<Record<string, string[]>> = {
  // Atelier templates rely on their own primary categories — no broad collection tag fan-out.
  elite: ["Luxury", "Fashion"],
  live: ["Concert", "Nightlife"],
  arena: ["Sports", "General admission"],
  cinema: ["Cinema"],
  festival: ["Festival", "Community"],
  signature: ["Luxury", "Celebration"],
  summit: ["Conference", "Education"],
  theatre: ["Theatre"],
  nightlife: ["Nightlife", "Concert"],
  expo: ["Exhibition", "Fashion"],
  community: ["Community", "Education", "Religious"],
  future: ["Technology", "Tours"],
  vows: ["Wedding", "Religious"],
  gate: ["General admission", "Tours"],
};

/** All categories a template should match in catalogue filters. */
export function templateCategoryTags(template: PremiumTemplate): string[] {
  const tags = new Set<string>();
  tags.add(template.category);
  for (const tag of TAGS_BY_PRIMARY[template.category] ?? []) tags.add(tag);
  for (const tag of TAGS_BY_COLLECTION[template.collectionId] ?? []) tags.add(tag);
  return [...tags];
}

export function templateMatchesCategory(template: PremiumTemplate, category: string): boolean {
  if (!category) return true;
  return templateCategoryTags(template).includes(category);
}

/** Unique discovery categories present on published templates. */
export function listDiscoverableCategories(templates: PremiumTemplate[]): string[] {
  const set = new Set<string>();
  for (const template of templates) {
    if (template.publication !== "published") continue;
    for (const tag of templateCategoryTags(template)) set.add(tag);
  }
  const known = TICKET_DISCOVERY_CATEGORIES.filter((c) => set.has(c));
  const extra = [...set]
    .filter((c) => !(TICKET_DISCOVERY_CATEGORIES as readonly string[]).includes(c))
    .sort();
  return [...known, ...extra];
}
