import type { TemplateBlock } from "@/types/template-engine";

export type TicketFormatId = "portrait" | "landscape" | "compact";
export type TemplatePublication = "draft" | "published" | "archived";

export interface ContrastCheck {
  blockKey: string;
  surface: string;
}

export interface TicketCollection {
  id: string;
  version: number;
  title: string;
  description: string;
  category: string;
  publication: TemplatePublication;
}

export interface TemplateTokens {
  background: string;
  accent: string;
  ink: string;
  muted: string;
  headingFont: string;
  bodyFont: string;
}

export interface PremiumTemplate {
  id: string;
  version: number;
  collectionId: string;
  /** Authoritative primary category on the template record. */
  category: string;
  title: string;
  description: string;
  style: string;
  formats: TicketFormatId[];
  publication: TemplatePublication;
  tokens: TemplateTokens;
  accessibility: {
    contrast: "light-on-dark" | "dark-on-light";
    minBodyPx: number;
    motion: "optional-reduced-motion";
  };
  responsive: { mobileReadable: true; formats: TicketFormatId[] };
  marketplace: { eligible: true; payments: "not-in-this-phase" };
  contrast: ContrastCheck[];
}

export interface PremiumBlueprint {
  template: PremiumTemplate;
  blocks: TemplateBlock[];
}

/** One registrable ticket collection. Later collections append a module; they do not edit the catalog index. */
export interface CollectionModule {
  collectionId: string;
  templates: PremiumTemplate[];
  blocks(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] | null;
  contrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null;
}

export const PHASE1_OPEN_LIMITS = [
  { id: "real-device-touch", status: "open" },
  { id: "live-camera", status: "open" },
  { id: "gallery-drop-after-upload", status: "open" },
  { id: "two-browser-sessions", status: "open" },
  { id: "postgresql-concurrency", status: "open" },
  { id: "qa-login-cleanup", status: "resolved" },
] as const;

/** Elite layouts are published, and they still need an independent visual review. */
export const ELITE_VISUAL_REVIEW = { id: "elite-independent-visual-review", status: "open" } as const;
