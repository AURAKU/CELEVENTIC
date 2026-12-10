import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Theatre. Theatrical productions and stage performances.
 * Category Theatre, version 1. Publication is stored on each template.
 * Register later by importing theatreModule into the catalog index.
 */

const HOUSE = "#140810";
const INK = "#f7f1ea";
const MUTED = "#e6d5c8";
const GOLD = "#e8c97a";
const ON_GOLD = "#1a140b";
const VELVET = "#6b1d3a";
const ARCH = "#8e2a45";
const GALLERY = "#2a1220";
const ROSE = "#f3d5c4";
const BOX = "#24141e";
const BOX_INK = "#f3e6da";
const SCONCE = "#f6e7c1";
const FLOOR = "#2a160e";
const BULB = "#f0d48a";
const PAPER = "#f6f0e6";
const PAPER_INK = "#1c140f";
const MAST = "#5a1830";
const MAST_INK = "#fbf6f1";
const STILL = "#e4d5c4";
const COLOPHON = "#2c161c";
const RULE = "#1c140f";

type Canvas = { width: number; height: number };

function circles(id: string, key: string, count: number, x: number, y: number, size: number, step: number, color: string): TemplateBlock[] {
  return Array.from({ length: count }, (_, index) =>
    shape(id, `${key}-${index}`, { x: x + index * step, y, width: size, height: size, color, variant: "circle", zIndex: 4 }),
  );
}

function proscenium(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "valance", { x: 0, y: 0, width: canvas.width, height: 168, color: GOLD, zIndex: 2 }),
      shape(id, "arch", { x: 64, y: 148, width: 592, height: 14, color: ARCH, zIndex: 3 }),
      shape(id, "curtain-left", { x: 0, y: 168, width: 56, height: 748, color: VELVET, zIndex: 4 }),
      shape(id, "curtain-right", { x: canvas.width - 56, y: 168, width: 56, height: 748, color: VELVET, zIndex: 4 }),
      shape(id, "apron", { x: 0, y: 916, width: canvas.width, height: 20, color: GOLD, zIndex: 4 }),
      text(id, "mark", { x: 48, y: 22, width: 280, font: "Cinzel", fontSize: 14, color: ON_GOLD, content: "PROSCENIUM" }),
      title(id, 48, 48, 624, 36, ON_GOLD, "Playfair Display"),
      editable(id, "billing", "Curtain up", 48, 104, 360, 16, ON_GOLD, "Playfair Display"),
      artwork(id, 68, 176, 584, 724),
      ...splitFields(id, 40, 956, 30, 15, MUTED, 220),
      sponsor(id, 40, 1160, 150, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "valance", { x: 0, y: 0, width: canvas.width, height: 96, color: GOLD, zIndex: 2 }),
      shape(id, "arch", { x: 760, y: 96, width: 456, height: 12, color: ARCH, zIndex: 3 }),
      shape(id, "curtain-left", { x: 748, y: 108, width: 40, height: 400, color: VELVET, zIndex: 4 }),
      shape(id, "curtain-right", { x: canvas.width - 40, y: 108, width: 40, height: 400, color: VELVET, zIndex: 4 }),
      shape(id, "apron", { x: 748, y: 508, width: canvas.width - 748, height: 16, color: GOLD, zIndex: 4 }),
      text(id, "mark", { x: 40, y: 8, width: 240, font: "Cinzel", fontSize: 13, color: ON_GOLD, content: "PROSCENIUM" }),
      title(id, 40, 28, 640, 26, ON_GOLD, "Playfair Display"),
      editable(id, "billing", "Curtain up", 40, 62, 360, 14, ON_GOLD, "Playfair Display"),
      ...splitFields(id, 40, 120, 28, 14, MUTED, 260),
      artwork(id, 796, 116, 436, 380),
      sponsor(id, 40, 400, 160, 48),
      ...qrPlate(id, 36, 548, 140, 12),
    ];
  }
  return [
    shape(id, "valance", { x: 0, y: 0, width: canvas.width, height: 72, color: GOLD, zIndex: 2 }),
    shape(id, "arch", { x: 20, y: 72, width: 500, height: 8, color: ARCH, zIndex: 3 }),
    shape(id, "curtain-left", { x: 0, y: 80, width: 16, height: 124, color: VELVET, zIndex: 4 }),
    shape(id, "curtain-right", { x: 516, y: 80, width: 16, height: 124, color: VELVET, zIndex: 4 }),
    shape(id, "apron", { x: 0, y: 204, width: 540, height: 10, color: GOLD, zIndex: 4 }),
    text(id, "mark", { x: 16, y: 6, width: 200, font: "Cinzel", fontSize: 12, color: ON_GOLD, content: "PROSCENIUM" }),
    title(id, 16, 22, 500, 18, ON_GOLD, "Playfair Display"),
    editable(id, "billing", "Curtain up", 16, 48, 340, 12, ON_GOLD, "Playfair Display"),
    artwork(id, 22, 86, 488, 110),
    ...splitFields(id, 16, 222, 18, 12, MUTED, 190, 16),
    sponsor(id, 548, 86, 100, 36),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function velvetHouse(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "gallery", { x: 0, y: 0, width: canvas.width, height: 210, color: GALLERY, zIndex: 2 }),
      shape(id, "aisle", { x: 0, y: 210, width: 28, height: canvas.height - 210, color: GOLD, zIndex: 2 }),
      shape(id, "rail", { x: 28, y: 948, width: canvas.width - 28, height: 16, color: GOLD, zIndex: 4 }),
      ...circles(id, "seat", 7, 40, 150, 28, 70, ROSE),
      text(id, "mark", { x: 36, y: 24, width: 240, font: "Cinzel", fontSize: 14, color: INK, content: "THE HOUSE" }),
      title(id, 36, 48, 640, 34, INK, "Cinzel"),
      editable(id, "billing", "Dress circle", 36, 96, 360, 16, INK, "Cinzel"),
      sponsor(id, 500, 150, 160, 44),
      artwork(id, 52, 230, 632, 690),
      ...column(id, BODY, 52, 980, 28, 14, MUTED, 420),
      ...qrPlate(id, 536, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "gallery", { x: 0, y: 0, width: canvas.width, height: 112, color: GALLERY, zIndex: 2 }),
      shape(id, "aisle", { x: 0, y: 112, width: 20, height: canvas.height - 112, color: GOLD, zIndex: 2 }),
      shape(id, "rail", { x: 20, y: 500, width: 700, height: 14, color: GOLD, zIndex: 4 }),
      ...circles(id, "seat", 7, 520, 72, 22, 48, ROSE),
      text(id, "mark", { x: 36, y: 10, width: 200, font: "Cinzel", fontSize: 12, color: INK, content: "THE HOUSE" }),
      title(id, 36, 28, 460, 26, INK, "Cinzel"),
      editable(id, "billing", "Dress circle", 36, 64, 360, 14, INK, "Cinzel"),
      ...splitFields(id, 40, 136, 28, 14, MUTED, 270),
      artwork(id, 760, 136, 480, 340),
      sponsor(id, 40, 420, 160, 48),
      ...qrPlate(id, 1100, 548, 140, 12),
    ];
  }
  return [
    shape(id, "gallery", { x: 0, y: 0, width: canvas.width, height: 78, color: GALLERY, zIndex: 2 }),
    shape(id, "aisle", { x: 0, y: 78, width: 14, height: canvas.height - 78, color: GOLD, zIndex: 2 }),
    shape(id, "rail", { x: 14, y: 228, width: 500, height: 10, color: GOLD, zIndex: 4 }),
    ...circles(id, "seat", 6, 430, 46, 16, 28, ROSE),
    text(id, "mark", { x: 20, y: 6, width: 160, font: "Cinzel", fontSize: 12, color: INK, content: "THE HOUSE" }),
    title(id, 20, 22, 380, 16, INK, "Cinzel"),
    editable(id, "billing", "Dress circle", 20, 44, 280, 12, INK, "Cinzel"),
    artwork(id, 20, 88, 490, 128),
    sponsor(id, 530, 88, 110, 36),
    ...splitFields(id, 20, 248, 18, 12, MUTED, 180, 16),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function boxSeat(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "box", { x: 0, y: 0, width: 300, height: canvas.height, color: BOX, zIndex: 1 }),
      shape(id, "box-rail", { x: 300, y: 0, width: 16, height: canvas.height, color: GOLD, zIndex: 2 }),
      shape(id, "sconce", { x: 114, y: 28, width: 72, height: 72, color: SCONCE, variant: "circle", zIndex: 4 }),
      shape(id, "plaque", { x: 28, y: 116, width: 244, height: 96, color: GOLD, zIndex: 3 }),
      text(id, "mark", { x: 40, y: 132, width: 220, font: "Cinzel", fontSize: 14, color: ON_GOLD, content: "BOX SEAT" }),
      editable(id, "billing", "Private box", 40, 158, 220, 15, ON_GOLD, "Cormorant Garamond"),
      ...column(id, BODY, 28, 236, 32, 15, BOX_INK, 250),
      sponsor(id, 28, 980, 200, 52),
      title(id, 344, 36, 340, 36, INK, "Cormorant Garamond"),
      artwork(id, 344, 120, 340, 920),
      ...qrPlate(id, 544, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "box", { x: 0, y: 0, width: 620, height: canvas.height, color: BOX, zIndex: 1 }),
      shape(id, "box-rail", { x: 620, y: 0, width: 16, height: canvas.height, color: GOLD, zIndex: 2 }),
      shape(id, "sconce", { x: 36, y: 28, width: 56, height: 56, color: SCONCE, variant: "circle", zIndex: 4 }),
      shape(id, "plaque", { x: 108, y: 24, width: 470, height: 72, color: GOLD, zIndex: 3 }),
      text(id, "mark", { x: 124, y: 36, width: 280, font: "Cinzel", fontSize: 14, color: ON_GOLD, content: "BOX SEAT" }),
      editable(id, "billing", "Private box", 124, 58, 300, 14, ON_GOLD, "Cormorant Garamond"),
      ...splitFields(id, 36, 120, 28, 14, BOX_INK, 250),
      sponsor(id, 36, 300, 200, 48),
      title(id, 668, 32, 560, 32, INK, "Cormorant Garamond"),
      artwork(id, 668, 112, 560, 520),
      ...qrPlate(id, 40, 548, 140, 12),
    ];
  }
  return [
    shape(id, "box", { x: 0, y: 0, width: 310, height: canvas.height, color: BOX, zIndex: 1 }),
    shape(id, "box-rail", { x: 310, y: 0, width: 12, height: canvas.height, color: GOLD, zIndex: 2 }),
    shape(id, "sconce", { x: 16, y: 10, width: 28, height: 28, color: SCONCE, variant: "circle", zIndex: 4 }),
    shape(id, "plaque", { x: 52, y: 8, width: 240, height: 52, color: GOLD, zIndex: 3 }),
    text(id, "mark", { x: 60, y: 12, width: 200, font: "Cinzel", fontSize: 12, color: ON_GOLD, content: "BOX SEAT" }),
    editable(id, "billing", "Private box", 60, 30, 210, 12, ON_GOLD, "Cormorant Garamond"),
    ...column(id, BODY, 16, 70, 20, 12, BOX_INK, 270),
    sponsor(id, 16, 300, 150, 40),
    title(id, 340, 12, 300, 18, INK, "Cormorant Garamond"),
    artwork(id, 340, 44, 300, 190),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function footlights(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "border", { x: 0, y: 0, width: canvas.width, height: 10, color: GOLD, zIndex: 4 }),
      shape(id, "stage-floor", { x: 0, y: 980, width: canvas.width, height: canvas.height - 980, color: FLOOR, zIndex: 2 }),
      ...circles(id, "footlight", 9, 24, 956, 32, 68, BULB),
      text(id, "mark", { x: 28, y: 24, width: 220, font: "Oswald", fontSize: 14, color: GOLD, content: "FOOTLIGHTS" }),
      title(id, 28, 48, 640, 36, INK, "Oswald"),
      editable(id, "billing", "Act one", 28, 100, 280, 16, MUTED, "Oswald"),
      ...splitFields(id, 28, 132, 26, 14, MUTED, 300),
      artwork(id, 24, 250, 672, 690),
      sponsor(id, 28, 1148, 150, 48),
      ...qrPlate(id, 508, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "border", { x: 0, y: 0, width: canvas.width, height: 8, color: GOLD, zIndex: 4 }),
      shape(id, "stage-floor", { x: 0, y: 568, width: canvas.width, height: canvas.height - 568, color: FLOOR, zIndex: 2 }),
      ...circles(id, "footlight", 10, 24, 548, 28, 64, BULB),
      text(id, "mark", { x: 28, y: 18, width: 180, font: "Oswald", fontSize: 13, color: GOLD, content: "FOOTLIGHTS" }),
      title(id, 28, 38, 520, 28, INK, "Oswald"),
      editable(id, "billing", "Act one", 28, 76, 260, 14, MUTED, "Oswald"),
      ...splitFields(id, 28, 104, 26, 14, MUTED, 240),
      artwork(id, 600, 20, 640, 512),
      sponsor(id, 28, 600, 160, 48),
      ...qrPlate(id, 1088, 548, 140, 12),
    ];
  }
  return [
    shape(id, "border", { x: 0, y: 0, width: canvas.width, height: 6, color: GOLD, zIndex: 4 }),
    shape(id, "stage-floor", { x: 0, y: 312, width: canvas.width, height: canvas.height - 312, color: FLOOR, zIndex: 2 }),
    ...circles(id, "footlight", 8, 16, 296, 22, 40, BULB),
    text(id, "mark", { x: 16, y: 12, width: 150, font: "Oswald", fontSize: 12, color: GOLD, content: "FOOTLIGHTS" }),
    title(id, 16, 28, 420, 18, INK, "Oswald"),
    editable(id, "billing", "Act one", 448, 12, 180, 12, MUTED, "Oswald"),
    ...splitFields(id, 16, 56, 18, 12, MUTED, 200, 12),
    artwork(id, 16, 140, 500, 148),
    sponsor(id, 530, 140, 110, 36),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function playbill(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "masthead", { x: 0, y: 0, width: canvas.width, height: 188, color: MAST, zIndex: 2 }),
      shape(id, "rule-top", { x: 40, y: 208, width: 160, height: 4, color: RULE, zIndex: 4 }),
      shape(id, "rule-mid", { x: 40, y: 360, width: 280, height: 3, color: RULE, zIndex: 4 }),
      shape(id, "still-mat", { x: 40, y: 384, width: 640, height: 540, color: STILL, zIndex: 2 }),
      shape(id, "colophon", { x: 0, y: 972, width: canvas.width, height: canvas.height - 972, color: COLOPHON, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 28, width: 280, font: "Cinzel", fontSize: 14, color: MAST_INK, content: "PLAYBILL" }),
      title(id, 40, 56, 640, 40, MAST_INK, "Fraunces"),
      editable(id, "billing", "This evening", 40, 116, 420, 16, MAST_INK, "Fraunces"),
      ...splitFields(id, 40, 224, 30, 15, PAPER_INK, 290, 24),
      artwork(id, 56, 400, 608, 508),
      sponsor(id, 40, 1020, 160, 48),
      ...qrPlate(id, 528, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "masthead", { x: 0, y: 0, width: canvas.width, height: 100, color: MAST, zIndex: 2 }),
      shape(id, "rule-top", { x: 36, y: 120, width: 140, height: 4, color: RULE, zIndex: 4 }),
      shape(id, "rule-mid", { x: 36, y: 340, width: 200, height: 3, color: RULE, zIndex: 4 }),
      shape(id, "still-mat", { x: 680, y: 124, width: 540, height: 380, color: STILL, zIndex: 2 }),
      shape(id, "colophon", { x: 0, y: 520, width: canvas.width, height: canvas.height - 520, color: COLOPHON, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 16, width: 240, font: "Cinzel", fontSize: 13, color: MAST_INK, content: "PLAYBILL" }),
      title(id, 36, 36, 680, 30, MAST_INK, "Fraunces"),
      editable(id, "billing", "This evening", 760, 40, 360, 16, MAST_INK, "Fraunces"),
      ...splitFields(id, 36, 140, 26, 14, PAPER_INK, 260),
      artwork(id, 696, 140, 508, 348),
      sponsor(id, 36, 580, 180, 48),
      ...qrPlate(id, 1116, 548, 140, 12),
    ];
  }
  return [
    shape(id, "masthead", { x: 0, y: 0, width: canvas.width, height: 64, color: MAST, zIndex: 2 }),
    shape(id, "rule-top", { x: 16, y: 74, width: 100, height: 3, color: RULE, zIndex: 4 }),
    shape(id, "rule-mid", { x: 16, y: 168, width: 120, height: 3, color: RULE, zIndex: 4 }),
    shape(id, "still-mat", { x: 16, y: 180, width: 470, height: 140, color: STILL, zIndex: 2 }),
    shape(id, "colophon", { x: 16, y: 332, width: 300, height: 52, color: COLOPHON, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 8, width: 160, font: "Cinzel", fontSize: 12, color: MAST_INK, content: "PLAYBILL" }),
    title(id, 16, 26, 420, 18, MAST_INK, "Fraunces"),
    editable(id, "billing", "This evening", 450, 28, 220, 12, MAST_INK, "Fraunces"),
    ...splitFields(id, 16, 86, 18, 12, PAPER_INK, 180, 14),
    artwork(id, 28, 192, 446, 116),
    sponsor(id, 510, 192, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "theatre-proscenium": proscenium,
  "theatre-velvet-house": velvetHouse,
  "theatre-box-seat": boxSeat,
  "theatre-footlights": footlights,
  "theatre-playbill": playbill,
};

function entry(
  partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">,
  mode: PremiumTemplate["accessibility"]["contrast"],
): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "theatre",
    category: "Theatre",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: mode, minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const on = (keys: readonly string[], surface: string) => keys.map((blockKey) => ({ blockKey, surface }));
const cast = ["mark", "title", "billing"] as const;

export const THEATRE_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "theatre-proscenium",
    title: "The Proscenium",
    description: "A gold valance and velvet curtains frame the stage opening, with the apron under the scene.",
    style: "theatre-arch",
    tokens: { background: HOUSE, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [...on(cast, GOLD), ...on(BODY, HOUSE)],
  }, "light-on-dark"),
  entry({
    id: "theatre-velvet-house",
    title: "Velvet House",
    description: "The dress circle, a side aisle, and a row of house seats sit above the orchestra rail.",
    style: "theatre-auditorium",
    tokens: { background: HOUSE, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [...on(cast, GALLERY), ...on(BODY, HOUSE)],
  }, "light-on-dark"),
  entry({
    id: "theatre-box-seat",
    title: "Box Seat",
    description: "A private box with a wall sconce and plaque, opening onto the stage photograph.",
    style: "theatre-box",
    tokens: { background: HOUSE, accent: GOLD, ink: INK, muted: BOX_INK, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: GOLD },
      { blockKey: "billing", surface: GOLD },
      { blockKey: "title", surface: HOUSE },
      ...on(BODY, BOX),
    ],
  }, "light-on-dark"),
  entry({
    id: "theatre-footlights",
    title: "Footlights",
    description: "A row of footlights lines the stage floor beneath the backdrop.",
    style: "theatre-lights",
    tokens: { background: HOUSE, accent: BULB, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [...on(["mark", "title", "billing", ...BODY], HOUSE)],
  }, "light-on-dark"),
  entry({
    id: "theatre-playbill",
    title: "Playbill",
    description: "A printed programme with a masthead, editorial rules, a production still, and a closing colophon.",
    style: "theatre-programme",
    tokens: { background: PAPER, accent: MAST, ink: PAPER_INK, muted: PAPER_INK, headingFont: "Fraunces", bodyFont: "Inter" },
    contrast: [...on(cast, MAST), ...on(BODY, PAPER)],
  }, "dark-on-light"),
];

export function theatreBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function theatreContrastSurface(_id: string, _format: TicketFormatId, _blockKey: string): string | null {
  return null;
}

export const theatreModule = {
  collectionId: "theatre" as const,
  templates: THEATRE_TEMPLATES,
  blocks: theatreBlocks,
  contrastSurface: theatreContrastSurface,
};
