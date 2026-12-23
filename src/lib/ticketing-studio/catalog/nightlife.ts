import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Nightlife. Clubs, parties, and premium nightlife.
 * Category Nightlife, version 1. Publication stays on the template records.
 */

const NIGHT = "#140910";
const CANOPY = "#5c1c28";
const CANOPY_INK = "#f8efe8";
const NIGHT_FIELD = "#e6d4c4";
const ROPE = "#e4c17a";

const BLACK = "#0b0b0d";
const MARQUEE = "#f6f1e7";
const MARQUEE_INK = "#1b140f";
const BLACK_FIELD = "#d9d4c8";
const NEON = "#ff3ec8";
const DOOR = "#16141e";

const LEATHER = "#100e0b";
const LEATHER_INK = "#f7f3ea";
const LEATHER_FIELD = "#e4d8c4";
const BOOTH = "#1a140b";
const WOOD = "#3d2618";
const BOTTLE = "#e8c97a";

const CANDLE = "#1a100c";
const BACKBAR = "#100e0b";
const BACKBAR_INK = "#f7f3ea";
const CANDLE_FIELD = "#e7d3b8";
const AMBER = "#e8c97a";
const ON_AMBER = "#1a140b";
const BAR = "#5c3a22";
const COASTER = "#e4c17a";

const DAWN = "#0b0b0d";
const DAWN_INK = "#f6f3ec";
const DAWN_FIELD = "#d9d4c8";
const STAMP = "#f6f1e7";
const ON_STAMP = "#1b140f";
const MOON = "#e8c97a";
const LEAK = "#e4c17a";
const SHUTTER = "#141820";
const HORIZON = "#e4c17a";

type Canvas = { width: number; height: number };

function layoutVelvet(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "curtain", { x: 0, y: 0, width: 28, height: canvas.height, color: CANOPY, zIndex: 2 }),
      shape(id, "canopy", { x: 28, y: 0, width: canvas.width - 28, height: 128, color: CANOPY, zIndex: 2 }),
      text(id, "mark", { x: 52, y: 22, width: 240, font: "Cinzel", fontSize: 13, color: CANOPY_INK, content: "VELVET" }),
      title(id, 52, 52, 600, 34, CANOPY_INK, "Playfair Display"),
      shape(id, "stanchion-a", { x: 64, y: 148, width: 28, height: 28, color: ROPE, variant: "circle", zIndex: 4 }),
      shape(id, "stanchion-b", { x: 620, y: 148, width: 28, height: 28, color: ROPE, variant: "circle", zIndex: 4 }),
      shape(id, "rope", { x: 92, y: 158, width: 528, height: 8, color: ROPE, zIndex: 4 }),
      ...splitFields(id, 48, 200, 34, 15, NIGHT_FIELD, 280, 40),
      artwork(id, 48, 360, 624, 560),
      sponsor(id, 48, 960, 160, 56),
      ...qrPlate(id, 520, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "curtain", { x: 0, y: 0, width: 32, height: canvas.height, color: CANOPY, zIndex: 2 }),
      shape(id, "canopy", { x: 32, y: 0, width: canvas.width - 32, height: 108, color: CANOPY, zIndex: 2 }),
      text(id, "mark", { x: 56, y: 16, width: 220, font: "Cinzel", fontSize: 13, color: CANOPY_INK, content: "VELVET" }),
      title(id, 56, 44, 640, 30, CANOPY_INK, "Playfair Display"),
      shape(id, "stanchion-a", { x: 56, y: 124, width: 24, height: 24, color: ROPE, variant: "circle", zIndex: 4 }),
      shape(id, "stanchion-b", { x: 600, y: 124, width: 24, height: 24, color: ROPE, variant: "circle", zIndex: 4 }),
      shape(id, "rope", { x: 80, y: 132, width: 520, height: 8, color: ROPE, zIndex: 4 }),
      ...splitFields(id, 56, 168, 28, 14, NIGHT_FIELD, 250, 28),
      artwork(id, 680, 128, 552, 400),
      sponsor(id, 680, 548, 160, 56),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "curtain", { x: 0, y: 0, width: 16, height: canvas.height, color: CANOPY, zIndex: 2 }),
    shape(id, "canopy", { x: 16, y: 0, width: canvas.width - 16, height: 64, color: CANOPY, zIndex: 2 }),
    text(id, "mark", { x: 28, y: 6, width: 140, font: "Cinzel", fontSize: 12, color: CANOPY_INK, content: "VELVET" }),
    title(id, 180, 28, 400, 18, CANOPY_INK, "Playfair Display"),
    shape(id, "stanchion-a", { x: 28, y: 72, width: 16, height: 16, color: ROPE, variant: "circle", zIndex: 4 }),
    shape(id, "stanchion-b", { x: 428, y: 72, width: 16, height: 16, color: ROPE, variant: "circle", zIndex: 4 }),
    shape(id, "rope", { x: 44, y: 76, width: 384, height: 6, color: ROPE, zIndex: 4 }),
    ...splitFields(id, 24, 100, 18, 12, NIGHT_FIELD, 190, 16),
    artwork(id, 24, 184, 460, 180),
    sponsor(id, 500, 184, 120, 44),
    ...qrPlate(id, 652, 256, 112, 12),
  ];
}

function layoutNeon(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 108, color: MARQUEE, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 16, width: 220, font: "Cinzel", fontSize: 13, color: MARQUEE_INK, content: "NEON" }),
      title(id, 40, 42, 640, 32, MARQUEE_INK, "Oswald"),
      shape(id, "neon-left", { x: 360, y: 132, width: 12, height: 820, color: NEON, zIndex: 4 }),
      shape(id, "neon-right", { x: 692, y: 132, width: 12, height: 820, color: NEON, zIndex: 4 }),
      shape(id, "lintel", { x: 372, y: 132, width: 320, height: 12, color: NEON, zIndex: 4 }),
      shape(id, "door", { x: 372, y: 144, width: 320, height: 808, color: DOOR, zIndex: 1 }),
      artwork(id, 388, 164, 288, 760),
      ...column(id, BODY, 36, 140, 28, 14, BLACK_FIELD, 300),
      sponsor(id, 36, 380, 160, 52),
      ...qrPlate(id, 36, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 96, color: MARQUEE, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 12, width: 200, font: "Cinzel", fontSize: 13, color: MARQUEE_INK, content: "NEON" }),
      title(id, 36, 36, 700, 28, MARQUEE_INK, "Oswald"),
      shape(id, "neon-left", { x: 36, y: 116, width: 12, height: 400, color: NEON, zIndex: 4 }),
      shape(id, "neon-right", { x: 640, y: 116, width: 12, height: 400, color: NEON, zIndex: 4 }),
      shape(id, "lintel", { x: 48, y: 116, width: 592, height: 10, color: NEON, zIndex: 4 }),
      shape(id, "door", { x: 48, y: 126, width: 592, height: 390, color: DOOR, zIndex: 1 }),
      artwork(id, 64, 142, 560, 358),
      ...column(id, BODY, 700, 120, 26, 14, BLACK_FIELD, 360),
      sponsor(id, 700, 360, 180, 52),
      ...qrPlate(id, 1104, 536, 140, 12),
    ];
  }
  return [
    shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 58, color: MARQUEE, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 18, width: 150, font: "Cinzel", fontSize: 12, color: MARQUEE_INK, content: "NEON" }),
    title(id, 180, 16, 480, 18, MARQUEE_INK, "Oswald"),
    shape(id, "neon-left", { x: 16, y: 70, width: 8, height: 160, color: NEON, zIndex: 4 }),
    shape(id, "neon-right", { x: 400, y: 70, width: 8, height: 160, color: NEON, zIndex: 4 }),
    shape(id, "lintel", { x: 24, y: 70, width: 376, height: 8, color: NEON, zIndex: 4 }),
    shape(id, "door", { x: 24, y: 78, width: 376, height: 152, color: DOOR, zIndex: 1 }),
    artwork(id, 36, 90, 352, 128),
    ...column(id, BODY, 424, 68, 18, 12, BLACK_FIELD, 200),
    sponsor(id, 424, 220, 140, 36),
    ...qrPlate(id, 648, 260, 112, 12),
  ];
}

function layoutBooth(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "banquette", { x: 0, y: 0, width: canvas.width, height: 340, color: LEATHER, zIndex: 2 }),
      shape(id, "wing-left", { x: 0, y: 340, width: 64, height: 760, color: LEATHER, zIndex: 2 }),
      shape(id, "wing-right", { x: 656, y: 340, width: 64, height: 760, color: LEATHER, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 24, width: 220, font: "Cinzel", fontSize: 13, color: LEATHER_INK, content: "VIP BOOTH" }),
      title(id, 40, 52, 620, 34, LEATHER_INK, "Cinzel"),
      ...splitFields(id, 40, 120, 32, 15, LEATHER_FIELD, 280, 36),
      shape(id, "table", { x: 96, y: 380, width: 528, height: 560, color: WOOD, zIndex: 1 }),
      artwork(id, 116, 400, 488, 520),
      shape(id, "bottle", { x: 300, y: 960, width: 28, height: 80, color: BOTTLE, zIndex: 4 }),
      sponsor(id, 96, 980, 150, 52),
      ...qrPlate(id, 500, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "banquette", { x: 0, y: 0, width: 500, height: canvas.height, color: LEATHER, zIndex: 2 }),
      shape(id, "wing-left", { x: 500, y: 0, width: canvas.width - 500, height: 28, color: LEATHER, zIndex: 2 }),
      shape(id, "wing-right", { x: 500, y: 692, width: canvas.width - 500, height: 28, color: LEATHER, zIndex: 2 }),
      text(id, "mark", { x: 32, y: 20, width: 200, font: "Cinzel", fontSize: 13, color: LEATHER_INK, content: "VIP BOOTH" }),
      title(id, 32, 46, 440, 28, LEATHER_INK, "Cinzel"),
      ...splitFields(id, 32, 124, 28, 14, LEATHER_FIELD, 200, 24),
      shape(id, "table", { x: 544, y: 48, width: 688, height: 480, color: WOOD, zIndex: 1 }),
      artwork(id, 564, 68, 648, 440),
      shape(id, "bottle", { x: 544, y: 548, width: 24, height: 90, color: BOTTLE, zIndex: 4 }),
      sponsor(id, 600, 612, 160, 52),
      ...qrPlate(id, 1080, 544, 140, 12),
    ];
  }
  return [
    shape(id, "banquette", { x: 0, y: 0, width: canvas.width, height: 156, color: LEATHER, zIndex: 2 }),
    shape(id, "wing-left", { x: 0, y: 156, width: 18, height: 244, color: LEATHER, zIndex: 2 }),
    shape(id, "wing-right", { x: 782, y: 156, width: 18, height: 244, color: LEATHER, zIndex: 2 }),
    text(id, "mark", { x: 20, y: 10, width: 160, font: "Cinzel", fontSize: 12, color: LEATHER_INK, content: "VIP BOOTH" }),
    title(id, 190, 8, 420, 18, LEATHER_INK, "Cinzel"),
    ...splitFields(id, 20, 44, 18, 12, LEATHER_FIELD, 200, 16),
    shape(id, "table", { x: 36, y: 176, width: 500, height: 200, color: WOOD, zIndex: 1 }),
    artwork(id, 48, 188, 476, 176),
    shape(id, "bottle", { x: 668, y: 176, width: 14, height: 56, color: BOTTLE, zIndex: 4 }),
    sponsor(id, 540, 176, 96, 40),
    ...qrPlate(id, 656, 248, 112, 12),
  ];
}

function layoutLastCall(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "backbar", { x: 0, y: 0, width: canvas.width, height: 188, color: BACKBAR, zIndex: 2 }),
      text(id, "mark", { x: 36, y: 20, width: 200, font: "Cinzel", fontSize: 13, color: BACKBAR_INK, content: "BAR" }),
      title(id, 36, 48, 440, 32, BACKBAR_INK, "Playfair Display"),
      shape(id, "last-call", { x: 36, y: 112, width: 240, height: 52, color: AMBER, radius: 4, zIndex: 4 }),
      editable(id, "call", "LAST CALL", 48, 126, 210, 16, ON_AMBER, "Oswald"),
      ...splitFields(id, 36, 212, 32, 15, CANDLE_FIELD, 290, 32),
      artwork(id, 36, 360, 648, 560),
      shape(id, "bar", { x: 0, y: 960, width: canvas.width, height: canvas.height - 960, color: BAR, zIndex: 1 }),
      shape(id, "coaster-a", { x: 36, y: 988, width: 52, height: 52, color: COASTER, variant: "circle", zIndex: 4 }),
      shape(id, "coaster-b", { x: 108, y: 988, width: 52, height: 52, color: COASTER, variant: "circle", zIndex: 4 }),
      sponsor(id, 180, 996, 140, 48),
      ...qrPlate(id, 528, 1092, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "backbar", { x: 0, y: 0, width: canvas.width, height: 104, color: BACKBAR, zIndex: 2 }),
      text(id, "mark", { x: 32, y: 14, width: 180, font: "Cinzel", fontSize: 13, color: BACKBAR_INK, content: "BAR" }),
      title(id, 32, 40, 520, 28, BACKBAR_INK, "Playfair Display"),
      shape(id, "last-call", { x: 620, y: 26, width: 220, height: 52, color: AMBER, radius: 4, zIndex: 4 }),
      editable(id, "call", "LAST CALL", 636, 40, 188, 16, ON_AMBER, "Oswald"),
      ...splitFields(id, 32, 128, 26, 14, CANDLE_FIELD, 250, 24),
      artwork(id, 680, 128, 552, 390),
      shape(id, "bar", { x: 0, y: 560, width: canvas.width, height: canvas.height - 560, color: BAR, zIndex: 1 }),
      shape(id, "coaster-a", { x: 32, y: 584, width: 44, height: 44, color: COASTER, variant: "circle", zIndex: 4 }),
      shape(id, "coaster-b", { x: 92, y: 584, width: 44, height: 44, color: COASTER, variant: "circle", zIndex: 4 }),
      sponsor(id, 160, 588, 150, 48),
      ...qrPlate(id, 1092, 552, 136, 12),
    ];
  }
  return [
    shape(id, "backbar", { x: 0, y: 0, width: canvas.width, height: 70, color: BACKBAR, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 6, width: 130, font: "Cinzel", fontSize: 12, color: BACKBAR_INK, content: "BAR" }),
    title(id, 156, 8, 280, 18, BACKBAR_INK, "Playfair Display"),
    shape(id, "last-call", { x: 460, y: 14, width: 180, height: 40, color: AMBER, radius: 4, zIndex: 4 }),
    editable(id, "call", "LAST CALL", 472, 22, 156, 14, ON_AMBER, "Oswald"),
    ...splitFields(id, 16, 84, 18, 12, CANDLE_FIELD, 200, 16),
    artwork(id, 16, 168, 500, 112),
    shape(id, "bar", { x: 0, y: 296, width: canvas.width, height: canvas.height - 296, color: BAR, zIndex: 1 }),
    shape(id, "coaster-a", { x: 16, y: 312, width: 32, height: 32, color: COASTER, variant: "circle", zIndex: 4 }),
    shape(id, "coaster-b", { x: 60, y: 312, width: 32, height: 32, color: COASTER, variant: "circle", zIndex: 4 }),
    sponsor(id, 112, 308, 120, 40),
    ...qrPlate(id, 660, 248, 112, 12),
  ];
}

function layoutAfterhours(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "shutter", { x: 0, y: 0, width: 22, height: canvas.height, color: SHUTTER, zIndex: 2 }),
      shape(id, "leak", { x: 698, y: 0, width: 12, height: canvas.height, color: LEAK, zIndex: 3 }),
      shape(id, "moon", { x: 44, y: 28, width: 68, height: 68, color: MOON, variant: "circle", zIndex: 4 }),
      shape(id, "stamp", { x: 200, y: 36, width: 280, height: 56, color: STAMP, radius: 4, zIndex: 4 }),
      editable(id, "hours", "AFTER HOURS", 216, 52, 248, 16, ON_STAMP, "Oswald"),
      text(id, "mark", { x: 44, y: 116, width: 220, font: "Cinzel", fontSize: 13, color: DAWN_INK, content: "DAWN" }),
      title(id, 44, 148, 600, 32, DAWN_INK, "Cormorant Garamond"),
      ...splitFields(id, 44, 210, 32, 15, DAWN_FIELD, 280, 32),
      shape(id, "horizon", { x: 22, y: 400, width: 676, height: 8, color: HORIZON, zIndex: 3 }),
      artwork(id, 44, 428, 620, 500),
      sponsor(id, 44, 968, 150, 52),
      ...qrPlate(id, 508, 1100, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "shutter", { x: 0, y: 0, width: 18, height: canvas.height, color: SHUTTER, zIndex: 2 }),
      shape(id, "leak", { x: 1260, y: 0, width: 12, height: canvas.height, color: LEAK, zIndex: 3 }),
      shape(id, "moon", { x: 36, y: 20, width: 52, height: 52, color: MOON, variant: "circle", zIndex: 4 }),
      shape(id, "stamp", { x: 140, y: 24, width: 250, height: 52, color: STAMP, radius: 4, zIndex: 4 }),
      editable(id, "hours", "AFTER HOURS", 156, 38, 218, 16, ON_STAMP, "Oswald"),
      text(id, "mark", { x: 420, y: 20, width: 200, font: "Cinzel", fontSize: 13, color: DAWN_INK, content: "DAWN" }),
      title(id, 420, 48, 500, 26, DAWN_INK, "Cormorant Garamond"),
      ...splitFields(id, 36, 112, 26, 14, DAWN_FIELD, 240, 24),
      shape(id, "horizon", { x: 18, y: 250, width: 1000, height: 8, color: HORIZON, zIndex: 3 }),
      artwork(id, 640, 112, 580, 400),
      sponsor(id, 36, 560, 160, 52),
      ...qrPlate(id, 1072, 536, 144, 12),
    ];
  }
  return [
    shape(id, "shutter", { x: 0, y: 0, width: 12, height: canvas.height, color: SHUTTER, zIndex: 2 }),
    shape(id, "leak", { x: 782, y: 0, width: 10, height: canvas.height, color: LEAK, zIndex: 3 }),
    shape(id, "moon", { x: 20, y: 8, width: 32, height: 32, color: MOON, variant: "circle", zIndex: 4 }),
    shape(id, "stamp", { x: 540, y: 10, width: 200, height: 40, color: STAMP, radius: 4, zIndex: 4 }),
    editable(id, "hours", "AFTER HOURS", 552, 18, 176, 13, ON_STAMP, "Oswald"),
    text(id, "mark", { x: 64, y: 8, width: 160, font: "Cinzel", fontSize: 12, color: DAWN_INK, content: "DAWN" }),
    title(id, 64, 28, 440, 16, DAWN_INK, "Cormorant Garamond"),
    ...splitFields(id, 20, 64, 18, 12, DAWN_FIELD, 190, 16),
    shape(id, "horizon", { x: 12, y: 148, width: 640, height: 6, color: HORIZON, zIndex: 3 }),
    artwork(id, 20, 168, 470, 196),
    sponsor(id, 508, 168, 120, 40),
    ...qrPlate(id, 644, 256, 112, 12),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "nightlife-velvet-room": layoutVelvet,
  "nightlife-neon-door": layoutNeon,
  "nightlife-vip-booth": layoutBooth,
  "nightlife-last-call": layoutLastCall,
  "nightlife-afterhours": layoutAfterhours,
};

function pairs(surface: string, keys: readonly string[]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

function template(partial: Omit<PremiumTemplate, "formats" | "publication" | "version" | "collectionId" | "category" | "accessibility" | "responsive" | "marketplace">): PremiumTemplate {
  return {
    version: 1,
    collectionId: "nightlife",
    category: "Nightlife",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
    ...partial,
  };
}

export const NIGHTLIFE_TEMPLATES: PremiumTemplate[] = [
  template({
    id: "nightlife-velvet-room",
    title: "Velvet Room",
    description: "A velvet canopy and rope line over the guest list, with the room photograph below the stanchions.",
    style: "nightlife-velvet",
    tokens: { background: NIGHT, accent: ROPE, ink: CANOPY_INK, muted: NIGHT_FIELD, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...pairs(CANOPY, ["mark", "title"]),
      ...pairs(NIGHT, BODY),
    ],
  }),
  template({
    id: "nightlife-neon-door",
    title: "Neon Door",
    description: "A lilac marquee over a neon doorway, with the guest list waiting beside the door.",
    style: "nightlife-neon",
    tokens: { background: BLACK, accent: NEON, ink: MARQUEE_INK, muted: BLACK_FIELD, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      ...pairs(MARQUEE, ["mark", "title"]),
      ...pairs(BLACK, BODY),
    ],
  }),
  template({
    id: "nightlife-vip-booth",
    title: "VIP Booth",
    description: "A leather banquette around a wood table, with the booth photograph held between the wings.",
    style: "nightlife-booth",
    tokens: { background: BOOTH, accent: BOTTLE, ink: LEATHER_INK, muted: LEATHER_FIELD, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [
      ...pairs(LEATHER, ["mark", "title"]),
      ...pairs(LEATHER, BODY),
    ],
  }),
  template({
    id: "nightlife-last-call",
    title: "Last Call",
    description: "A backbar and amber last-call plaque above the photograph, with coasters resting on the bar.",
    style: "nightlife-bar",
    tokens: { background: CANDLE, accent: AMBER, ink: BACKBAR_INK, muted: CANDLE_FIELD, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...pairs(BACKBAR, ["mark", "title"]),
      { blockKey: "call", surface: AMBER },
      ...pairs(CANDLE, BODY),
    ],
  }),
  template({
    id: "nightlife-afterhours",
    title: "Afterhours",
    description: "A dawn stamp and moon beside a light leak, with a shutter and horizon closing the room.",
    style: "nightlife-dawn",
    tokens: { background: DAWN, accent: HORIZON, ink: DAWN_INK, muted: DAWN_FIELD, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [
      { blockKey: "hours", surface: STAMP },
      ...pairs(DAWN, ["mark", "title"]),
      ...pairs(DAWN, BODY),
    ],
  }),
];

export function nightlifeBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function nightlifeContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (format !== "portrait" && format !== "landscape" && format !== "compact") return null;
  return NIGHTLIFE_TEMPLATES.find((item) => item.id === id)?.contrast.find((item) => item.blockKey === blockKey)?.surface ?? null;
}

export const nightlifeModule = {
  collectionId: "nightlife" as const,
  templates: NIGHTLIFE_TEMPLATES,
  blocks: nightlifeBlocks,
  contrastSurface: nightlifeContrastSurface,
};
