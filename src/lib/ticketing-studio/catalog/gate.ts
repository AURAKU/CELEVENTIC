import type { TemplateBlock } from "@/types/template-engine";
import { artwork, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Gate. General admission for public and private gatherings.
 * Category General admission, version 1. No prices are stored on these designs.
 */

const PAGE = "#f4f7f2";
const BAND = "#1e3a2f";
const INK = "#f4faf6";
const MUTED = "#14241c";
const SEAL = "#d7b56d";
const ACCENT = "#2f6b45";

type Canvas = { width: number; height: number };

function layout(id: string, format: TicketFormatId, canvas: Canvas, index: number, mark: string): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 146, color: BAND, zIndex: 2 }),
      shape(id, `gate-seal-${index}`, { x: 608, y: 40, width: 52, height: 52, color: SEAL, variant: "circle", zIndex: 4 }),
      text(id, "mark", { x: 36, y: 20, width: 300, font: "Oswald", fontSize: 13, color: INK, content: mark }),
      title(id, 36, 58 + index * 4, 500, 28, INK, "Oswald"),
      ...splitFields(id, 36, 172, 30, 14, MUTED, 270, 28),
      artwork(id, 40 + index * 4, 336, 590, 500),
      sponsor(id, 36, 896, 160, 48),
      ...qrPlate(id, 508 + index * 8, 1100, 136, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 104, color: BAND, zIndex: 2 }),
      shape(id, `gate-seal-${index}`, { x: 1172, y: 24, width: 48, height: 48, color: SEAL, variant: "circle", zIndex: 4 }),
      text(id, "mark", { x: 36, y: 12, width: 260, font: "Oswald", fontSize: 13, color: INK, content: mark }),
      title(id, 36, 38 + index * 3, 640, 26, INK, "Oswald"),
      ...splitFields(id, 36, 128, 26, 14, MUTED, 220, 16),
      artwork(id, 48 + index * 6, 276, 520, 250),
      sponsor(id, 36, 556, 150, 48),
      ...qrPlate(id, 1104 + index * 6, 544, 120, 12),
    ];
  }
  return [
    shape(id, "band", { x: 0, y: 0, width: canvas.width, height: 70, color: BAND, zIndex: 2 }),
    shape(id, `gate-seal-${index}`, { x: 732, y: 14, width: 28, height: 28, color: SEAL, variant: "circle", zIndex: 4 }),
    text(id, "mark", { x: 16, y: 6, width: 200, font: "Oswald", fontSize: 12, color: INK, content: mark }),
    title(id, 16, 26 + index * 2, 420, 16, INK, "Oswald"),
    ...splitFields(id, 16, 82, 16, 12, MUTED, 160, 12),
    artwork(id, 20 + index * 3, 166, 390, 122),
    sponsor(id, 430, 166, 100, 36),
    ...qrPlate(id, 656 + index * 4, 248, 104, 10),
  ];
}

const SPECS = [
  { id: "gate-open-lawn", title: "Open Lawn", mark: "GENERAL ADMISSION", description: "A lawn gathering card with the event photograph clear of the individual admission code." },
  { id: "gate-main-doors", title: "Main Doors", mark: "MAIN DOORS", description: "A door-admission layout for a public gathering, with the holder's seat fields beside their own code." },
  { id: "gate-day-pass", title: "Day Pass", mark: "DAY PASS", description: "A daytime general-admission pass. The code stays on the plate and is not copied into the artwork." },
  { id: "gate-standing-room", title: "Standing Room", mark: "STANDING", description: "A standing-room card with the crowd photograph above the admission code." },
  { id: "gate-all-welcome", title: "All Welcome", mark: "ALL WELCOME", description: "An open gathering card for private or public admission, with the code reserved for one holder." },
] as const;

function pairs(surface: string, keys: readonly string[]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

export const GATE_TEMPLATES: PremiumTemplate[] = SPECS.map((spec) => ({
  id: spec.id,
  version: 1,
  collectionId: "gate",
  category: "General admission",
  title: spec.title,
  description: spec.description,
  style: "gate-admission",
  formats: ["portrait", "landscape", "compact"],
  publication: "published",
  tokens: { background: PAGE, accent: ACCENT, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
  accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
  responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
  marketplace: { eligible: true, payments: "not-in-this-phase" },
  contrast: [...pairs(BAND, ["mark", "title"]), ...pairs(PAGE, BODY)],
}));

const LAYOUTS = Object.fromEntries(SPECS.map((spec, index) => [spec.id, (id: string, format: TicketFormatId, canvas: Canvas) => layout(id, format, canvas, index, spec.mark)]));

export function gateBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const draw = LAYOUTS[id];
  return draw ? draw(id, format, canvas) : null;
}

export function gateContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (format !== "portrait" && format !== "landscape" && format !== "compact") return null;
  const entry = GATE_TEMPLATES.find((item) => item.id === id);
  return entry?.contrast.find((item) => item.blockKey === blockKey)?.surface ?? null;
}

export const gateModule = {
  collectionId: "gate" as const,
  templates: GATE_TEMPLATES,
  blocks: gateBlocks,
  contrastSurface: gateContrastSurface,
};
