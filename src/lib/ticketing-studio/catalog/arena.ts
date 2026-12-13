import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

const NIGHT = "#07111c";
const INK = "#f5f8ff";
const MUTED = "#d5e2f2";
const GOLD = "#f6c453";
const ON_GOLD = "#1a140b";
const FIELD = "#102033";
const LINE = "#8fb4d9";

type Canvas = { width: number; height: number };

function teams(id: string, x: number, y: number, width: number, size: number, color: string, gap = 16) {
  return [
    editable(id, "home", "Home team  Accra Lions", x, y, width, size, color),
    editable(id, "away", "Away team  Cape Coast United", x + width + gap, y, width, size, color),
  ];
}

function matchday(id: string, format: TicketFormatId): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "scoreline", { x: 28, y: 28, width: 664, height: 250, color: FIELD, radius: 16, zIndex: 2 }),
      editable(id, "competition", "Competition  Independence Cup", 48, 44, 620, 16, GOLD, "Oswald"),
      ...teams(id, 48, 86, 280, 20, INK, 48),
      text(id, "versus", { x: 336, y: 86, width: 32, font: "Oswald", fontSize: 16, color: GOLD, content: "VS" }),
      title(id, 48, 160, 620, 28, INK, "Oswald"),
      ...splitFields(id, 36, 310, 32, 15, MUTED, 280),
      artwork(id, 36, 470, 648, 530),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      editable(id, "competition", "Competition  Independence Cup", 28, 24, 400, 16, GOLD),
      editable(id, "home", "Home team  Accra Lions", 28, 56, 300, 20, INK),
      text(id, "versus", { x: 336, y: 56, width: 40, font: "Oswald", fontSize: 18, color: GOLD, content: "VS" }),
      editable(id, "away", "Away team  Cape Coast United", 384, 56, 300, 20, INK),
      title(id, 28, 112, 600, 28, INK, "Oswald"),
      ...splitFields(id, 28, 164, 28, 14, MUTED, 270),
      artwork(id, 700, 24, 520, 470),
      sponsor(id, 28, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    editable(id, "competition", "Competition  Independence Cup", 16, 12, 280, 12, GOLD),
    editable(id, "home", "Home team  Accra Lions", 16, 30, 360, 14, INK),
    editable(id, "away", "Away team  Cape Coast United", 390, 30, 370, 14, INK),
    title(id, 16, 56, 460, 18, INK, "Oswald"),
    ...splitFields(id, 16, 82, 18, 12, MUTED, 190),
    artwork(id, 16, 164, 500, 200),
    sponsor(id, 530, 164, 100, 40),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function stadium(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      artwork(id, 28, 28, 664, 520),
      shape(id, "bowl", { x: 0, y: 568, width: canvas.width, height: canvas.height - 568, color: FIELD, zIndex: 2 }),
      editable(id, "competition", "Competition  Independence Cup", 36, 592, 400, 16, GOLD),
      ...teams(id, 36, 628, 280, 26, INK),
      title(id, 36, 680, 640, 30, INK, "Oswald"),
      ...splitFields(id, 36, 732, 30, 15, MUTED, 250),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      artwork(id, 0, 0, 680, canvas.height),
      shape(id, "bowl", { x: 700, y: 0, width: canvas.width - 700, height: canvas.height, color: FIELD, zIndex: 2 }),
      editable(id, "competition", "Competition  Independence Cup", 728, 28, 480, 16, GOLD),
      editable(id, "home", "Home team  Accra Lions", 728, 64, 480, 22, INK),
      editable(id, "away", "Away team  Cape Coast United", 728, 100, 480, 22, INK),
      title(id, 728, 156, 480, 28, INK, "Oswald"),
      ...column(id, BODY, 728, 208, 26, 14, MUTED, 400),
      sponsor(id, 728, 620, 160, 44),
      ...qrPlate(id, 1096, 500, 140, 12),
    ];
  }
  return [
    artwork(id, 16, 12, 500, 140),
    shape(id, "bowl", { x: 0, y: 160, width: canvas.width, height: 240, color: FIELD, zIndex: 2 }),
    editable(id, "competition", "Competition  Independence Cup", 16, 168, 500, 12, GOLD),
    ...teams(id, 16, 186, 360, 13, INK),
    title(id, 16, 214, 460, 16, INK, "Oswald"),
    ...splitFields(id, 16, 240, 18, 12, MUTED, 200),
    sponsor(id, 530, 16, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function champions(id: string, format: TicketFormatId): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "cup", { x: 300, y: 28, width: 120, height: 120, color: GOLD, variant: "circle", zIndex: 2 }),
      shape(id, "pedestal", { x: 270, y: 140, width: 180, height: 22, color: GOLD, radius: 4, zIndex: 2 }),
      editable(id, "competition", "Competition  Independence Cup", 36, 184, 648, 18, GOLD),
      title(id, 36, 216, 648, 40, INK, "Oswald"),
      ...teams(id, 36, 272, 300, 18, INK),
      ...splitFields(id, 36, 340, 32, 15, MUTED, 280),
      artwork(id, 36, 500, 648, 500),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "cup", { x: 36, y: 28, width: 88, height: 88, color: GOLD, variant: "circle", zIndex: 2 }),
      shape(id, "pedestal", { x: 24, y: 112, width: 112, height: 16, color: GOLD, radius: 4, zIndex: 2 }),
      editable(id, "competition", "Competition  Independence Cup", 168, 28, 480, 16, GOLD),
      title(id, 168, 60, 480, 32, INK, "Oswald"),
      ...teams(id, 168, 112, 250, 16, INK),
      ...splitFields(id, 28, 180, 28, 14, MUTED, 280),
      artwork(id, 700, 24, 520, 470),
      sponsor(id, 28, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "cup", { x: 16, y: 12, width: 40, height: 40, color: GOLD, variant: "circle", zIndex: 2 }),
    editable(id, "competition", "Competition  Independence Cup", 68, 14, 240, 12, GOLD),
    title(id, 68, 32, 400, 18, INK, "Oswald"),
    ...teams(id, 16, 58, 250, 13, INK),
    ...splitFields(id, 16, 86, 18, 12, MUTED, 200),
    artwork(id, 16, 170, 500, 190),
    sponsor(id, 530, 170, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function courtside(id: string, format: TicketFormatId): TemplateBlock[] {
  if (format === "portrait") {
    return [
      { id: `${id}-court`, type: "frame", key: "court", x: 28, y: 24, width: 664, height: 210, color: LINE, variant: "stroke", borderWidth: 2, radius: 10, zIndex: 4 },
      shape(id, "lane", { x: 28, y: 24, width: 86, height: 210, color: LINE, opacity: 0.28, zIndex: 2 }),
      { id: `${id}-line`, type: "divider", key: "midline", x: 28, y: 128, width: 664, height: 2, color: LINE, zIndex: 4 },
      editable(id, "home", "Home team  Accra Lions", 132, 48, 250, 20, INK),
      editable(id, "away", "Away team  Cape Coast United", 132, 156, 280, 20, INK),
      editable(id, "competition", "Competition  Independence Cup", 400, 48, 270, 16, GOLD),
      title(id, 36, 252, 640, 32, INK, "Oswald"),
      ...splitFields(id, 36, 304, 30, 15, MUTED, 280),
      artwork(id, 36, 456, 648, 520),
      sponsor(id, 36, 996, 140, 48),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      { id: `${id}-court`, type: "frame", key: "court", x: 24, y: 24, width: 760, height: 500, color: LINE, variant: "stroke", borderWidth: 2, radius: 4, zIndex: 4 },
      shape(id, "lane", { x: 24, y: 180, width: 120, height: 180, color: LINE, opacity: 0.35, zIndex: 2 }),
      { id: `${id}-line`, type: "divider", key: "midline", x: 24, y: 270, width: 760, height: 2, color: LINE, zIndex: 4 },
      editable(id, "home", "Home team  Accra Lions", 48, 40, 300, 20, INK),
      editable(id, "away", "Away team  Cape Coast United", 400, 40, 320, 20, INK),
      editable(id, "competition", "Competition  Independence Cup", 48, 80, 300, 14, GOLD),
      title(id, 820, 28, 420, 28, INK, "Oswald"),
      ...column(id, BODY, 820, 76, 26, 14, MUTED, 400),
      artwork(id, 24, 544, 480, 148),
      sponsor(id, 520, 620, 140, 44),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    { id: `${id}-court`, type: "frame", key: "court", x: 12, y: 12, width: 500, height: 220, color: LINE, variant: "stroke", borderWidth: 2, radius: 4, zIndex: 4 },
    { id: `${id}-line`, type: "divider", key: "midline", x: 12, y: 120, width: 500, height: 2, color: LINE, zIndex: 4 },
    editable(id, "home", "Home team  Accra Lions", 24, 22, 230, 14, INK),
    editable(id, "away", "Away team  Cape Coast United", 264, 22, 230, 14, INK),
    editable(id, "competition", "Competition  Independence Cup", 24, 52, 220, 12, GOLD),
    title(id, 24, 248, 360, 18, INK, "Oswald"),
    ...splitFields(id, 24, 276, 18, 12, MUTED, 200),
    artwork(id, 520, 140, 120, 90),
    sponsor(id, 520, 24, 90, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function whistle(id: string, format: TicketFormatId): TemplateBlock[] {
  const slabs = (items: Array<[number, number, number, number]>) =>
    items.map(([x, y, width, height], index) => shape(id, `slash-${index}`, { x, y, width, height, color: index % 2 ? "#16324d" : "#10283f", radius: 10, zIndex: 2 }));
  if (format === "portrait") {
    return [
      ...slabs([[0, 36, 420, 70], [80, 130, 420, 70], [160, 224, 420, 70]]),
      title(id, 36, 330, 640, 40, INK, "Oswald"),
      editable(id, "competition", "Competition  Independence Cup", 36, 390, 400, 16, GOLD),
      ...teams(id, 36, 424, 280, 24, INK),
      ...splitFields(id, 36, 480, 32, 15, MUTED, 280),
      artwork(id, 36, 640, 648, 360),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      ...slabs([[0, 24, 520, 56], [80, 96, 520, 56]]),
      title(id, 36, 176, 620, 34, INK, "Oswald"),
      editable(id, "competition", "Competition  Independence Cup", 36, 228, 360, 16, GOLD),
      ...teams(id, 36, 260, 250, 22, INK),
      ...splitFields(id, 36, 310, 28, 14, MUTED, 270),
      artwork(id, 700, 24, 520, 470),
      sponsor(id, 36, 620),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    ...slabs([[0, 12, 280, 28], [40, 48, 280, 28]]),
    title(id, 16, 88, 460, 20, INK, "Oswald"),
    editable(id, "competition", "Competition  Independence Cup", 16, 116, 240, 12, GOLD),
    ...teams(id, 16, 136, 180, 14, INK),
    ...splitFields(id, 16, 164, 18, 12, MUTED, 190),
    artwork(id, 16, 250, 480, 120),
    sponsor(id, 510, 250, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "arena-matchday": (id, format) => matchday(id, format),
  "arena-stadium-prime": stadium,
  "arena-champions": (id, format) => champions(id, format),
  "arena-courtside": (id, format) => courtside(id, format),
  "arena-final-whistle": (id, format) => whistle(id, format),
};

function entry(partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "arena",
    category: "Sports",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const onNight = ["competition", "home", "away", "versus", "title", "holder", "venue", "date", "gate", "section", "row", "seat", "class"].map((blockKey) => ({ blockKey, surface: NIGHT }));
const onField = onNight.map((item) => ({ ...item, surface: FIELD }));

export const ARENA_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "arena-matchday",
    title: "Matchday",
    description: "Home and away names around a competition line. The sport stays editable.",
    style: "arena-fixture",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: onNight,
  }),
  entry({
    id: "arena-stadium-prime",
    title: "Stadium Prime",
    description: "A large venue photograph over a structured admission panel.",
    style: "arena-bowl",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: onField,
  }),
  entry({
    id: "arena-champions",
    title: "Champions",
    description: "A trophy mark, competition name, and two editable sides.",
    style: "arena-trophy",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: onNight.filter((item) => item.blockKey !== "versus"),
  }),
  entry({
    id: "arena-courtside",
    title: "Courtside",
    description: "Court lines and a side column for any two opponents.",
    style: "arena-court",
    tokens: { background: NIGHT, accent: LINE, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: onNight.filter((item) => item.blockKey !== "versus"),
  }),
  entry({
    id: "arena-final-whistle",
    title: "Final Whistle",
    description: "Stepped diagonal bars with home and away branding.",
    style: "arena-diagonal",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: onNight.filter((item) => item.blockKey !== "versus"),
  }),
];

export function arenaBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function arenaContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "arena-matchday" && format === "portrait" && ["competition", "home", "away", "versus", "title"].includes(blockKey)) return FIELD;
  if (id === "arena-stadium-prime") return FIELD;
  if (id === "arena-courtside" && format === "landscape" && BODY.includes(blockKey as typeof BODY[number])) return NIGHT;
  return null;
}

export const arenaModule: CollectionModule = {
  collectionId: "arena",
  templates: ARENA_TEMPLATES,
  blocks: arenaBlocks,
  contrastSurface: arenaContrastSurface,
};
