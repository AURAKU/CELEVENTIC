import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

const NIGHT = "#070814";
const INK = "#f4f8ff";
const MUTED = "#d7e3ff";
const CYAN = "#7ef9ff";
const MAGENTA = "#ff4fd8";
const VIOLET = "#c4b5fd";
const STAGE = "#141414";
const LAMINATE = "#f4f4f5";
const ON_LIGHT = "#161616";
const BURGUNDY = "#1a0b12";
const WARM = "#f8e8dc";
const AMBER = "#f0c9a0";
const PLATE = "#140816";

type Canvas = { width: number; height: number };

function neon(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const bars = (items: Array<[number, number, number, number, string, boolean]>) =>
    items.map(([x, y, width, height, color, glow], index) =>
      shape(id, `neon-${index}`, { x, y, width, height, color, variant: "pill", opacity: 1, zIndex: 2, motion: glow ? "glow" : undefined }),
    );
  if (format === "portrait") {
    return [
      ...bars([[36, 36, 280, 10, MAGENTA, true], [36, 56, 180, 8, CYAN, false], [230, 56, 220, 8, VIOLET, false]]),
      text(id, "mark", { x: 36, y: 84, width: 240, font: "Oswald", fontSize: 14, color: CYAN, content: "LIVE" }),
      title(id, 36, 112, 640, 42, INK, "Oswald"),
      ...splitFields(id, 36, 180, 32, 15, MUTED, 280),
      artwork(id, 36, 340, 648, 680),
      sponsor(id, 36, 1040),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      ...bars([[28, 28, 220, 10, MAGENTA, true], [28, 48, 140, 8, CYAN, false], [180, 48, 160, 8, VIOLET, false]]),
      text(id, "mark", { x: 28, y: 72, width: 200, font: "Oswald", fontSize: 14, color: CYAN, content: "LIVE" }),
      title(id, 28, 100, 600, 36, INK, "Oswald"),
      ...splitFields(id, 28, 164, 28, 14, MUTED, 270),
      artwork(id, 680, 28, 540, 470),
      sponsor(id, 28, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    ...bars([[16, 14, 140, 8, MAGENTA, true], [164, 14, 90, 8, CYAN, false], [262, 14, 110, 8, VIOLET, false]]),
    text(id, "mark", { x: 16, y: 30, width: 120, font: "Oswald", fontSize: 12, color: CYAN, content: "LIVE" }),
    title(id, 16, 48, 460, 20, INK, "Oswald"),
    ...splitFields(id, 16, 80, 18, 12, MUTED, 200),
    artwork(id, 16, 164, 500, 200),
    sponsor(id, 530, 164, 100, 40),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function backstage(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "laminate", { x: 500, y: 0, width: 220, height: canvas.height, color: LAMINATE }),
      text(id, "mark", { x: 516, y: 36, width: 188, font: "Oswald", fontSize: 18, color: ON_LIGHT, content: "BACKSTAGE" }),
      ...column(id, BODY, 516, 78, 28, 13, ON_LIGHT, 184),
      title(id, 28, 40, 440, 40, INK, "Oswald"),
      text(id, "note", { x: 28, y: 100, width: 420, font: "Inter", fontSize: 16, color: MUTED, content: "Credential for the working stage" }),
      artwork(id, 28, 160, 440, 820),
      sponsor(id, 28, 1000),
      ...qrPlate(id, 528, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "laminate", { x: 0, y: 0, width: canvas.width, height: 210, color: LAMINATE }),
      text(id, "mark", { x: 28, y: 20, width: 280, font: "Oswald", fontSize: 18, color: ON_LIGHT, content: "BACKSTAGE" }),
      ...splitFields(id, 28, 56, 26, 14, ON_LIGHT, 280),
      title(id, 28, 236, 620, 36, INK, "Oswald"),
      artwork(id, 680, 236, 540, 250),
      sponsor(id, 28, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "laminate", { x: 0, y: 0, width: 360, height: canvas.height, color: LAMINATE }),
    text(id, "mark", { x: 16, y: 12, width: 320, font: "Oswald", fontSize: 14, color: ON_LIGHT, content: "BACKSTAGE" }),
    ...splitFields(id, 16, 42, 22, 12, ON_LIGHT, 160, 8),
    title(id, 380, 16, 390, 20, INK, "Oswald"),
    artwork(id, 380, 52, 250, 188),
    sponsor(id, 380, 260, 120, 40),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function sonic(id: string, format: TicketFormatId): TemplateBlock[] {
  const wave = (originX: number, base: number, widths: number[], heights: number[], step: number) =>
    heights.map((height, index) =>
      shape(id, `wave-${index}`, {
        x: originX + index * step,
        y: base - height,
        width: widths[index] ?? 18,
        height,
        color: index % 2 === 0 ? CYAN : VIOLET,
        radius: 8,
        opacity: 0.95,
        zIndex: 2,
        motion: index === 3 ? "glow" : undefined,
      }),
    );
  if (format === "portrait") {
    return [
      text(id, "mark", { x: 36, y: 36, width: 240, font: "Oswald", fontSize: 14, color: CYAN, content: "SONIC" }),
      title(id, 36, 64, 640, 40, INK, "Oswald"),
      ...splitFields(id, 36, 128, 30, 15, MUTED, 280),
      artwork(id, 36, 280, 648, 560),
      ...wave(36, 1180, [28, 28, 28, 36, 28, 28, 28], [70, 130, 210, 280, 210, 130, 70], 46),
      sponsor(id, 400, 860, 120, 44),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      text(id, "mark", { x: 28, y: 24, width: 200, font: "Oswald", fontSize: 14, color: CYAN, content: "SONIC" }),
      title(id, 28, 52, 600, 34, INK, "Oswald"),
      ...splitFields(id, 28, 112, 26, 14, MUTED, 260),
      artwork(id, 680, 24, 520, 360),
      ...wave(28, 680, [24, 24, 24, 30, 24, 24, 24, 24], [40, 80, 130, 170, 130, 80, 50, 30], 40),
      sponsor(id, 680, 400, 140, 44),
      ...qrPlate(id, 1096, 400, 136, 12),
    ];
  }
  return [
    text(id, "mark", { x: 16, y: 12, width: 140, font: "Oswald", fontSize: 12, color: CYAN, content: "SONIC" }),
    title(id, 16, 30, 420, 20, INK, "Oswald"),
    ...splitFields(id, 16, 60, 18, 12, MUTED, 190),
    artwork(id, 16, 150, 480, 210),
    ...wave(510, 210, [12, 12, 14, 12, 12], [24, 48, 72, 48, 24], 18),
    sponsor(id, 510, 230, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function headliner(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      artwork(id, 28, 28, 664, 700),
      shape(id, "billboard", { x: 0, y: 748, width: canvas.width, height: canvas.height - 748, color: PLATE, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 776, width: 280, font: "Oswald", fontSize: 14, color: MAGENTA, content: "HEADLINER" }),
      title(id, 36, 806, 640, 40, INK, "Oswald"),
      ...splitFields(id, 36, 870, 30, 15, MUTED, 250),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      artwork(id, 0, 0, 720, canvas.height),
      shape(id, "billboard", { x: 740, y: 0, width: canvas.width - 740, height: canvas.height, color: PLATE, zIndex: 2 }),
      text(id, "mark", { x: 768, y: 28, width: 280, font: "Oswald", fontSize: 14, color: MAGENTA, content: "HEADLINER" }),
      title(id, 768, 60, 460, 34, INK, "Oswald"),
      ...splitFields(id, 768, 130, 26, 14, MUTED, 220, 12),
      sponsor(id, 768, 620, 140, 44),
      ...qrPlate(id, 1096, 500, 140, 12),
    ];
  }
  return [
    artwork(id, 16, 12, 500, 150),
    shape(id, "billboard", { x: 0, y: 172, width: canvas.width, height: 228, color: PLATE, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 184, width: 180, font: "Oswald", fontSize: 12, color: MAGENTA, content: "HEADLINER" }),
    title(id, 16, 204, 460, 20, INK, "Oswald"),
    ...splitFields(id, 16, 236, 18, 12, MUTED, 200),
    sponsor(id, 530, 16, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function encore(id: string, format: TicketFormatId): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "spotlight", { x: 230, y: 28, width: 260, height: 180, color: AMBER, variant: "circle", opacity: 0.9, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 230, width: 280, font: "Cinzel", fontSize: 14, color: AMBER, content: "ENCORE" }),
      title(id, 36, 260, 640, 42, WARM, "Playfair Display"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 36, y: 322, width: 88, height: 2, color: AMBER, zIndex: 5 },
      ...splitFields(id, 36, 348, 32, 15, WARM, 280),
      artwork(id, 36, 500, 648, 500),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "spotlight", { x: 36, y: 24, width: 180, height: 120, color: AMBER, variant: "circle", opacity: 0.9, zIndex: 2 }),
      text(id, "mark", { x: 240, y: 36, width: 240, font: "Cinzel", fontSize: 14, color: AMBER, content: "ENCORE" }),
      title(id, 36, 160, 600, 36, WARM, "Playfair Display"),
      ...splitFields(id, 36, 230, 28, 14, WARM, 270),
      artwork(id, 680, 28, 540, 470),
      sponsor(id, 36, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "spotlight", { x: 700, y: 12, width: 72, height: 48, color: AMBER, variant: "circle", opacity: 0.9, zIndex: 2 }),
    text(id, "mark", { x: 100, y: 16, width: 160, font: "Cinzel", fontSize: 12, color: AMBER, content: "ENCORE" }),
    title(id, 16, 48, 460, 20, WARM, "Playfair Display"),
    ...splitFields(id, 16, 80, 18, 12, WARM, 200),
    artwork(id, 16, 164, 500, 200),
    sponsor(id, 530, 164, 100, 40),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "live-neon-pulse": neon,
  "live-backstage-access": backstage,
  "live-sonic-wave": (id, format) => sonic(id, format),
  "live-headliner": headliner,
  "live-encore": (id, format) => encore(id, format),
};

function entry(partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "live",
    category: "Concert",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const nightText = ["mark", "title", "holder", "venue", "date", "gate", "section", "row", "seat", "class"].map((blockKey) => ({ blockKey, surface: NIGHT }));

export const LIVE_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "live-neon-pulse",
    title: "Neon Pulse",
    description: "Electric bars, expressive type, and a full concert photograph.",
    style: "live-neon",
    tokens: { background: NIGHT, accent: MAGENTA, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: nightText,
  }),
  entry({
    id: "live-backstage-access",
    title: "Backstage Access",
    description: "A laminate credential column beside the stage photograph.",
    style: "live-credential",
    tokens: { background: STAGE, accent: LAMINATE, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: LAMINATE },
      { blockKey: "title", surface: STAGE },
      { blockKey: "note", surface: STAGE },
      ...["holder", "venue", "date", "gate", "section", "row", "seat", "class"].map((blockKey) => ({ blockKey, surface: LAMINATE })),
    ],
  }),
  entry({
    id: "live-sonic-wave",
    title: "Sonic Wave",
    description: "A rising soundwave under the performance image.",
    style: "live-wave",
    tokens: { background: NIGHT, accent: CYAN, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: nightText,
  }),
  entry({
    id: "live-headliner",
    title: "Headliner",
    description: "Artist photography above a dark editorial nameplate.",
    style: "live-editorial",
    tokens: { background: NIGHT, accent: MAGENTA, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: nightText.map((item) => ({ ...item, surface: PLATE })),
  }),
  entry({
    id: "live-encore",
    title: "Encore",
    description: "A warm spotlight and burgundy stage for the final performance.",
    style: "live-spotlight",
    tokens: { background: BURGUNDY, accent: AMBER, ink: WARM, muted: WARM, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: nightText.map((item) => ({ ...item, surface: BURGUNDY })),
  }),
];

export function liveBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function liveContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "live-backstage-access" && format === "landscape" && blockKey === "title") return STAGE;
  if (id === "live-headliner" && format !== "portrait" && ["mark", "title", "holder", "venue", "date", "gate", "section", "row", "seat", "class"].includes(blockKey)) return PLATE;
  return null;
}

export const liveModule: CollectionModule = {
  collectionId: "live",
  templates: LIVE_TEMPLATES,
  blocks: liveBlocks,
  contrastSurface: liveContrastSurface,
};
