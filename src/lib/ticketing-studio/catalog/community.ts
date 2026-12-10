import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Community. Schools, charity, cultural, and community events.
 * Category Community, version 1. Publication stays on the template records.
 */

const PAPER = "#f3eee4";
const NAVY = "#1b3a5c";
const RIBBON_INK = "#f4f7fb";
const SCHOOL_INK = "#1c2430";
const PENCIL = "#d06a2b";
const BELL = "#e2b657";
const SLATE = "#24344a";

const MEADOW = "#10241c";
const CANVAS = "#f3efe4";
const CANVAS_INK = "#163028";
const MEADOW_INK = "#e7f2ea";
const BUNTING = "#c4524a";
const FINIAL = "#e2b657";
const POLE = "#6b4a2a";
const STALL = "#1a3d2e";

const NIGHT_PLUM = "#1c1218";
const TEXTILE = "#6e2438";
const TEXTILE_INK = "#f8efe8";
const TEXTILE_FIELD = "#f3e0d4";
const LANTERN = "#e8c56b";
const PLINTH = "#2a1a22";
const HEM = "#4a1828";
const TASSEL = "#e8c56b";

const GREEN_PAPER = "#e7f2df";
const SKY = "#1f4d73";
const SKY_INK = "#f3f7fb";
const GREEN_INK = "#1a3324";
const SUN = "#f0c14a";
const PATH = "#c4a574";
const LAWN = "#2f6b45";
const BENCH = "#6b4f3a";

const HALL = "#241810";
const PLACECARD = "#f6f1e6";
const CARD_INK = "#241810";
const HALL_INK = "#f3e6d4";
const RUNNER = "#7a1f2b";
const CANDLE = "#f2d48a";
const NAPKIN = "#efe6d6";
const MENU = "#3d2a22";

type Canvas = { width: number; height: number };

function layoutSchool(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "pencil", { x: 0, y: 0, width: 18, height: canvas.height, color: PENCIL, zIndex: 2 }),
      shape(id, "ribbon", { x: 18, y: 0, width: canvas.width - 18, height: 168, color: NAVY, zIndex: 2 }),
      text(id, "mark", { x: 48, y: 28, width: 240, font: "Cinzel", fontSize: 13, color: RIBBON_INK, content: "SCHOOL DAY" }),
      title(id, 48, 64, 520, 34, RIBBON_INK, "Oswald"),
      shape(id, "bell", { x: 592, y: 36, width: 72, height: 72, color: BELL, variant: "circle", zIndex: 4 }),
      ...splitFields(id, 40, 192, 32, 14, SCHOOL_INK, 280, 36),
      shape(id, "rule", { x: 40, y: 320, width: 640, height: 4, color: NAVY, zIndex: 3 }),
      artwork(id, 40, 340, 640, 620),
      sponsor(id, 40, 1000, 180, 56),
      shape(id, "slate", { x: 0, y: 1160, width: canvas.width, height: canvas.height - 1160, color: SLATE, zIndex: 1 }),
      ...qrPlate(id, 520, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "pencil", { x: 0, y: 0, width: 16, height: canvas.height, color: PENCIL, zIndex: 2 }),
      shape(id, "ribbon", { x: 16, y: 0, width: canvas.width - 16, height: 108, color: NAVY, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 16, width: 220, font: "Cinzel", fontSize: 13, color: RIBBON_INK, content: "SCHOOL DAY" }),
      title(id, 40, 44, 700, 30, RIBBON_INK, "Oswald"),
      shape(id, "bell", { x: 1100, y: 24, width: 64, height: 64, color: BELL, variant: "circle", zIndex: 4 }),
      ...splitFields(id, 40, 128, 28, 14, SCHOOL_INK, 250, 30),
      shape(id, "rule", { x: 40, y: 244, width: 540, height: 4, color: NAVY, zIndex: 3 }),
      artwork(id, 640, 128, 600, 400),
      sponsor(id, 40, 560, 160, 52),
      shape(id, "slate", { x: 0, y: 640, width: canvas.width, height: canvas.height - 640, color: SLATE, zIndex: 1 }),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "pencil", { x: 0, y: 0, width: 12, height: canvas.height, color: PENCIL, zIndex: 2 }),
    shape(id, "ribbon", { x: 12, y: 0, width: canvas.width - 12, height: 72, color: NAVY, zIndex: 2 }),
    text(id, "mark", { x: 24, y: 8, width: 140, font: "Cinzel", fontSize: 12, color: RIBBON_INK, content: "SCHOOL DAY" }),
    title(id, 170, 28, 420, 18, RIBBON_INK, "Oswald"),
    shape(id, "bell", { x: 640, y: 16, width: 40, height: 40, color: BELL, variant: "circle", zIndex: 4 }),
    ...splitFields(id, 24, 84, 18, 12, SCHOOL_INK, 200, 24),
    shape(id, "rule", { x: 24, y: 156, width: 440, height: 4, color: NAVY, zIndex: 3 }),
    artwork(id, 24, 168, 460, 200),
    sponsor(id, 500, 168, 120, 44),
    shape(id, "slate", { x: 0, y: 368, width: canvas.width, height: canvas.height - 368, color: SLATE, zIndex: 1 }),
    ...qrPlate(id, 652, 256, 112, 12),
  ];
}

function layoutCharity(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 148, color: CANVAS, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 22, width: 280, font: "Cinzel", fontSize: 13, color: CANVAS_INK, content: "CHARITY FAIR" }),
      title(id, 40, 52, 500, 34, CANVAS_INK, "Playfair Display"),
      shape(id, "finial", { x: 608, y: 32, width: 72, height: 72, color: FINIAL, variant: "circle", zIndex: 4 }),
      shape(id, "pole-left", { x: 24, y: 148, width: 16, height: 900, color: POLE, zIndex: 2 }),
      shape(id, "pole-right", { x: 680, y: 148, width: 16, height: 900, color: POLE, zIndex: 2 }),
      shape(id, "bunting", { x: 40, y: 148, width: 640, height: 14, color: BUNTING, zIndex: 3 }),
      artwork(id, 48, 180, 624, 500),
      ...splitFields(id, 48, 710, 30, 14, MEADOW_INK, 260, 48),
      sponsor(id, 48, 860, 160, 52),
      shape(id, "stall", { x: 0, y: 980, width: canvas.width, height: canvas.height - 980, color: STALL, zIndex: 1 }),
      ...qrPlate(id, 524, 1076, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 100, color: CANVAS, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 14, width: 200, font: "Cinzel", fontSize: 13, color: CANVAS_INK, content: "CHARITY FAIR" }),
      title(id, 36, 42, 640, 28, CANVAS_INK, "Playfair Display"),
      shape(id, "finial", { x: 1080, y: 18, width: 60, height: 60, color: FINIAL, variant: "circle", zIndex: 4 }),
      shape(id, "pole-left", { x: 0, y: 100, width: 14, height: canvas.height - 100, color: POLE, zIndex: 2 }),
      shape(id, "pole-right", { x: canvas.width - 14, y: 100, width: 14, height: canvas.height - 100, color: POLE, zIndex: 2 }),
      shape(id, "bunting", { x: 20, y: 100, width: 900, height: 12, color: BUNTING, zIndex: 3 }),
      artwork(id, 36, 128, 700, 420),
      ...column(id, BODY, 760, 128, 28, 14, MEADOW_INK, 280),
      sponsor(id, 760, 400, 160, 52),
      shape(id, "stall", { x: 0, y: 580, width: canvas.width, height: canvas.height - 580, color: STALL, zIndex: 1 }),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 56, color: CANVAS, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 6, width: 140, font: "Cinzel", fontSize: 12, color: CANVAS_INK, content: "CHARITY FAIR" }),
    title(id, 160, 26, 400, 16, CANVAS_INK, "Playfair Display"),
    shape(id, "finial", { x: 680, y: 10, width: 32, height: 32, color: FINIAL, variant: "circle", zIndex: 4 }),
    shape(id, "pole-left", { x: 0, y: 56, width: 10, height: canvas.height - 56, color: POLE, zIndex: 2 }),
    shape(id, "pole-right", { x: canvas.width - 10, y: 56, width: 10, height: canvas.height - 56, color: POLE, zIndex: 2 }),
    shape(id, "bunting", { x: 16, y: 56, width: 500, height: 8, color: BUNTING, zIndex: 3 }),
    artwork(id, 16, 72, 400, 200),
    ...column(id, BODY, 430, 72, 18, 12, MEADOW_INK, 180),
    sponsor(id, 430, 224, 110, 36),
    shape(id, "stall", { x: 0, y: 300, width: canvas.width, height: canvas.height - 300, color: STALL, zIndex: 1 }),
    ...qrPlate(id, 648, 260, 112, 12),
  ];
}

function layoutCultural(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "textile", { x: 0, y: 0, width: 280, height: canvas.height, color: TEXTILE, zIndex: 2 }),
      text(id, "mark", { x: 28, y: 36, width: 220, font: "Cinzel", fontSize: 13, color: TEXTILE_INK, content: "CULTURAL NIGHT" }),
      title(id, 28, 72, 224, 32, TEXTILE_INK, "Cormorant Garamond"),
      ...column(id, BODY, 28, 140, 36, 14, TEXTILE_FIELD, 220),
      sponsor(id, 28, 448, 160, 52),
      shape(id, "lantern", { x: 88, y: 700, width: 100, height: 100, color: LANTERN, variant: "circle", zIndex: 4 }),
      shape(id, "hem", { x: 0, y: 1200, width: 280, height: canvas.height - 1200, color: HEM, zIndex: 3 }),
      shape(id, "tassel", { x: 280, y: 0, width: 18, height: 120, color: TASSEL, zIndex: 3 }),
      artwork(id, 312, 36, 372, 900),
      shape(id, "plinth", { x: 300, y: 980, width: 400, height: canvas.height - 980, color: PLINTH, zIndex: 1 }),
      ...qrPlate(id, 536, 1100, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "textile", { x: 0, y: 0, width: 360, height: canvas.height, color: TEXTILE, zIndex: 2 }),
      text(id, "mark", { x: 28, y: 24, width: 300, font: "Cinzel", fontSize: 13, color: TEXTILE_INK, content: "CULTURAL NIGHT" }),
      title(id, 28, 52, 300, 28, TEXTILE_INK, "Cormorant Garamond"),
      ...column(id, BODY, 28, 140, 32, 14, TEXTILE_FIELD, 300),
      sponsor(id, 28, 420, 160, 52),
      shape(id, "lantern", { x: 28, y: 520, width: 72, height: 72, color: LANTERN, variant: "circle", zIndex: 4 }),
      shape(id, "hem", { x: 0, y: 660, width: 360, height: canvas.height - 660, color: HEM, zIndex: 3 }),
      shape(id, "tassel", { x: 360, y: 0, width: 16, height: 140, color: TASSEL, zIndex: 3 }),
      artwork(id, 400, 28, 820, 480),
      shape(id, "plinth", { x: 400, y: 530, width: 520, height: 160, color: PLINTH, zIndex: 1 }),
      ...qrPlate(id, 1088, 540, 140, 12),
    ];
  }
  return [
    shape(id, "textile", { x: 0, y: 0, width: 250, height: canvas.height, color: TEXTILE, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 8, width: 210, font: "Cinzel", fontSize: 12, color: TEXTILE_INK, content: "CULTURAL NIGHT" }),
    title(id, 16, 28, 210, 16, TEXTILE_INK, "Cormorant Garamond"),
    ...column(id, BODY, 16, 56, 18, 12, TEXTILE_FIELD, 210),
    sponsor(id, 16, 210, 140, 40),
    shape(id, "lantern", { x: 16, y: 270, width: 48, height: 48, color: LANTERN, variant: "circle", zIndex: 4 }),
    shape(id, "hem", { x: 0, y: 360, width: 250, height: canvas.height - 360, color: HEM, zIndex: 3 }),
    shape(id, "tassel", { x: 250, y: 0, width: 12, height: 80, color: TASSEL, zIndex: 3 }),
    artwork(id, 270, 16, 500, 220),
    shape(id, "plinth", { x: 270, y: 248, width: 360, height: canvas.height - 248, color: PLINTH, zIndex: 1 }),
    ...qrPlate(id, 656, 268, 112, 12),
  ];
}

function layoutTown(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 220, color: SKY, zIndex: 2 }),
      text(id, "mark", { x: 56, y: 28, width: 240, font: "Cinzel", fontSize: 13, color: SKY_INK, content: "TOWN GREEN" }),
      title(id, 56, 78, 480, 34, SKY_INK, "Cinzel"),
      shape(id, "sun", { x: 580, y: 36, width: 96, height: 96, color: SUN, variant: "circle", zIndex: 4 }),
      shape(id, "path", { x: 80, y: 220, width: 560, height: 24, color: PATH, zIndex: 3 }),
      ...splitFields(id, 40, 268, 30, 14, GREEN_INK, 280, 40),
      artwork(id, 40, 410, 640, 520),
      shape(id, "lawn", { x: 0, y: 960, width: canvas.width, height: canvas.height - 960, color: LAWN, zIndex: 1 }),
      sponsor(id, 40, 984, 160, 48),
      shape(id, "bench", { x: 220, y: 1000, width: 240, height: 28, color: BENCH, zIndex: 3 }),
      ...qrPlate(id, 516, 1048, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 96, color: SKY, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 14, width: 200, font: "Cinzel", fontSize: 13, color: SKY_INK, content: "TOWN GREEN" }),
      title(id, 36, 44, 640, 28, SKY_INK, "Cinzel"),
      shape(id, "sun", { x: 1140, y: 18, width: 60, height: 60, color: SUN, variant: "circle", zIndex: 4 }),
      shape(id, "path", { x: 0, y: 96, width: canvas.width, height: 16, color: PATH, zIndex: 3 }),
      ...splitFields(id, 36, 132, 26, 14, GREEN_INK, 240, 24),
      artwork(id, 600, 132, 640, 400),
      shape(id, "lawn", { x: 0, y: 560, width: canvas.width, height: canvas.height - 560, color: LAWN, zIndex: 1 }),
      sponsor(id, 36, 580, 160, 52),
      shape(id, "bench", { x: 220, y: 590, width: 200, height: 24, color: BENCH, zIndex: 3 }),
      ...qrPlate(id, 1092, 548, 140, 12),
    ];
  }
  return [
    shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 64, color: SKY, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 6, width: 140, font: "Cinzel", fontSize: 12, color: SKY_INK, content: "TOWN GREEN" }),
    title(id, 160, 24, 400, 18, SKY_INK, "Cinzel"),
    shape(id, "sun", { x: 680, y: 12, width: 36, height: 36, color: SUN, variant: "circle", zIndex: 4 }),
    shape(id, "path", { x: 0, y: 64, width: canvas.width, height: 10, color: PATH, zIndex: 3 }),
    ...splitFields(id, 16, 84, 18, 12, GREEN_INK, 190, 16),
    artwork(id, 16, 164, 460, 140),
    sponsor(id, 490, 164, 120, 40),
    shape(id, "bench", { x: 490, y: 220, width: 140, height: 16, color: BENCH, zIndex: 3 }),
    shape(id, "lawn", { x: 0, y: 320, width: canvas.width, height: canvas.height - 320, color: LAWN, zIndex: 1 }),
    ...qrPlate(id, 660, 248, 112, 12),
  ];
}

function layoutBenefit(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "placecard", { x: 80, y: 36, width: 560, height: 160, color: PLACECARD, radius: 12, zIndex: 2 }),
      text(id, "mark", { x: 108, y: 52, width: 280, font: "Cinzel", fontSize: 13, color: CARD_INK, content: "BENEFIT" }),
      title(id, 108, 84, 500, 32, CARD_INK, "Playfair Display"),
      shape(id, "runner", { x: 0, y: 220, width: canvas.width, height: 20, color: RUNNER, zIndex: 3 }),
      shape(id, "candle", { x: 332, y: 260, width: 56, height: 56, color: CANDLE, variant: "circle", zIndex: 4 }),
      shape(id, "napkin", { x: 560, y: 260, width: 120, height: 16, color: NAPKIN, zIndex: 3 }),
      ...splitFields(id, 36, 340, 32, 14, HALL_INK, 250, 134),
      artwork(id, 36, 490, 648, 480),
      sponsor(id, 36, 992, 160, 48),
      shape(id, "menu", { x: 220, y: 996, width: 180, height: 48, color: MENU, radius: 6, zIndex: 2 }),
      ...qrPlate(id, 520, 1064, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "placecard", { x: 36, y: 24, width: 620, height: 120, color: PLACECARD, radius: 12, zIndex: 2 }),
      text(id, "mark", { x: 56, y: 36, width: 240, font: "Cinzel", fontSize: 13, color: CARD_INK, content: "BENEFIT" }),
      title(id, 56, 64, 560, 30, CARD_INK, "Playfair Display"),
      shape(id, "runner", { x: 0, y: 160, width: canvas.width, height: 16, color: RUNNER, zIndex: 3 }),
      shape(id, "candle", { x: 700, y: 40, width: 48, height: 48, color: CANDLE, variant: "circle", zIndex: 4 }),
      shape(id, "napkin", { x: 780, y: 48, width: 120, height: 20, color: NAPKIN, zIndex: 3 }),
      ...splitFields(id, 36, 196, 28, 14, HALL_INK, 250, 30),
      artwork(id, 640, 196, 600, 340),
      shape(id, "menu", { x: 36, y: 520, width: 180, height: 48, color: MENU, radius: 6, zIndex: 2 }),
      sponsor(id, 36, 580, 160, 52),
      ...qrPlate(id, 1080, 548, 140, 12),
    ];
  }
  return [
    shape(id, "placecard", { x: 16, y: 12, width: 500, height: 70, color: PLACECARD, radius: 8, zIndex: 2 }),
    text(id, "mark", { x: 28, y: 18, width: 160, font: "Cinzel", fontSize: 12, color: CARD_INK, content: "BENEFIT" }),
    title(id, 28, 36, 460, 18, CARD_INK, "Playfair Display"),
    shape(id, "runner", { x: 0, y: 92, width: canvas.width, height: 10, color: RUNNER, zIndex: 3 }),
    shape(id, "candle", { x: 560, y: 20, width: 28, height: 28, color: CANDLE, variant: "circle", zIndex: 4 }),
    shape(id, "napkin", { x: 500, y: 112, width: 80, height: 12, color: NAPKIN, zIndex: 3 }),
    ...splitFields(id, 16, 112, 18, 12, HALL_INK, 190, 20),
    artwork(id, 16, 196, 460, 170),
    sponsor(id, 500, 140, 110, 36),
    shape(id, "menu", { x: 500, y: 190, width: 130, height: 40, color: MENU, radius: 6, zIndex: 2 }),
    ...qrPlate(id, 648, 252, 112, 12),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "community-school-day": layoutSchool,
  "community-charity-fair": layoutCharity,
  "community-cultural-night": layoutCultural,
  "community-town-green": layoutTown,
  "community-benefit": layoutBenefit,
};

function pairs(surface: string, keys: readonly string[]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

function template(partial: Omit<PremiumTemplate, "formats" | "publication" | "version" | "collectionId" | "category" | "accessibility" | "responsive" | "marketplace">): PremiumTemplate {
  const lightPage = partial.tokens.background === PAPER || partial.tokens.background === GREEN_PAPER;
  return {
    version: 1,
    collectionId: "community",
    category: "Community",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: lightPage ? "dark-on-light" : "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
    ...partial,
  };
}

export const COMMUNITY_TEMPLATES: PremiumTemplate[] = [
  template({
    id: "community-school-day",
    title: "School Day",
    description: "A navy school banner and brass bell above a ruled notebook, with the class photograph set below the margin.",
    style: "community-school",
    tokens: { background: PAPER, accent: BELL, ink: RIBBON_INK, muted: SCHOOL_INK, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      ...pairs(NAVY, ["mark", "title"]),
      ...pairs(PAPER, BODY),
    ],
  }),
  template({
    id: "community-charity-fair",
    title: "Charity Fair",
    description: "A canvas tent canopy, bunting, and stall poles, with the fair photograph under the eaves and the guest list above the counter.",
    style: "community-fair",
    tokens: { background: MEADOW, accent: BUNTING, ink: CANVAS_INK, muted: MEADOW_INK, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...pairs(CANVAS, ["mark", "title"]),
      ...pairs(MEADOW, BODY),
    ],
  }),
  template({
    id: "community-cultural-night",
    title: "Cultural Night",
    description: "A full-height textile panel for the guest list and lantern, with the cultural photograph hung on the open wall.",
    style: "community-cultural",
    tokens: { background: NIGHT_PLUM, accent: LANTERN, ink: TEXTILE_INK, muted: TEXTILE_FIELD, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [
      ...pairs(TEXTILE, ["mark", "title"]),
      ...pairs(TEXTILE, BODY),
    ],
  }),
  template({
    id: "community-town-green",
    title: "Town Green",
    description: "A civic sky and sun over a footpath, with the gathering photograph resting above the town lawn.",
    style: "community-green",
    tokens: { background: GREEN_PAPER, accent: SUN, ink: SKY_INK, muted: GREEN_INK, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [
      ...pairs(SKY, ["mark", "title"]),
      ...pairs(GREEN_PAPER, BODY),
    ],
  }),
  template({
    id: "community-benefit",
    title: "Benefit",
    description: "A place card and table runner for a community supper, with a candle beside the benefit photograph.",
    style: "community-benefit",
    tokens: { background: HALL, accent: RUNNER, ink: CARD_INK, muted: HALL_INK, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...pairs(PLACECARD, ["mark", "title"]),
      ...pairs(HALL, BODY),
    ],
  }),
];

export function communityBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function communityContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (format !== "portrait" && format !== "landscape" && format !== "compact") return null;
  const entry = COMMUNITY_TEMPLATES.find((item) => item.id === id);
  if (!entry) return null;
  return entry.contrast.find((item) => item.blockKey === blockKey)?.surface ?? null;
}

export const communityModule = {
  collectionId: "community" as const,
  templates: COMMUNITY_TEMPLATES,
  blocks: communityBlocks,
  contrastSurface: communityContrastSurface,
};
