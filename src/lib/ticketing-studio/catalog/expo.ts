import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Expo. Exhibitions, trade shows, and product launches.
 * Category Exhibition, version 1. Publication is stored on each template.
 * Register later by importing expoModule into the catalog index.
 */

const PAVILION = "#101820";
const CANOPY = "#f3ead8";
const ON_CANOPY = "#1a140c";
const PAVILION_INK = "#f4efe6";
const PAVILION_MUTED = "#d5cbb8";
const BRASS = "#d4b06a";
const COLUMN = "#8d6a32";

const HALL = "#0e1418";
const SPINE = "#0b5e57";
const ON_SPINE = "#f4fffc";
const HALL_INK = "#f2f6f4";
const HALL_MUTED = "#c9ddd8";
const BOOTH = "#d5efe9";
const BAY = "#e7d7b1";
const DIRECTORY = "#1a2a30";

const FLOOR = "#121614";
const FLOOR_INK = "#eef3ee";
const FLOOR_MUTED = "#d2ddd4";
const AISLE = "#f0c14b";
const PLOT = "#1e3330";
const PLOT_MID = "#294239";
const KIOSK = "#3e5648";

const VOID = "#09090c";
const BEAM = "#f6f1e6";
const ON_BEAM = "#14120e";
const HALO = "#2c261c";
const SPOT = "#fff6df";
const REVEAL = "#e8c56b";

const PAPER = "#f7f4ee";
const PAPER_INK = "#142028";
const PAPER_MUTED = "#243038";
const CREDENTIAL = "#12343c";
const ON_CRED = "#f4faf8";
const CRED_SOFT = "#d7eeea";
const SLOT = "#0c242a";
const CLIP = "#c6a15a";
const MAT = "#e7dfd2";

type Canvas = { width: number; height: number };

function circles(id: string, key: string, count: number, x: number, y: number, size: number, step: number, color: string): TemplateBlock[] {
  return Array.from({ length: count }, (_, index) =>
    shape(id, `${key}-${index}`, { x: x + index * step, y, width: size, height: size, color, variant: "circle", zIndex: 4 }),
  );
}

function grandPavilion(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 188, color: CANOPY, zIndex: 2 }),
      shape(id, "lantern", { x: 616, y: 28, width: 72, height: 72, color: BRASS, variant: "circle", zIndex: 4 }),
      shape(id, "column-left", { x: 0, y: 188, width: 44, height: 736, color: COLUMN, zIndex: 3 }),
      shape(id, "column-right", { x: 676, y: 188, width: 44, height: 736, color: COLUMN, zIndex: 3 }),
      shape(id, "plinth", { x: 0, y: 924, width: canvas.width, height: 18, color: BRASS, zIndex: 4 }),
      text(id, "mark", { x: 40, y: 28, width: 240, font: "Cinzel", fontSize: 14, color: ON_CANOPY, content: "PAVILION" }),
      title(id, 40, 52, 540, 36, ON_CANOPY, "Playfair Display"),
      editable(id, "billing", "Hall opening", 40, 108, 400, 16, ON_CANOPY, "Playfair Display"),
      artwork(id, 60, 208, 600, 692),
      ...splitFields(id, 40, 968, 30, 15, PAVILION_MUTED, 210, 24),
      sponsor(id, 40, 1120, 160, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 104, color: CANOPY, zIndex: 2 }),
      shape(id, "lantern", { x: 1176, y: 20, width: 64, height: 64, color: BRASS, variant: "circle", zIndex: 4 }),
      shape(id, "column-left", { x: 748, y: 116, width: 28, height: 400, color: COLUMN, zIndex: 3 }),
      shape(id, "column-right", { x: 1236, y: 116, width: 28, height: 400, color: COLUMN, zIndex: 3 }),
      shape(id, "plinth", { x: 748, y: 520, width: 532, height: 16, color: BRASS, zIndex: 4 }),
      text(id, "mark", { x: 36, y: 14, width: 220, font: "Cinzel", fontSize: 13, color: ON_CANOPY, content: "PAVILION" }),
      title(id, 36, 34, 720, 28, ON_CANOPY, "Playfair Display"),
      editable(id, "billing", "Hall opening", 36, 72, 420, 14, ON_CANOPY, "Playfair Display"),
      ...splitFields(id, 36, 128, 28, 14, PAVILION_MUTED, 280),
      artwork(id, 788, 128, 436, 364),
      sponsor(id, 36, 400, 180, 48),
      ...qrPlate(id, 36, 548, 140, 12),
    ];
  }
  return [
    shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 72, color: CANOPY, zIndex: 2 }),
    shape(id, "lantern", { x: 724, y: 12, width: 48, height: 48, color: BRASS, variant: "circle", zIndex: 4 }),
    shape(id, "column-left", { x: 0, y: 72, width: 14, height: 132, color: COLUMN, zIndex: 3 }),
    shape(id, "column-right", { x: 530, y: 72, width: 14, height: 132, color: COLUMN, zIndex: 3 }),
    shape(id, "plinth", { x: 0, y: 208, width: 548, height: 10, color: BRASS, zIndex: 4 }),
    text(id, "mark", { x: 16, y: 6, width: 180, font: "Cinzel", fontSize: 12, color: ON_CANOPY, content: "PAVILION" }),
    title(id, 16, 22, 520, 18, ON_CANOPY, "Playfair Display"),
    editable(id, "billing", "Hall opening", 16, 46, 320, 12, ON_CANOPY, "Playfair Display"),
    artwork(id, 20, 80, 500, 112),
    ...splitFields(id, 16, 228, 18, 12, PAVILION_MUTED, 180, 16),
    sponsor(id, 420, 228, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function exhibitHall(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "spine", { x: 0, y: 0, width: 248, height: canvas.height, color: SPINE, zIndex: 2 }),
      shape(id, "bay-rail", { x: 248, y: 860, width: 472, height: 14, color: BAY, zIndex: 4 }),
      shape(id, "directory", { x: 272, y: 892, width: 220, height: 140, color: DIRECTORY, zIndex: 2 }),
      ...circles(id, "booth", 5, 280, 168, 32, 78, BOOTH),
      text(id, "mark", { x: 24, y: 32, width: 200, font: "Cinzel", fontSize: 14, color: ON_SPINE, content: "EXHIBIT HALL" }),
      title(id, 272, 36, 420, 34, HALL_INK, "Cinzel"),
      editable(id, "billing", "Booth directory", 272, 88, 360, 16, HALL_MUTED, "Cinzel"),
      ...column(id, BODY, 24, 200, 32, 15, ON_SPINE, 200),
      artwork(id, 272, 220, 416, 610),
      sponsor(id, 24, 960, 180, 52),
      ...qrPlate(id, 36, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "spine", { x: 0, y: 0, width: 360, height: canvas.height, color: SPINE, zIndex: 2 }),
      shape(id, "bay-rail", { x: 392, y: 158, width: 840, height: 12, color: BAY, zIndex: 4 }),
      shape(id, "directory", { x: 392, y: 668, width: 360, height: 36, color: DIRECTORY, zIndex: 2 }),
      ...circles(id, "booth", 5, 392, 118, 26, 56, BOOTH),
      text(id, "mark", { x: 28, y: 24, width: 300, font: "Cinzel", fontSize: 14, color: ON_SPINE, content: "EXHIBIT HALL" }),
      ...splitFields(id, 28, 70, 26, 14, ON_SPINE, 150, 12),
      title(id, 392, 28, 840, 32, HALL_INK, "Cinzel"),
      editable(id, "billing", "Booth directory", 392, 80, 480, 15, HALL_MUTED, "Cinzel"),
      artwork(id, 392, 186, 840, 470),
      sponsor(id, 28, 400, 200, 48),
      ...qrPlate(id, 40, 548, 140, 12),
    ];
  }
  return [
    shape(id, "spine", { x: 0, y: 0, width: 230, height: canvas.height, color: SPINE, zIndex: 2 }),
    shape(id, "bay-rail", { x: 248, y: 82, width: 390, height: 8, color: BAY, zIndex: 4 }),
    shape(id, "directory", { x: 248, y: 272, width: 200, height: 108, color: DIRECTORY, zIndex: 2 }),
    ...circles(id, "booth", 5, 248, 56, 18, 40, BOOTH),
    text(id, "mark", { x: 14, y: 8, width: 200, font: "Cinzel", fontSize: 12, color: ON_SPINE, content: "EXHIBIT HALL" }),
    ...column(id, BODY, 14, 30, 18, 12, ON_SPINE, 200),
    title(id, 248, 10, 400, 18, HALL_INK, "Cinzel"),
    editable(id, "billing", "Booth directory", 248, 34, 280, 12, HALL_MUTED, "Cinzel"),
    artwork(id, 248, 100, 390, 160),
    sponsor(id, 14, 188, 140, 40),
    ...qrPlate(id, 36, 268, 112, 8),
  ];
}

function tradeFloor(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "aisle", { x: 0, y: 552, width: canvas.width, height: 32, color: AISLE, zIndex: 4 }),
      shape(id, "plot-a", { x: 32, y: 604, width: 206, height: 128, color: PLOT, zIndex: 2 }),
      shape(id, "plot-b", { x: 254, y: 604, width: 206, height: 128, color: PLOT_MID, zIndex: 2 }),
      shape(id, "plot-c", { x: 476, y: 604, width: 212, height: 128, color: PLOT, zIndex: 2 }),
      shape(id, "kiosk", { x: 32, y: 756, width: 150, height: 88, color: KIOSK, zIndex: 2 }),
      text(id, "mark", { x: 32, y: 24, width: 260, font: "Oswald", fontSize: 14, color: FLOOR_INK, content: "TRADE FLOOR" }),
      title(id, 32, 48, 640, 34, FLOOR_INK, "Oswald"),
      editable(id, "billing", "Floor plan", 32, 98, 420, 16, FLOOR_MUTED, "Oswald"),
      artwork(id, 32, 136, 656, 400),
      ...splitFields(id, 200, 756, 26, 14, FLOOR_MUTED, 190, 16),
      sponsor(id, 32, 900, 170, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "plot-a", { x: 28, y: 108, width: 160, height: 120, color: PLOT, zIndex: 2 }),
      shape(id, "plot-b", { x: 204, y: 108, width: 160, height: 120, color: PLOT_MID, zIndex: 2 }),
      shape(id, "plot-c", { x: 380, y: 108, width: 160, height: 120, color: PLOT, zIndex: 2 }),
      shape(id, "aisle", { x: 28, y: 244, width: 512, height: 22, color: AISLE, zIndex: 4 }),
      shape(id, "kiosk", { x: 28, y: 280, width: 150, height: 72, color: KIOSK, zIndex: 2 }),
      text(id, "mark", { x: 28, y: 16, width: 220, font: "Oswald", fontSize: 13, color: FLOOR_INK, content: "TRADE FLOOR" }),
      title(id, 28, 36, 520, 28, FLOOR_INK, "Oswald"),
      editable(id, "billing", "Floor plan", 28, 74, 300, 14, FLOOR_MUTED, "Oswald"),
      ...splitFields(id, 28, 368, 26, 14, FLOOR_MUTED, 220, 16),
      artwork(id, 620, 24, 620, 496),
      sponsor(id, 28, 476, 170, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "plot-a", { x: 16, y: 12, width: 110, height: 64, color: PLOT, zIndex: 2 }),
    shape(id, "plot-b", { x: 138, y: 12, width: 110, height: 64, color: PLOT_MID, zIndex: 2 }),
    shape(id, "plot-c", { x: 260, y: 12, width: 110, height: 64, color: PLOT, zIndex: 2 }),
    shape(id, "aisle", { x: 16, y: 84, width: 370, height: 14, color: AISLE, zIndex: 4 }),
    shape(id, "kiosk", { x: 16, y: 106, width: 80, height: 48, color: KIOSK, zIndex: 2 }),
    text(id, "mark", { x: 400, y: 36, width: 160, font: "Oswald", fontSize: 12, color: FLOOR_INK, content: "TRADE FLOOR" }),
    title(id, 400, 12, 240, 18, FLOOR_INK, "Oswald"),
    editable(id, "billing", "Floor plan", 400, 52, 200, 12, FLOOR_MUTED, "Oswald"),
    artwork(id, 108, 108, 400, 120),
    ...splitFields(id, 16, 244, 18, 12, FLOOR_MUTED, 160, 12),
    sponsor(id, 380, 244, 140, 44),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function productLaunch(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "beam", { x: 0, y: 0, width: 300, height: canvas.height, color: BEAM, zIndex: 2 }),
      shape(id, "halo", { x: 360, y: 36, width: 200, height: 200, color: HALO, variant: "circle", zIndex: 2 }),
      shape(id, "spot", { x: 400, y: 76, width: 120, height: 120, color: SPOT, variant: "circle", zIndex: 4 }),
      shape(id, "reveal", { x: 332, y: 956, width: 360, height: 18, color: REVEAL, zIndex: 4 }),
      text(id, "mark", { x: 28, y: 36, width: 244, font: "Cinzel", fontSize: 14, color: ON_BEAM, content: "LAUNCH" }),
      title(id, 28, 60, 248, 32, ON_BEAM, "Fraunces"),
      editable(id, "billing", "First look", 28, 112, 244, 15, ON_BEAM, "Fraunces"),
      ...column(id, BODY, 28, 168, 30, 14, ON_BEAM, 244),
      artwork(id, 332, 260, 360, 680),
      sponsor(id, 28, 980, 200, 52),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "beam", { x: 0, y: 0, width: 500, height: canvas.height, color: BEAM, zIndex: 2 }),
      shape(id, "halo", { x: 760, y: 28, width: 180, height: 180, color: HALO, variant: "circle", zIndex: 2 }),
      shape(id, "spot", { x: 804, y: 68, width: 92, height: 92, color: SPOT, variant: "circle", zIndex: 4 }),
      shape(id, "reveal", { x: 540, y: 662, width: 700, height: 16, color: REVEAL, zIndex: 4 }),
      text(id, "mark", { x: 32, y: 24, width: 280, font: "Cinzel", fontSize: 13, color: ON_BEAM, content: "LAUNCH" }),
      title(id, 32, 46, 440, 30, ON_BEAM, "Fraunces"),
      editable(id, "billing", "First look", 32, 90, 300, 14, ON_BEAM, "Fraunces"),
      ...splitFields(id, 32, 128, 26, 14, ON_BEAM, 200, 16),
      artwork(id, 540, 230, 700, 420),
      sponsor(id, 32, 400, 180, 48),
      ...qrPlate(id, 36, 548, 140, 12),
    ];
  }
  return [
    shape(id, "beam", { x: 0, y: 0, width: 360, height: canvas.height, color: BEAM, zIndex: 2 }),
    shape(id, "halo", { x: 392, y: 12, width: 72, height: 72, color: HALO, variant: "circle", zIndex: 2 }),
    shape(id, "spot", { x: 408, y: 28, width: 40, height: 40, color: SPOT, variant: "circle", zIndex: 4 }),
    shape(id, "reveal", { x: 384, y: 256, width: 260, height: 12, color: REVEAL, zIndex: 4 }),
    text(id, "mark", { x: 16, y: 8, width: 200, font: "Cinzel", fontSize: 12, color: ON_BEAM, content: "LAUNCH" }),
    title(id, 16, 26, 320, 18, ON_BEAM, "Fraunces"),
    editable(id, "billing", "First look", 16, 50, 220, 12, ON_BEAM, "Fraunces"),
    ...column(id, BODY, 16, 72, 18, 12, ON_BEAM, 320),
    artwork(id, 384, 96, 260, 150),
    sponsor(id, 16, 228, 150, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function delegatePass(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "credential", { x: 0, y: 0, width: canvas.width, height: 160, color: CREDENTIAL, zIndex: 2 }),
      shape(id, "lanyard", { x: 548, y: 0, width: 132, height: 22, color: SLOT, zIndex: 3 }),
      shape(id, "clip", { x: 572, y: 10, width: 64, height: 64, color: CLIP, variant: "circle", zIndex: 4 }),
      shape(id, "photo-mat", { x: 36, y: 184, width: 648, height: 540, color: MAT, zIndex: 2 }),
      shape(id, "chip", { x: 36, y: 920, width: 72, height: 48, color: CLIP, zIndex: 3 }),
      text(id, "mark", { x: 36, y: 24, width: 240, font: "Cinzel", fontSize: 14, color: ON_CRED, content: "DELEGATE" }),
      title(id, 36, 48, 500, 36, ON_CRED, "Cormorant Garamond"),
      editable(id, "billing", "Exhibition credential", 36, 108, 480, 16, CRED_SOFT, "Cormorant Garamond"),
      artwork(id, 52, 200, 616, 508),
      ...splitFields(id, 36, 760, 28, 14, PAPER_MUTED, 220, 20),
      sponsor(id, 124, 916, 160, 52),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "credential", { x: 0, y: 0, width: canvas.width, height: 108, color: CREDENTIAL, zIndex: 2 }),
      shape(id, "lanyard", { x: 1088, y: 0, width: 150, height: 16, color: SLOT, zIndex: 3 }),
      shape(id, "clip", { x: 1124, y: 10, width: 48, height: 48, color: CLIP, variant: "circle", zIndex: 4 }),
      shape(id, "photo-mat", { x: 32, y: 128, width: 620, height: 400, color: MAT, zIndex: 2 }),
      shape(id, "chip", { x: 32, y: 548, width: 64, height: 40, color: CLIP, zIndex: 3 }),
      text(id, "mark", { x: 32, y: 14, width: 200, font: "Cinzel", fontSize: 13, color: ON_CRED, content: "DELEGATE" }),
      title(id, 32, 32, 700, 30, ON_CRED, "Cormorant Garamond"),
      editable(id, "billing", "Exhibition credential", 760, 40, 280, 14, CRED_SOFT, "Cormorant Garamond"),
      artwork(id, 48, 144, 588, 368),
      ...splitFields(id, 680, 128, 26, 14, PAPER_MUTED, 250, 16),
      sponsor(id, 112, 544, 170, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "credential", { x: 0, y: 0, width: canvas.width, height: 68, color: CREDENTIAL, zIndex: 2 }),
    shape(id, "lanyard", { x: 640, y: 0, width: 100, height: 12, color: SLOT, zIndex: 3 }),
    shape(id, "clip", { x: 662, y: 6, width: 40, height: 40, color: CLIP, variant: "circle", zIndex: 4 }),
    shape(id, "photo-mat", { x: 16, y: 80, width: 470, height: 140, color: MAT, zIndex: 2 }),
    shape(id, "chip", { x: 400, y: 232, width: 56, height: 36, color: CLIP, zIndex: 3 }),
    text(id, "mark", { x: 16, y: 6, width: 160, font: "Cinzel", fontSize: 12, color: ON_CRED, content: "DELEGATE" }),
    title(id, 16, 22, 420, 18, ON_CRED, "Cormorant Garamond"),
    editable(id, "billing", "Exhibition credential", 450, 28, 160, 12, CRED_SOFT, "Cormorant Garamond"),
    artwork(id, 28, 92, 446, 116),
    ...splitFields(id, 16, 232, 18, 12, PAPER_MUTED, 175, 12),
    sponsor(id, 468, 232, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "expo-grand-pavilion": grandPavilion,
  "expo-exhibit-hall": exhibitHall,
  "expo-trade-floor": tradeFloor,
  "expo-product-launch": productLaunch,
  "expo-delegate-pass": delegatePass,
};

function entry(
  partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">,
  mode: PremiumTemplate["accessibility"]["contrast"],
): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "expo",
    category: "Exhibition",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: mode, minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const on = (keys: readonly string[], surface: string) => keys.map((blockKey) => ({ blockKey, surface }));
const cast = ["mark", "title", "billing"] as const;

export const EXPO_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "expo-grand-pavilion",
    title: "Grand Pavilion",
    description: "A cream canopy and brass lantern sit on twin columns, with the hall photograph between them and a plinth under the scene.",
    style: "expo-pavilion",
    tokens: { background: PAVILION, accent: BRASS, ink: PAVILION_INK, muted: PAVILION_MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [...on(cast, CANOPY), ...on(BODY, PAVILION)],
  }, "light-on-dark"),
  entry({
    id: "expo-exhibit-hall",
    title: "Exhibit Hall",
    description: "A teal wayfinding spine, a row of booth markers, and a directory card organize the exhibition hall.",
    style: "expo-directory",
    tokens: { background: HALL, accent: SPINE, ink: HALL_INK, muted: HALL_MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: SPINE },
      { blockKey: "title", surface: HALL },
      { blockKey: "billing", surface: HALL },
      ...on(BODY, SPINE),
    ],
  }, "light-on-dark"),
  entry({
    id: "expo-trade-floor",
    title: "Trade Floor",
    description: "Three booth plots, a yellow aisle, and a service kiosk map the trade-show floor around the hall photograph.",
    style: "expo-floorplan",
    tokens: { background: FLOOR, accent: AISLE, ink: FLOOR_INK, muted: FLOOR_MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [...on([...cast, ...BODY], FLOOR)],
  }, "light-on-dark"),
  entry({
    id: "expo-product-launch",
    title: "Product Launch",
    description: "A light beam carries the credential beside a spotlight, with a reveal bar under the product photograph.",
    style: "expo-reveal",
    tokens: { background: VOID, accent: REVEAL, ink: ON_BEAM, muted: ON_BEAM, headingFont: "Fraunces", bodyFont: "Inter" },
    contrast: [...on([...cast, ...BODY], BEAM)],
  }, "light-on-dark"),
  entry({
    id: "expo-delegate-pass",
    title: "Delegate Pass",
    description: "A printed delegate credential with a lanyard slot, clasp, photo window, and chip on exhibition paper.",
    style: "expo-credential",
    tokens: { background: PAPER, accent: CREDENTIAL, ink: PAPER_INK, muted: PAPER_MUTED, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [...on(cast, CREDENTIAL), ...on(BODY, PAPER)],
  }, "dark-on-light"),
];

export function expoBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function expoContrastSurface(_id: string, _format: TicketFormatId, _blockKey: string): string | null {
  return null;
}

export const expoModule = {
  collectionId: "expo" as const,
  templates: EXPO_TEMPLATES,
  blocks: expoBlocks,
  contrastSurface: expoContrastSurface,
};
