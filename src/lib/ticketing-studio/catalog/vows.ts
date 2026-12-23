import type { TemplateBlock } from "@/types/template-engine";
import { artwork, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Vows. Wedding ceremonies and receptions.
 * Category Wedding, version 1. No prices are stored on these designs.
 */

const PAGE = "#f7f1e8";
const BAND = "#3d2428";
const INK = "#f8f1ea";
const MUTED = "#2a1a16";
const SEAL = "#c4a574";
const ACCENT = "#8a6a32";

type Canvas = { width: number; height: number };

function layout(id: string, format: TicketFormatId, canvas: Canvas, index: number, mark: string): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 150, color: BAND, zIndex: 2 }),
      shape(id, `vows-seal-${index}`, { x: 600, y: 36, width: 56, height: 56, color: SEAL, variant: "circle", zIndex: 4 }),
      text(id, "mark", { x: 40, y: 22, width: 280, font: "Cinzel", fontSize: 13, color: INK, content: mark }),
      title(id, 40, 56 + index * 4, 500, 28, INK, "Playfair Display"),
      ...splitFields(id, 36, 176, 30, 14, MUTED, 270, 28),
      artwork(id, 32 + index * 4, 340, 600, 500),
      sponsor(id, 36, 900, 160, 48),
      ...qrPlate(id, 496 + index * 8, 1096, 140, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 108, color: BAND, zIndex: 2 }),
      shape(id, `vows-seal-${index}`, { x: 1160, y: 28, width: 48, height: 48, color: SEAL, variant: "circle", zIndex: 4 }),
      text(id, "mark", { x: 40, y: 14, width: 240, font: "Cinzel", fontSize: 13, color: INK, content: mark }),
      title(id, 40, 40 + index * 3, 620, 26, INK, "Playfair Display"),
      ...splitFields(id, 40, 132, 26, 14, MUTED, 220, 16),
      artwork(id, 36 + index * 6, 280, 540, 250),
      sponsor(id, 40, 560, 150, 48),
      ...qrPlate(id, 1096 + index * 6, 548, 120, 12),
    ];
  }
  return [
    shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 72, color: BAND, zIndex: 2 }),
    shape(id, `vows-seal-${index}`, { x: 720, y: 16, width: 28, height: 28, color: SEAL, variant: "circle", zIndex: 4 }),
    text(id, "mark", { x: 16, y: 8, width: 180, font: "Cinzel", fontSize: 12, color: INK, content: mark }),
    title(id, 16, 28 + index * 2, 400, 16, INK, "Playfair Display"),
    ...splitFields(id, 16, 84, 16, 12, MUTED, 160, 12),
    artwork(id, 16 + index * 3, 168, 400, 120),
    sponsor(id, 440, 168, 100, 36),
    ...qrPlate(id, 648 + index * 4, 252, 104, 10),
  ];
}

const SPECS = [
  { id: "vows-ivory-aisle", title: "Ivory Aisle", mark: "THE AISLE", description: "An ivory ceremony band for the processional, with the couple photograph above the guest's own admission code." },
  { id: "vows-garden-arch", title: "Garden Arch", mark: "THE ARCH", description: "A garden ceremony layout with the floral photograph set between the vows and the admission code." },
  { id: "vows-gold-band", title: "Gold Band", mark: "THE BAND", description: "A gold seal on a rose band for the wedding party, leaving the admission code on its own plate." },
  { id: "vows-evening-vows", title: "Evening Vows", mark: "EVENING", description: "An evening ceremony card with the portrait above the table details and a separate admission code." },
  { id: "vows-family-table", title: "Family Table", mark: "THE TABLE", description: "A reception card for the family table, with the seating fields beside the admission code." },
] as const;

function pairs(surface: string, keys: readonly string[]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

export const VOWS_TEMPLATES: PremiumTemplate[] = SPECS.map((spec) => ({
  id: spec.id,
  version: 1,
  collectionId: "vows",
  category: "Wedding",
  title: spec.title,
  description: spec.description,
  style: "vows-ceremony",
  formats: ["portrait", "landscape", "compact"],
  publication: "published",
  tokens: { background: PAGE, accent: ACCENT, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
  accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
  responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
  marketplace: { eligible: true, payments: "not-in-this-phase" },
  contrast: [...pairs(BAND, ["mark", "title"]), ...pairs(PAGE, BODY)],
}));

const LAYOUTS = Object.fromEntries(SPECS.map((spec, index) => [spec.id, (id: string, format: TicketFormatId, canvas: Canvas) => layout(id, format, canvas, index, spec.mark)]));

export function vowsBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const draw = LAYOUTS[id];
  return draw ? draw(id, format, canvas) : null;
}

export function vowsContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (format !== "portrait" && format !== "landscape" && format !== "compact") return null;
  const entry = VOWS_TEMPLATES.find((item) => item.id === id);
  return entry?.contrast.find((item) => item.blockKey === blockKey)?.surface ?? null;
}

export const vowsModule = {
  collectionId: "vows" as const,
  templates: VOWS_TEMPLATES,
  blocks: vowsBlocks,
  contrastSurface: vowsContrastSurface,
};
