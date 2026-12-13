import type { TemplateBlock } from "@/types/template-engine";
import type { PremiumTemplate, TicketFormatId } from "./types";

const NAVY = "#07111f";
const STAGE = "#0c2740";
const CYAN = "#8fdfff";
const NAVY_INK = "#f4f7fb";
const NAVY_MUTED = "#c5d4e8";

const PAPER = "#f4f7fa";
const BADGE_INK = "#102033";
const BADGE_MUTED = "#3e5368";
const TEAL = "#0c4a5e";

const HALL = "#12161c";
const STONE = "#e7e1d6";
const ON_STONE = "#1a1814";
const HALL_INK = "#f6f3ee";
const HALL_MUTED = "#d2cdc4";
const PIER = "#243040";
const BRASS = "#8d7349";

const ROOM_PAPER = "#f7f3ec";
const ROOM_INK = "#1c1612";
const ROOM_MUTED = "#5c4e43";
const PLAQUE = "#143646";
const ON_PLAQUE = "#f3fbff";
const TERRACOTTA = "#c4552a";

const EVENING = "#161018";
const EVENING_INK = "#fbf6f8";
const EVENING_MUTED = "#e6d4df";
const RIBBON = "#7a3058";
const TOAST = "#f0d48a";
const ON_TOAST = "#2a1c10";
const CLOSE_BAR = "#2a1830";

const PLATE = "#ffffff";

const FIELD_DEFS = [
  ["holder", "{{ticket_holder}}", "Ticket holder"],
  ["venue", "{{venue}}", "Venue"],
  ["date", "{{event_date}}", "Date"],
  ["gate", "{{entry_gate}}", "Gate"],
  ["section", "{{section}}", "Section"],
  ["row", "{{row}}", "Row"],
  ["seat", "{{seat}}", "Seat"],
  ["class", "{{ticket_class}}", "Ticket class"],
] as const;

type FieldKey = (typeof FIELD_DEFS)[number][0];
type Canvas = { width: number; height: number };

const BODY: FieldKey[] = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"];
const LEFT: FieldKey[] = ["holder", "venue", "date", "gate"];
const RIGHT: FieldKey[] = ["section", "row", "seat", "class"];
const ROOM_LEFT: FieldKey[] = ["holder", "venue", "date"];
const ROOM_RIGHT: FieldKey[] = ["section", "row", "seat"];

function text(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "text", key, font: "Inter", fontSize: 14, align: "left", zIndex: 6, ...values };
}

function locked(id: string, key: FieldKey, x: number, y: number, fontSize: number, color: string, width: number, font = "Inter"): TemplateBlock {
  const field = FIELD_DEFS.find((item) => item[0] === key);
  if (!field) throw new Error(`Unknown ticket field ${key}`);
  return text(id, key, { x, y, font, fontSize, color, width, content: `${field[2]}  ${field[1]}`, variable: field[1], locked: true });
}

function column(id: string, keys: FieldKey[], x: number, y: number, step: number, fontSize: number, color: string, width: number, font = "Inter"): TemplateBlock[] {
  return keys.map((key, index) => locked(id, key, x, y + index * step, fontSize, color, width, font));
}

function title(id: string, x: number, y: number, width: number, fontSize: number, color: string, font: string): TemplateBlock {
  return text(id, "title", { x, y, width, fontSize, color, font, content: "{{event_title}}", variable: "{{event_title}}", locked: true });
}

function qrPlate(id: string, x: number, y: number, size: number, pad: number): TemplateBlock[] {
  return [
    { id: `${id}-plate`, type: "pattern_overlay", key: "plate", x: x - pad, y: y - pad, width: size + pad * 2, height: size + pad * 2, color: PLATE, variant: "fill", opacity: 1, radius: 6, zIndex: 7 },
    { id: `${id}-qr`, type: "qr", key: "qr", x, y, size, width: size, height: size, locked: true, variable: "{{qr_credential}}", zIndex: 8 },
  ];
}

function artwork(id: string, x: number, y: number, width: number, height: number): TemplateBlock {
  return { id: `${id}-artwork`, type: "image", key: "artwork", x, y, width, height, zIndex: 3 };
}

function sponsor(id: string, x: number, y: number, width: number, height: number): TemplateBlock {
  return { id: `${id}-sponsor`, type: "logo", key: "sponsor", x, y, width, height, zIndex: 5 };
}

function shape(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; width: number; height: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "pattern_overlay", key, variant: "fill", opacity: 1, zIndex: 2, ...values };
}

function frame(id: string, key: string, x: number, y: number, width: number, height: number, color: string): TemplateBlock {
  return { id: `${id}-${key}`, type: "frame", key, x, y, width, height, color, variant: "stroke", borderWidth: 2, radius: 2, zIndex: 4 };
}

function rule(id: string, key: string, x: number, y: number, width: number, color: string): TemplateBlock {
  return { id: `${id}-${key}`, type: "divider", key, x, y, width, height: 2, color, zIndex: 5 };
}

function layoutKeynote(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "spotlight", { x: 560, y: 36, width: 120, height: 120, color: CYAN, variant: "circle", opacity: 0.42, zIndex: 1 }),
      text(id, "mark", { x: 48, y: 36, width: 240, font: "Syne", fontSize: 13, color: CYAN, content: "KEYNOTE" }),
      title(id, 48, 64, 490, 40, NAVY_INK, "Syne"),
      rule(id, "rule", 48, 124, 88, CYAN),
      ...column(id, LEFT, 48, 156, 34, 15, NAVY_MUTED, 280, "Manrope"),
      ...column(id, RIGHT, 360, 156, 34, 15, NAVY_MUTED, 280, "Manrope"),
      artwork(id, 48, 312, 624, 628),
      shape(id, "lectern", { x: 48, y: 968, width: 450, height: 248, color: STAGE, radius: 4 }),
      shape(id, "stage-lip", { x: 0, y: canvas.height - 16, width: canvas.width, height: 10, color: CYAN }),
      sponsor(id, 72, 1040, 160, 56),
      ...qrPlate(id, 540, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "spotlight", { x: 36, y: 28, width: 96, height: 96, color: CYAN, variant: "circle", opacity: 0.42, zIndex: 1 }),
      text(id, "mark", { x: 152, y: 40, width: 360, font: "Syne", fontSize: 13, color: CYAN, content: "KEYNOTE" }),
      title(id, 36, 144, 560, 32, NAVY_INK, "Syne"),
      rule(id, "rule", 36, 190, 88, CYAN),
      ...column(id, LEFT, 36, 212, 28, 14, NAVY_MUTED, 250, "Manrope"),
      ...column(id, RIGHT, 320, 212, 28, 14, NAVY_MUTED, 250, "Manrope"),
      artwork(id, 620, 32, 430, 470),
      shape(id, "lectern", { x: 36, y: 520, width: 560, height: 168, color: STAGE, radius: 4 }),
      shape(id, "stage-lip", { x: 0, y: canvas.height - 14, width: canvas.width, height: 8, color: CYAN }),
      sponsor(id, 56, 560, 160, 48),
      ...qrPlate(id, 1100, 548, 140, 12),
    ];
  }
  return [
    shape(id, "spotlight", { x: 16, y: 12, width: 40, height: 40, color: CYAN, variant: "circle", opacity: 0.42, zIndex: 1 }),
    text(id, "mark", { x: 68, y: 14, width: 220, font: "Syne", fontSize: 12, color: CYAN, content: "KEYNOTE" }),
    title(id, 16, 56, 480, 20, NAVY_INK, "Syne"),
    rule(id, "rule", 16, 84, 64, CYAN),
    ...column(id, LEFT, 16, 98, 18, 12, NAVY_MUTED, 220, "Manrope"),
    ...column(id, RIGHT, 260, 98, 18, 12, NAVY_MUTED, 210, "Manrope"),
    artwork(id, 16, 180, 420, 188),
    shape(id, "lectern", { x: 452, y: 180, width: 188, height: 72, color: STAGE, radius: 4 }),
    shape(id, "stage-lip", { x: 0, y: canvas.height - 12, width: canvas.width, height: 8, color: CYAN }),
    sponsor(id, 460, 188, 150, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function layoutDelegate(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "spine", { x: 0, y: 0, width: 18, height: canvas.height, color: TEAL }),
      shape(id, "lanyard", { x: 324, y: 18, width: 72, height: 72, color: TEAL, variant: "circle", zIndex: 4 }),
      shape(id, "punch", { x: 342, y: 36, width: 36, height: 36, color: PAPER, variant: "circle", zIndex: 5 }),
      shape(id, "clip", { x: 160, y: 104, width: 400, height: 20, color: TEAL, variant: "pill" }),
      text(id, "mark", { x: 48, y: 144, width: 300, font: "IBM Plex Sans", fontSize: 13, color: TEAL, content: "DELEGATE" }),
      title(id, 48, 172, 330, 34, BADGE_INK, "IBM Plex Sans"),
      frame(id, "window", 404, 140, 272, 420, TEAL),
      artwork(id, 420, 156, 240, 388),
      ...column(id, LEFT, 48, 236, 32, 14, BADGE_MUTED, 160, "IBM Plex Sans"),
      ...column(id, RIGHT, 214, 236, 32, 14, BADGE_MUTED, 160, "IBM Plex Sans"),
      text(id, "note", { x: 48, y: 600, width: 320, font: "IBM Plex Sans", fontSize: 16, color: BADGE_INK, content: "Registered delegate" }),
      sponsor(id, 48, 980, 180, 56),
      ...qrPlate(id, 40, 1100, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "spine", { x: 0, y: 0, width: 16, height: canvas.height, color: TEAL }),
      shape(id, "lanyard", { x: 28, y: 28, width: 52, height: 52, color: TEAL, variant: "circle", zIndex: 4 }),
      shape(id, "punch", { x: 40, y: 40, width: 28, height: 28, color: PAPER, variant: "circle", zIndex: 5 }),
      shape(id, "clip", { x: 96, y: 40, width: 168, height: 16, color: TEAL, variant: "pill" }),
      text(id, "mark", { x: 280, y: 38, width: 320, font: "IBM Plex Sans", fontSize: 13, color: TEAL, content: "DELEGATE" }),
      title(id, 28, 104, 600, 32, BADGE_INK, "IBM Plex Sans"),
      frame(id, "window", 700, 36, 360, 470, TEAL),
      artwork(id, 716, 52, 328, 438),
      ...column(id, LEFT, 28, 168, 28, 14, BADGE_MUTED, 250, "IBM Plex Sans"),
      ...column(id, RIGHT, 310, 168, 28, 14, BADGE_MUTED, 250, "IBM Plex Sans"),
      text(id, "note", { x: 28, y: 320, width: 420, font: "IBM Plex Sans", fontSize: 16, color: BADGE_INK, content: "Registered delegate" }),
      sponsor(id, 28, 620, 180, 48),
      ...qrPlate(id, 1104, 544, 140, 12),
    ];
  }
  return [
    shape(id, "spine", { x: 0, y: 0, width: 12, height: canvas.height, color: TEAL }),
    shape(id, "lanyard", { x: 16, y: 20, width: 36, height: 36, color: TEAL, variant: "circle", zIndex: 4 }),
    shape(id, "punch", { x: 24, y: 28, width: 20, height: 20, color: PAPER, variant: "circle", zIndex: 5 }),
    shape(id, "clip", { x: 60, y: 26, width: 110, height: 14, color: TEAL, variant: "pill" }),
    text(id, "mark", { x: 180, y: 24, width: 190, font: "IBM Plex Sans", fontSize: 12, color: TEAL, content: "DELEGATE" }),
    title(id, 16, 64, 350, 18, BADGE_INK, "IBM Plex Sans"),
    frame(id, "window", 392, 20, 240, 188, TEAL),
    artwork(id, 404, 32, 216, 164),
    ...column(id, LEFT, 16, 96, 18, 12, BADGE_MUTED, 168, "IBM Plex Sans"),
    ...column(id, RIGHT, 196, 96, 18, 12, BADGE_MUTED, 168, "IBM Plex Sans"),
    text(id, "note", { x: 16, y: 214, width: 250, font: "IBM Plex Sans", fontSize: 12, color: BADGE_INK, content: "Registered delegate" }),
    sponsor(id, 16, 312, 160, 44),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function layoutPlenary(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "entablature", { x: 0, y: 0, width: canvas.width, height: 176, color: STONE, zIndex: 1 }),
      text(id, "mark", { x: 40, y: 32, width: 320, font: "Libre Franklin", fontSize: 13, color: ON_STONE, content: "PLENARY" }),
      title(id, 40, 60, 640, 36, ON_STONE, "Libre Franklin"),
      rule(id, "agenda-rule", 40, 124, 140, BRASS),
      shape(id, "column-left", { x: 0, y: 176, width: 28, height: canvas.height - 176, color: PIER }),
      shape(id, "column-right", { x: canvas.width - 28, y: 176, width: 28, height: canvas.height - 176, color: PIER }),
      ...column(id, LEFT, 48, 204, 32, 15, HALL_MUTED, 270, "Source Serif 4"),
      ...column(id, RIGHT, 372, 204, 32, 15, HALL_MUTED, 270, "Source Serif 4"),
      artwork(id, 48, 356, 624, 592),
      shape(id, "plinth", { x: 48, y: 948, width: 624, height: 10, color: BRASS, zIndex: 4 }),
      sponsor(id, 48, 980, 160, 52),
      ...qrPlate(id, 528, 1104, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "entablature", { x: 0, y: 0, width: canvas.width, height: 112, color: STONE, zIndex: 1 }),
      text(id, "mark", { x: 36, y: 20, width: 280, font: "Libre Franklin", fontSize: 13, color: ON_STONE, content: "PLENARY" }),
      title(id, 36, 48, 760, 32, ON_STONE, "Libre Franklin"),
      rule(id, "agenda-rule", 36, 92, 120, BRASS),
      shape(id, "column-left", { x: 0, y: 112, width: 24, height: canvas.height - 112, color: PIER }),
      shape(id, "column-right", { x: canvas.width - 24, y: 112, width: 24, height: canvas.height - 112, color: PIER }),
      ...column(id, LEFT, 44, 140, 26, 14, HALL_MUTED, 260, "Source Serif 4"),
      ...column(id, RIGHT, 340, 140, 26, 14, HALL_MUTED, 260, "Source Serif 4"),
      artwork(id, 640, 136, 500, 380),
      shape(id, "plinth", { x: 640, y: 516, width: 500, height: 8, color: BRASS, zIndex: 4 }),
      sponsor(id, 44, 600, 170, 48),
      ...qrPlate(id, 1104, 548, 136, 12),
    ];
  }
  return [
    shape(id, "entablature", { x: 0, y: 0, width: canvas.width, height: 72, color: STONE, zIndex: 1 }),
    text(id, "mark", { x: 16, y: 8, width: 200, font: "Libre Franklin", fontSize: 12, color: ON_STONE, content: "PLENARY" }),
    title(id, 16, 28, 500, 20, ON_STONE, "Libre Franklin"),
    rule(id, "agenda-rule", 16, 56, 72, BRASS),
    shape(id, "column-left", { x: 0, y: 72, width: 10, height: canvas.height - 72, color: PIER }),
    shape(id, "column-right", { x: canvas.width - 10, y: 72, width: 10, height: canvas.height - 72, color: PIER }),
    ...column(id, LEFT, 20, 86, 18, 12, HALL_MUTED, 190, "Source Serif 4"),
    ...column(id, RIGHT, 230, 86, 18, 12, HALL_MUTED, 190, "Source Serif 4"),
    artwork(id, 20, 170, 500, 200),
    shape(id, "plinth", { x: 20, y: 370, width: 500, height: 6, color: BRASS, zIndex: 4 }),
    sponsor(id, 540, 86, 140, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function layoutBreakout(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "plaque", { x: 28, y: 28, width: 664, height: 200, color: PLAQUE, radius: 8, zIndex: 1 }),
      text(id, "mark", { x: 48, y: 48, width: 280, font: "Space Grotesk", fontSize: 13, color: ON_PLAQUE, content: "BREAKOUT" }),
      locked(id, "class", 48, 80, 26, ON_PLAQUE, 420, "Space Grotesk"),
      locked(id, "gate", 48, 132, 15, ON_PLAQUE, 420),
      shape(id, "corridor", { x: 0, y: 244, width: canvas.width, height: 12, color: TERRACOTTA }),
      title(id, 36, 276, 640, 34, ROOM_INK, "Space Grotesk"),
      ...column(id, ROOM_LEFT, 36, 340, 30, 14, ROOM_MUTED, 280),
      ...column(id, ROOM_RIGHT, 380, 340, 30, 14, ROOM_MUTED, 280),
      frame(id, "doorframe", 32, 456, 656, 488, PLAQUE),
      artwork(id, 48, 472, 624, 456),
      sponsor(id, 36, 980, 168, 52),
      ...qrPlate(id, 524, 1100, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "plaque", { x: 24, y: 24, width: 340, height: 640, color: PLAQUE, radius: 8, zIndex: 1 }),
      text(id, "mark", { x: 44, y: 44, width: 280, font: "Space Grotesk", fontSize: 13, color: ON_PLAQUE, content: "BREAKOUT" }),
      locked(id, "class", 44, 84, 28, ON_PLAQUE, 280, "Space Grotesk"),
      locked(id, "gate", 44, 136, 15, ON_PLAQUE, 280),
      title(id, 400, 24, 480, 30, ROOM_INK, "Space Grotesk"),
      ...column(id, ROOM_LEFT, 400, 72, 24, 14, ROOM_MUTED, 220),
      ...column(id, ROOM_RIGHT, 660, 72, 24, 14, ROOM_MUTED, 220),
      shape(id, "corridor", { x: 400, y: 156, width: 480, height: 8, color: TERRACOTTA }),
      frame(id, "doorframe", 400, 180, 520, 360, PLAQUE),
      artwork(id, 416, 196, 488, 328),
      sponsor(id, 400, 560, 170, 48),
      ...qrPlate(id, 1100, 548, 140, 12),
    ];
  }
  return [
    shape(id, "plaque", { x: 12, y: 12, width: 224, height: 168, color: PLAQUE, radius: 8, zIndex: 1 }),
    text(id, "mark", { x: 24, y: 24, width: 190, font: "Space Grotesk", fontSize: 12, color: ON_PLAQUE, content: "BREAKOUT" }),
    locked(id, "class", 24, 48, 16, ON_PLAQUE, 190, "Space Grotesk"),
    locked(id, "gate", 24, 80, 12, ON_PLAQUE, 190),
    title(id, 252, 14, 380, 18, ROOM_INK, "Space Grotesk"),
    ...column(id, ROOM_LEFT, 252, 44, 18, 12, ROOM_MUTED, 160),
    ...column(id, ROOM_RIGHT, 470, 44, 18, 12, ROOM_MUTED, 160),
    shape(id, "corridor", { x: 0, y: 192, width: canvas.width, height: 8, color: TERRACOTTA }),
    frame(id, "doorframe", 16, 212, 460, 168, PLAQUE),
    artwork(id, 28, 224, 436, 144),
    sponsor(id, 496, 212, 140, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function layoutClosing(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "ribbon", { x: 0, y: 0, width: canvas.width, height: 56, color: RIBBON, zIndex: 1 }),
      shape(id, "toast", { x: 560, y: 76, width: 124, height: 124, color: TOAST, variant: "circle", zIndex: 4 }),
      text(id, "monogram", { x: 622, y: 118, width: 52, font: "Fraunces", fontSize: 18, color: ON_TOAST, align: "center", content: "CS" }),
      text(id, "mark", { x: 40, y: 80, width: 280, font: "Fraunces", fontSize: 13, color: EVENING_INK, content: "CLOSING" }),
      title(id, 40, 112, 490, 36, EVENING_INK, "Fraunces"),
      rule(id, "evening-line", 40, 188, 160, TOAST),
      ...column(id, LEFT, 40, 220, 32, 15, EVENING_MUTED, 280, "Figtree"),
      ...column(id, RIGHT, 370, 220, 32, 15, EVENING_MUTED, 280, "Figtree"),
      artwork(id, 40, 372, 640, 568),
      shape(id, "closing-bar", { x: 0, y: 972, width: 500, height: canvas.height - 972, color: CLOSE_BAR }),
      sponsor(id, 40, 1048, 168, 52),
      ...qrPlate(id, 532, 1104, 144, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "ribbon", { x: 0, y: 0, width: canvas.width, height: 44, color: RIBBON, zIndex: 1 }),
      shape(id, "toast", { x: 32, y: 64, width: 104, height: 104, color: TOAST, variant: "circle", zIndex: 4 }),
      text(id, "monogram", { x: 84, y: 104, width: 44, font: "Fraunces", fontSize: 16, color: ON_TOAST, align: "center", content: "CS" }),
      text(id, "mark", { x: 156, y: 68, width: 300, font: "Fraunces", fontSize: 13, color: EVENING_INK, content: "CLOSING" }),
      title(id, 156, 104, 460, 32, EVENING_INK, "Fraunces"),
      rule(id, "evening-line", 156, 156, 120, TOAST),
      ...column(id, LEFT, 36, 196, 26, 14, EVENING_MUTED, 260, "Figtree"),
      ...column(id, RIGHT, 320, 196, 26, 14, EVENING_MUTED, 260, "Figtree"),
      artwork(id, 640, 64, 420, 450),
      shape(id, "closing-bar", { x: 0, y: 548, width: 700, height: canvas.height - 548, color: CLOSE_BAR }),
      sponsor(id, 36, 600, 170, 48),
      ...qrPlate(id, 1104, 552, 132, 12),
    ];
  }
  return [
    shape(id, "ribbon", { x: 0, y: 0, width: canvas.width, height: 28, color: RIBBON, zIndex: 1 }),
    shape(id, "toast", { x: 14, y: 40, width: 56, height: 56, color: TOAST, variant: "circle", zIndex: 4 }),
    text(id, "monogram", { x: 42, y: 56, width: 28, font: "Fraunces", fontSize: 12, color: ON_TOAST, align: "center", content: "CS" }),
    text(id, "mark", { x: 84, y: 40, width: 220, font: "Fraunces", fontSize: 12, color: EVENING_INK, content: "CLOSING" }),
    title(id, 84, 60, 400, 18, EVENING_INK, "Fraunces"),
    rule(id, "evening-line", 84, 86, 72, TOAST),
    ...column(id, LEFT, 16, 108, 18, 12, EVENING_MUTED, 200, "Figtree"),
    ...column(id, RIGHT, 240, 108, 18, 12, EVENING_MUTED, 200, "Figtree"),
    artwork(id, 16, 192, 430, 180),
    shape(id, "closing-bar", { x: 460, y: 104, width: 184, height: 140, color: CLOSE_BAR }),
    sponsor(id, 472, 116, 150, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "summit-keynote": layoutKeynote,
  "summit-delegate": layoutDelegate,
  "summit-plenary": layoutPlenary,
  "summit-breakout": layoutBreakout,
  "summit-closing-session": layoutClosing,
};

function entry(partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">, mode: PremiumTemplate["accessibility"]["contrast"]): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "summit",
    category: "Conference",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: mode, minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const on = (keys: readonly string[], surface: string) => keys.map((blockKey) => ({ blockKey, surface }));

export const SUMMIT_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "summit-keynote",
    title: "Keynote",
    description: "A cyan spotlight and a lectern beneath a full speaker portrait, with the stage lip along the floor.",
    style: "summit-stage",
    tokens: { background: NAVY, accent: CYAN, ink: NAVY_INK, muted: NAVY_MUTED, headingFont: "Syne", bodyFont: "Manrope" },
    contrast: [
      { blockKey: "mark", surface: NAVY },
      { blockKey: "title", surface: NAVY },
      ...on(BODY, NAVY),
    ],
  }, "light-on-dark"),
  entry({
    id: "summit-delegate",
    title: "Delegate",
    description: "A lanyard punch and credential spine beside a framed headshot window.",
    style: "summit-badge",
    tokens: { background: PAPER, accent: TEAL, ink: BADGE_INK, muted: BADGE_MUTED, headingFont: "IBM Plex Sans", bodyFont: "IBM Plex Sans" },
    contrast: [
      { blockKey: "mark", surface: PAPER },
      { blockKey: "title", surface: PAPER },
      { blockKey: "note", surface: PAPER },
      ...on(BODY, PAPER),
    ],
  }, "dark-on-light"),
  entry({
    id: "summit-plenary",
    title: "Plenary",
    description: "A stone entablature and paired hall columns around the assembly photograph.",
    style: "summit-hall",
    tokens: { background: HALL, accent: BRASS, ink: HALL_INK, muted: HALL_MUTED, headingFont: "Libre Franklin", bodyFont: "Source Serif 4" },
    contrast: [
      { blockKey: "mark", surface: STONE },
      { blockKey: "title", surface: STONE },
      ...on(BODY, HALL),
    ],
  }, "light-on-dark"),
  entry({
    id: "summit-breakout",
    title: "Breakout",
    description: "A teal room plaque and a door frame for the seminar photograph, crossed by a terracotta corridor stripe.",
    style: "summit-room",
    tokens: { background: ROOM_PAPER, accent: TERRACOTTA, ink: ROOM_INK, muted: ROOM_MUTED, headingFont: "Space Grotesk", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: PLAQUE },
      { blockKey: "class", surface: PLAQUE },
      { blockKey: "gate", surface: PLAQUE },
      { blockKey: "title", surface: ROOM_PAPER },
      ...on(ROOM_LEFT, ROOM_PAPER),
      ...on(ROOM_RIGHT, ROOM_PAPER),
    ],
  }, "dark-on-light"),
  entry({
    id: "summit-closing-session",
    title: "Closing Session",
    description: "An evening ribbon, a toast seal, and a partial closing bar under the session photograph.",
    style: "summit-close",
    tokens: { background: EVENING, accent: TOAST, ink: EVENING_INK, muted: EVENING_MUTED, headingFont: "Fraunces", bodyFont: "Figtree" },
    contrast: [
      { blockKey: "monogram", surface: TOAST },
      { blockKey: "mark", surface: EVENING },
      { blockKey: "title", surface: EVENING },
      ...on(BODY, EVENING),
    ],
  }, "light-on-dark"),
];

export function summitBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function summitContrastSurface(_id: string, _format: TicketFormatId, _blockKey: string): string | null {
  return null;
}

export const summitModule = {
  collectionId: "summit" as const,
  templates: SUMMIT_TEMPLATES,
  blocks: summitBlocks,
  contrastSurface: summitContrastSurface,
};
