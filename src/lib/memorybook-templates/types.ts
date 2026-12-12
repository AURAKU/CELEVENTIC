/**
 * Client contract for FuneralOS MemoryBook.
 * The API sibling owns persistence. This module is the shape the studio and reader share.
 * Catalogue entries stay in review until visual acceptance screenshots exist.
 * They are not published-signature templates.
 */

export const MEMORYBOOK_CATALOGUE_STATUS = "review" as const;

export type CatalogueStatus = typeof MEMORYBOOK_CATALOGUE_STATUS;

export const PAGE_TYPES = [
  "COVER",
  "BACK_COVER",
  "DEDICATION",
  "PROGRAMME",
  "BIOGRAPHY",
  "EARLY_LIFE",
  "EDUCATION",
  "CAREER",
  "FAMILY",
  "FAITH",
  "TIMELINE",
  "FAMILY_TRIBUTE",
  "PROFESSIONAL_TRIBUTE",
  "GALLERY",
  "VIDEO",
  "HYMN",
  "BURIAL",
  "ACKNOWLEDGEMENT",
  "CLOSING",
  "CUSTOM",
] as const;

export type PageType = (typeof PAGE_TYPES)[number];

export const READING_EXPERIENCES = [
  "page-flip-book",
  "hardcover-biography",
  "editorial-spreads",
  "cinematic-storytelling",
  "heritage-booklet",
  "photographic-memoir",
  "chronological-journey",
  "manual-slideshow",
  "minimal-remembrance",
  "faith-remembrance",
] as const;

export type ReadingExperience = (typeof READING_EXPERIENCES)[number];

export const COVER_STRUCTURES = [
  "centered-medallion",
  "cloth-spine-block",
  "asymmetric-folio",
  "letterbox-card",
  "double-rule-register",
  "caption-band-plate",
  "vertical-year-spine",
  "stacked-quiet",
  "single-hairline",
  "arched-window",
] as const;

export type CoverStructure = (typeof COVER_STRUCTURES)[number];

export type BookFormat = "PORTRAIT" | "LANDSCAPE";

export type MediaKind = "IMAGE" | "VIDEO" | "AUDIO";

export type MemoryBookStatus = "DRAFT" | "REVIEW" | "PUBLISHED";

export const FONT_IDS = ["playfair", "cinzel", "cormorant", "marcellus", "garamond", "jost"] as const;

export type FontId = (typeof FONT_IDS)[number];

export const TEXTURES = ["plain", "linen", "laid", "grain", "cloth", "night"] as const;

export type TextureId = (typeof TEXTURES)[number];

export type BlockType =
  | "heading"
  | "text"
  | "quote"
  | "caption"
  | "image"
  | "video"
  | "audio"
  | "row"
  | "marker"
  | "toc"
  | "spacer";

export type BlockRole = "kicker" | "title" | "subtitle" | "dates" | "year-start" | "year-end" | "colophon";

export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type Decoration =
  | { kind: "corner-marks" }
  | { kind: "double-frame"; insetMm: number }
  | { kind: "letterbox"; thicknessPercent: number }
  | { kind: "gutter-rule" }
  | { kind: "year-rule"; xPercent: number }
  | { kind: "diamond" }
  | { kind: "arch" }
  | { kind: "hairline" }
  | { kind: "top-rule" };

export interface PageBackground {
  texture: TextureId;
  color: string;
}

export interface MasterLayout {
  columns: number;
  marginMm: Margins;
  background: PageBackground;
  decorations: Decoration[];
  showPageNumber: boolean;
  align: "left" | "center";
}

export interface MasterPage {
  id: string;
  name: string;
  layout: MasterLayout;
}

export interface PageLayout {
  masterPageId?: string | null;
  override?: boolean;
  columns?: number;
  marginMm?: Margins;
  background?: Partial<PageBackground>;
  decorations?: Decoration[];
  showPageNumber?: boolean;
  align?: "left" | "center";
}

export interface Block {
  id: string;
  type: BlockType;
  column?: number;
  role?: BlockRole;
  content?: string;
  time?: string;
  flowGroupId?: string;
  mediaId?: string;
}

export interface MemoryPage {
  id: string;
  sortOrder: number;
  pageType: PageType;
  layoutJson: PageLayout;
  blocksJson: Block[];
  chapterId: string | null;
}

export interface MemoryChapter {
  id: string;
  title: string;
  sortOrder: number;
}

export interface MemoryMedia {
  id: string;
  kind: MediaKind;
  storageKey: string | null;
  posterKey: string | null;
  caption: string | null;
  transcript: string | null;
  /** True when a File is held only in the editor session and has not been uploaded. */
  pending?: boolean;
}

export interface AudioAssignment {
  mediaId: string;
  scope: "book" | "chapter" | "page";
  targetId: string | null;
  role: "ambience" | "narration";
}

export interface DesignTokens {
  templateId: string;
  coverStructure: CoverStructure;
  ink: string;
  paper: string;
  accent: string;
  muted: string;
  coverInk: string;
  coverPaper: string;
  displayFont: FontId;
  bodyFont: FontId;
  bodySizePt: number;
  headingSizePt: number;
  lineHeight: number;
  trackingEm: number;
  pageNumberStyle: "arabic" | "roman";
  pageNumberAnchor: "center" | "outside";
  texture: TextureId;
  preferredSpread: boolean;
  masters: MasterPage[];
  audioAssignments: AudioAssignment[];
}

export interface AccessPolicy {
  /** When true the reader may offer a slideshow. It never starts on its own. */
  slideshow: boolean;
  linkOnly: boolean;
}

export interface MemoryBookDocument {
  id: string;
  eventId: string;
  publicId: string;
  title: string;
  format: BookFormat;
  widthMm: number;
  heightMm: number;
  readingExperience: ReadingExperience;
  designTokensJson: DesignTokens;
  accessPolicyJson: AccessPolicy;
  publishedRevisionId: string | null;
  status: MemoryBookStatus;
  chapters: MemoryChapter[];
  pages: MemoryPage[];
  media: MemoryMedia[];
}

export interface ResolvedLayout {
  columns: number;
  marginMm: Margins;
  background: PageBackground;
  decorations: Decoration[];
  showPageNumber: boolean;
  align: "left" | "center";
  masterPageId: string | null;
  override: boolean;
}

export interface Spread {
  pages: MemoryPage[];
}

export interface TocEntry {
  chapterId: string;
  title: string;
  pageId: string | null;
  label: string | null;
}

export function isPageType(value: string): value is PageType {
  return (PAGE_TYPES as readonly string[]).includes(value);
}

export function isReadingExperience(value: string): value is ReadingExperience {
  return (READING_EXPERIENCES as readonly string[]).includes(value);
}

export function isCoverStructure(value: string): value is CoverStructure {
  return (COVER_STRUCTURES as readonly string[]).includes(value);
}

export function fontStack(id: FontId): string {
  switch (id) {
    case "playfair":
      return "var(--font-playfair), Georgia, 'Times New Roman', serif";
    case "cinzel":
      return "var(--font-cinzel), Palatino, 'Palatino Linotype', serif";
    case "cormorant":
      return "var(--font-cormorant), Georgia, serif";
    case "marcellus":
      return "var(--font-marcellus), Georgia, serif";
    case "garamond":
      return "var(--font-eb-garamond), Georgia, serif";
    case "jost":
      return "var(--font-jost), var(--font-sans), sans-serif";
  }
}

export function newMemoryId(prefix: string): string {
  const cryptoApi = globalThis.crypto;
  const rand =
    cryptoApi && "randomUUID" in cryptoApi
      ? cryptoApi.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}
