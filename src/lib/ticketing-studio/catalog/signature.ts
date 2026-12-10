import type { TemplateBlock } from "@/types/template-engine";
import type { PremiumTemplate, TicketFormatId } from "./types";

const WINE = "#140910";
const INK = "#f8f1e6";
const MUTED = "#e6d4c4";
const CHAMPAGNE = "#e4c17a";
const ON_CHAMPAGNE = "#1c1208";
const PLINTH = "#241018";

const LINEN = "#f3ebe1";
const SUPPER_INK = "#1c140e";
const SUPPER_MUTED = "#4e3c30";
const NAPKIN = "#5c1c28";
const ON_NAPKIN = "#f8efe8";
const CHARGER = "#e7d3bc";
const FLATWARE = "#b7b1a6";
const DOILY = "#c4a574";

const BLACK = "#0b0b0d";
const TIE_INK = "#f6f3ec";
const TIE_MUTED = "#d9d4c8";
const TIE_GOLD = "#e4c17a";
const IVORY = "#f3efe6";

const CANDLE = "#1a100c";
const CANDLE_INK = "#f8efdf";
const CANDLE_MUTED = "#e7d3b8";
const FLAME = "#f2c14d";
const WOOD = "#3d2618";
const PLACE = "#e7d3b0";

const EVERGREEN = "#0e1c18";
const CREAM = "#f6f1e7";
const HOST_INK = "#1b140f";
const HOST_MUTED = "#534536";
const HOST_GOLD = "#c6a36e";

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
const RIGHT_OPEN: FieldKey[] = ["section", "row", "seat"];

function text(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "text", key, font: "Inter", fontSize: 14, align: "left", zIndex: 6, ...values };
}

function locked(id: string, key: FieldKey, x: number, y: number, fontSize: number, color: string, width: number, font = "Inter"): TemplateBlock {
  const field = FIELD_DEFS.find((item) => item[0] === key);
  if (!field) throw new Error(`Unknown ticket field ${key}`);
  return text(id, key, {
    x,
    y,
    font,
    fontSize,
    color,
    width,
    content: `${field[2]}  ${field[1]}`,
    variable: field[1],
    locked: true,
  });
}

function column(id: string, keys: FieldKey[], x: number, y: number, step: number, fontSize: number, color: string, width: number, font = "Inter"): TemplateBlock[] {
  return keys.map((key, index) => locked(id, key, x, y + index * step, fontSize, color, width, font));
}

function title(id: string, x: number, y: number, width: number, fontSize: number, color: string, font: string, align: "left" | "center" = "left"): TemplateBlock {
  return text(id, "title", {
    x,
    y,
    width,
    fontSize,
    color,
    font,
    align,
    content: "{{event_title}}",
    variable: "{{event_title}}",
    locked: true,
  });
}

function qrPlate(id: string, x: number, y: number, size: number, pad: number): TemplateBlock[] {
  return [
    {
      id: `${id}-plate`,
      type: "pattern_overlay",
      key: "plate",
      x: x - pad,
      y: y - pad,
      width: size + pad * 2,
      height: size + pad * 2,
      color: PLATE,
      variant: "fill",
      opacity: 1,
      radius: 6,
      zIndex: 7,
    },
    {
      id: `${id}-qr`,
      type: "qr",
      key: "qr",
      x,
      y,
      size,
      width: size,
      height: size,
      locked: true,
      variable: "{{qr_credential}}",
      zIndex: 8,
    },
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

function circle(id: string, key: string, x: number, y: number, size: number, color: string, zIndex = 4): TemplateBlock {
  return shape(id, key, { x, y, width: size, height: size, color, variant: "circle", zIndex });
}

function rule(id: string, key: string, x: number, y: number, width: number, color: string): TemplateBlock {
  return { id: `${id}-${key}`, type: "divider", key, x, y, width, height: 2, color, zIndex: 5 };
}

function frame(id: string, key: string, x: number, y: number, width: number, height: number, color: string): TemplateBlock {
  return { id: `${id}-${key}`, type: "frame", key, x, y, width, height, color, variant: "stroke", borderWidth: 1, zIndex: 4 };
}

function layoutCrest(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      circle(id, "crest", 290, 32, 140, CHAMPAGNE, 4),
      circle(id, "inner-ring", 314, 56, 92, WINE, 5),
      text(id, "monogram", { x: 360, y: 84, width: 44, font: "Cinzel", fontSize: 20, color: INK, align: "center", content: "CE" }),
      text(id, "mark", { x: 360, y: 180, width: 220, font: "Cinzel", fontSize: 13, color: CHAMPAGNE, align: "center", content: "GALA" }),
      shape(id, "sash", { x: 0, y: 208, width: canvas.width, height: 64, color: CHAMPAGNE, zIndex: 2 }),
      title(id, 360, 222, 500, 28, ON_CHAMPAGNE, "Playfair Display", "center"),
      ...column(id, LEFT, 48, 296, 34, 15, MUTED, 280),
      ...column(id, RIGHT, 380, 296, 34, 15, MUTED, 280),
      artwork(id, 48, 440, 624, 560),
      shape(id, "plinth", { x: 0, y: 1032, width: canvas.width, height: canvas.height - 1032, color: PLINTH, zIndex: 1 }),
      circle(id, "wax", 248, 1136, 32, CHAMPAGNE, 5),
      sponsor(id, 48, 1120, 160, 56),
      ...qrPlate(id, 520, 1092, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      circle(id, "crest", 32, 28, 104, CHAMPAGNE, 4),
      circle(id, "inner-ring", 50, 46, 68, WINE, 5),
      text(id, "monogram", { x: 84, y: 64, width: 36, font: "Cinzel", fontSize: 16, color: INK, align: "center", content: "CE" }),
      text(id, "mark", { x: 168, y: 32, width: 240, font: "Cinzel", fontSize: 13, color: CHAMPAGNE, content: "GALA" }),
      title(id, 168, 52, 460, 28, INK, "Playfair Display"),
      shape(id, "sash", { x: 168, y: 100, width: 460, height: 52, color: CHAMPAGNE, zIndex: 2 }),
      locked(id, "class", 184, 114, 18, ON_CHAMPAGNE, 280, "Cinzel"),
      ...column(id, LEFT, 168, 172, 28, 14, MUTED, 250),
      ...column(id, RIGHT_OPEN, 440, 172, 28, 14, MUTED, 230),
      artwork(id, 700, 28, 520, 470),
      shape(id, "plinth", { x: 0, y: 548, width: canvas.width, height: canvas.height - 548, color: PLINTH, zIndex: 1 }),
      circle(id, "wax", 48, 620, 36, CHAMPAGNE, 5),
      sponsor(id, 168, 612, 160, 56),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    circle(id, "crest", 12, 10, 48, CHAMPAGNE, 4),
    circle(id, "inner-ring", 21, 19, 30, WINE, 5),
    text(id, "monogram", { x: 36, y: 26, width: 24, font: "Cinzel", fontSize: 12, color: INK, align: "center", content: "CE" }),
    text(id, "mark", { x: 72, y: 10, width: 180, font: "Cinzel", fontSize: 12, color: CHAMPAGNE, content: "GALA" }),
    title(id, 72, 28, 300, 16, INK, "Playfair Display"),
    shape(id, "sash", { x: 72, y: 54, width: 300, height: 32, color: CHAMPAGNE, zIndex: 2 }),
    locked(id, "class", 84, 60, 14, ON_CHAMPAGNE, 200, "Cinzel"),
    ...column(id, LEFT, 16, 96, 18, 12, MUTED, 230),
    ...column(id, RIGHT_OPEN, 260, 96, 18, 12, MUTED, 180),
    artwork(id, 16, 176, 460, 200),
    shape(id, "plinth", { x: 492, y: 176, width: 144, height: 60, color: PLINTH, zIndex: 1 }),
    sponsor(id, 498, 186, 110, 36),
    circle(id, "wax", 612, 190, 18, CHAMPAGNE, 5),
    ...qrPlate(id, 660, 256, 112, 12),
  ];
}

function layoutSupper(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      circle(id, "doily", 580, 36, 84, DOILY, 4),
      shape(id, "napkin", { x: 40, y: 148, width: 300, height: 108, color: NAPKIN, radius: 8, zIndex: 2 }),
      text(id, "mark", { x: 56, y: 164, width: 220, font: "Cinzel", fontSize: 13, color: ON_NAPKIN, content: "SUPPER" }),
      title(id, 56, 188, 260, 26, ON_NAPKIN, "Cormorant Garamond"),
      rule(id, "menu-rule", 56, 232, 72, ON_NAPKIN),
      shape(id, "flatware", { x: 688, y: 160, width: 10, height: 320, color: FLATWARE, radius: 4, zIndex: 4 }),
      ...column(id, LEFT, 40, 280, 32, 14, SUPPER_MUTED, 280, "Cormorant Garamond"),
      ...column(id, RIGHT, 360, 280, 32, 14, SUPPER_MUTED, 280, "Cormorant Garamond"),
      circle(id, "charger", 240, 520, 440, CHARGER, 2),
      artwork(id, 300, 600, 320, 280),
      sponsor(id, 240, 1148, 160, 52),
      ...qrPlate(id, 40, 1096, 140, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "napkin", { x: 36, y: 24, width: 460, height: 92, color: NAPKIN, radius: 8, zIndex: 2 }),
      text(id, "mark", { x: 52, y: 36, width: 200, font: "Cinzel", fontSize: 13, color: ON_NAPKIN, content: "SUPPER" }),
      title(id, 52, 58, 400, 24, ON_NAPKIN, "Cormorant Garamond"),
      rule(id, "menu-rule", 52, 96, 80, ON_NAPKIN),
      circle(id, "doily", 720, 40, 72, DOILY, 4),
      circle(id, "charger", 820, 40, 420, CHARGER, 2),
      artwork(id, 880, 100, 300, 300),
      shape(id, "flatware", { x: 760, y: 160, width: 10, height: 240, color: FLATWARE, radius: 4, zIndex: 4 }),
      ...column(id, LEFT, 36, 140, 28, 14, SUPPER_MUTED, 280, "Cormorant Garamond"),
      ...column(id, RIGHT, 360, 140, 28, 14, SUPPER_MUTED, 280, "Cormorant Garamond"),
      sponsor(id, 360, 600, 180, 56),
      ...qrPlate(id, 40, 540, 140, 12),
    ];
  }
  return [
    shape(id, "napkin", { x: 16, y: 10, width: 300, height: 58, color: NAPKIN, radius: 6, zIndex: 2 }),
    text(id, "mark", { x: 28, y: 16, width: 140, font: "Cinzel", fontSize: 12, color: ON_NAPKIN, content: "SUPPER" }),
    title(id, 28, 32, 260, 16, ON_NAPKIN, "Cormorant Garamond"),
    rule(id, "menu-rule", 28, 52, 48, ON_NAPKIN),
    circle(id, "doily", 588, 16, 36, DOILY, 4),
    circle(id, "charger", 640, 12, 130, CHARGER, 2),
    artwork(id, 656, 28, 98, 98),
    shape(id, "flatware", { x: 548, y: 80, width: 8, height: 68, color: FLATWARE, radius: 4, zIndex: 4 }),
    ...column(id, LEFT, 16, 80, 18, 12, SUPPER_MUTED, 240, "Cormorant Garamond"),
    ...column(id, RIGHT, 280, 80, 18, 12, SUPPER_MUTED, 240, "Cormorant Garamond"),
    sponsor(id, 16, 196, 160, 40),
    ...qrPlate(id, 660, 256, 112, 12),
  ];
}

function layoutBlackTie(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "lapel", { x: 0, y: 0, width: 22, height: canvas.height, color: IVORY, zIndex: 1 }),
      shape(id, "bow-left", { x: 292, y: 28, width: 78, height: 36, color: IVORY, variant: "pill", zIndex: 4 }),
      shape(id, "bow-right", { x: 386, y: 28, width: 78, height: 36, color: IVORY, variant: "pill", zIndex: 4 }),
      circle(id, "knot", 365, 33, 26, BLACK, 5),
      shape(id, "pocket", { x: 600, y: 36, width: 52, height: 36, color: IVORY, radius: 2, zIndex: 4 }),
      text(id, "mark", { x: 48, y: 40, width: 200, font: "Cinzel", fontSize: 13, color: TIE_GOLD, content: "BLACK TIE" }),
      title(id, 48, 76, 500, 32, TIE_INK, "Cinzel"),
      ...column(id, LEFT, 48, 128, 32, 15, TIE_MUTED, 250),
      ...column(id, RIGHT, 330, 128, 32, 15, TIE_MUTED, 250),
      shape(id, "waist", { x: 48, y: 292, width: 624, height: 8, color: TIE_GOLD, zIndex: 4 }),
      artwork(id, 48, 320, 608, 600),
      sponsor(id, 48, 960, 150, 52),
      ...qrPlate(id, 528, 1084, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "lapel", { x: 0, y: 0, width: 20, height: canvas.height, color: IVORY, zIndex: 1 }),
      shape(id, "bow-left", { x: 48, y: 24, width: 64, height: 30, color: IVORY, variant: "pill", zIndex: 4 }),
      shape(id, "bow-right", { x: 124, y: 24, width: 64, height: 30, color: IVORY, variant: "pill", zIndex: 4 }),
      circle(id, "knot", 113, 28, 22, BLACK, 5),
      text(id, "mark", { x: 220, y: 24, width: 220, font: "Cinzel", fontSize: 13, color: TIE_GOLD, content: "BLACK TIE" }),
      title(id, 220, 48, 440, 28, TIE_INK, "Cinzel"),
      shape(id, "waist", { x: 48, y: 100, width: 620, height: 8, color: TIE_GOLD, zIndex: 4 }),
      ...column(id, LEFT, 48, 124, 26, 14, TIE_MUTED, 250),
      ...column(id, RIGHT, 320, 124, 26, 14, TIE_MUTED, 250),
      shape(id, "pocket", { x: 590, y: 248, width: 48, height: 32, color: IVORY, radius: 2, zIndex: 4 }),
      artwork(id, 720, 24, 500, 470),
      sponsor(id, 48, 420, 180, 56),
      ...qrPlate(id, 1104, 532, 140, 12),
    ];
  }
  return [
    shape(id, "lapel", { x: 0, y: 0, width: 14, height: canvas.height, color: IVORY, zIndex: 1 }),
    shape(id, "bow-left", { x: 24, y: 10, width: 36, height: 18, color: IVORY, variant: "pill", zIndex: 4 }),
    shape(id, "bow-right", { x: 68, y: 10, width: 36, height: 18, color: IVORY, variant: "pill", zIndex: 4 }),
    circle(id, "knot", 61, 12, 14, BLACK, 5),
    text(id, "mark", { x: 120, y: 8, width: 160, font: "Cinzel", fontSize: 12, color: TIE_GOLD, content: "BLACK TIE" }),
    title(id, 120, 26, 280, 16, TIE_INK, "Cinzel"),
    shape(id, "pocket", { x: 440, y: 16, width: 28, height: 20, color: IVORY, radius: 2, zIndex: 4 }),
    shape(id, "waist", { x: 24, y: 52, width: 400, height: 6, color: TIE_GOLD, zIndex: 4 }),
    ...column(id, LEFT, 24, 68, 18, 12, TIE_MUTED, 230),
    ...column(id, RIGHT, 270, 68, 18, 12, TIE_MUTED, 230),
    artwork(id, 24, 156, 470, 220),
    sponsor(id, 516, 164, 130, 40),
    ...qrPlate(id, 668, 260, 112, 12),
  ];
}

function layoutCandle(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      circle(id, "flame-0", 316, 28, 20, FLAME, 5),
      circle(id, "flame-1", 350, 28, 20, FLAME, 5),
      circle(id, "flame-2", 384, 28, 20, FLAME, 5),
      text(id, "mark", { x: 48, y: 36, width: 200, font: "Cinzel", fontSize: 13, color: FLAME, content: "TABLE" }),
      title(id, 48, 56, 270, 28, CANDLE_INK, "Cormorant Garamond"),
      shape(id, "runner", { x: 348, y: 64, width: 24, height: 980, color: WOOD, zIndex: 4 }),
      frame(id, "place-card", 36, 108, 290, 250, PLACE),
      ...column(id, LEFT, 48, 120, 30, 14, CANDLE_MUTED, 250),
      ...column(id, RIGHT, 400, 120, 30, 14, CANDLE_MUTED, 250),
      artwork(id, 48, 390, 624, 560),
      sponsor(id, 48, 1128, 150, 48),
      ...qrPlate(id, 536, 1100, 140, 12),
    ];
  }
  if (format === "landscape") {
    return [
      circle(id, "flame-0", 36, 20, 16, FLAME, 5),
      circle(id, "flame-1", 64, 20, 16, FLAME, 5),
      circle(id, "flame-2", 92, 20, 16, FLAME, 5),
      text(id, "mark", { x: 140, y: 16, width: 180, font: "Cinzel", fontSize: 13, color: FLAME, content: "TABLE" }),
      title(id, 340, 14, 320, 22, CANDLE_INK, "Cormorant Garamond"),
      shape(id, "runner", { x: 36, y: 48, width: 640, height: 14, color: WOOD, zIndex: 4 }),
      frame(id, "place-card", 36, 80, 300, 420, PLACE),
      ...column(id, LEFT, 48, 96, 26, 14, CANDLE_MUTED, 240),
      ...column(id, RIGHT, 360, 96, 26, 14, CANDLE_MUTED, 240),
      artwork(id, 680, 24, 520, 480),
      sponsor(id, 48, 600, 150, 52),
      ...qrPlate(id, 1080, 548, 136, 12),
    ];
  }
  return [
    circle(id, "flame-0", 16, 10, 12, FLAME, 5),
    circle(id, "flame-1", 36, 10, 12, FLAME, 5),
    circle(id, "flame-2", 56, 10, 12, FLAME, 5),
    text(id, "mark", { x: 84, y: 8, width: 120, font: "Cinzel", fontSize: 12, color: FLAME, content: "TABLE" }),
    title(id, 220, 6, 200, 16, CANDLE_INK, "Cormorant Garamond"),
    shape(id, "runner", { x: 16, y: 30, width: 420, height: 8, color: WOOD, zIndex: 4 }),
    frame(id, "place-card", 12, 44, 500, 110, PLACE),
    ...column(id, LEFT, 20, 52, 18, 12, CANDLE_MUTED, 230),
    ...column(id, RIGHT, 270, 52, 18, 12, CANDLE_MUTED, 230),
    artwork(id, 16, 164, 470, 200),
    sponsor(id, 510, 172, 120, 40),
    ...qrPlate(id, 652, 268, 112, 8),
  ];
}

function layoutHost(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "edge", { x: 0, y: 0, width: canvas.width, height: 10, color: HOST_GOLD, zIndex: 1 }),
      shape(id, "card", { x: 40, y: 36, width: 640, height: 980, color: CREAM, radius: 6, zIndex: 1 }),
      frame(id, "inset", 56, 52, 608, 948, HOST_INK),
      shape(id, "monogram-plate", { x: 300, y: 80, width: 120, height: 120, color: EVERGREEN, zIndex: 5 }),
      text(id, "monogram", { x: 360, y: 118, width: 48, font: "Cinzel", fontSize: 20, color: CREAM, align: "center", content: "CE" }),
      text(id, "mark", { x: 72, y: 96, width: 180, font: "Cinzel", fontSize: 13, color: HOST_INK, content: "HOST" }),
      rule(id, "letterpress", 72, 128, 64, HOST_INK),
      title(id, 72, 220, 540, 34, HOST_INK, "Playfair Display"),
      ...column(id, LEFT, 72, 290, 32, 15, HOST_MUTED, 250),
      ...column(id, RIGHT, 360, 290, 32, 15, HOST_MUTED, 250),
      artwork(id, 72, 440, 560, 420),
      sponsor(id, 72, 900, 160, 52),
      ...qrPlate(id, 524, 1072, 152, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "edge", { x: 0, y: 0, width: canvas.width, height: 8, color: HOST_GOLD, zIndex: 1 }),
      shape(id, "card", { x: 28, y: 28, width: 720, height: 664, color: CREAM, radius: 6, zIndex: 1 }),
      frame(id, "inset", 44, 44, 688, 632, HOST_INK),
      shape(id, "monogram-plate", { x: 60, y: 56, width: 96, height: 96, color: EVERGREEN, zIndex: 5 }),
      text(id, "monogram", { x: 108, y: 86, width: 40, font: "Cinzel", fontSize: 18, color: CREAM, align: "center", content: "CE" }),
      text(id, "mark", { x: 176, y: 60, width: 200, font: "Cinzel", fontSize: 13, color: HOST_INK, content: "HOST" }),
      title(id, 176, 84, 500, 28, HOST_INK, "Playfair Display"),
      rule(id, "letterpress", 176, 128, 72, HOST_INK),
      ...column(id, LEFT, 60, 164, 26, 14, HOST_MUTED, 280),
      ...column(id, RIGHT, 380, 164, 26, 14, HOST_MUTED, 280),
      artwork(id, 60, 280, 420, 360),
      sponsor(id, 510, 580, 160, 52),
      ...qrPlate(id, 1092, 520, 148, 12),
    ];
  }
  return [
    shape(id, "edge", { x: 0, y: 0, width: canvas.width, height: 6, color: HOST_GOLD, zIndex: 1 }),
    shape(id, "card", { x: 12, y: 12, width: 624, height: 372, color: CREAM, radius: 6, zIndex: 1 }),
    frame(id, "inset", 24, 24, 592, 348, HOST_INK),
    shape(id, "monogram-plate", { x: 30, y: 28, width: 48, height: 48, color: EVERGREEN, zIndex: 5 }),
    text(id, "monogram", { x: 54, y: 40, width: 28, font: "Cinzel", fontSize: 12, color: CREAM, align: "center", content: "CE" }),
    text(id, "mark", { x: 90, y: 26, width: 160, font: "Cinzel", fontSize: 12, color: HOST_INK, content: "HOST" }),
    title(id, 90, 44, 400, 16, HOST_INK, "Playfair Display"),
    rule(id, "letterpress", 90, 68, 40, HOST_INK),
    ...column(id, LEFT, 28, 84, 18, 12, HOST_MUTED, 250),
    ...column(id, RIGHT, 300, 84, 18, 12, HOST_MUTED, 250),
    artwork(id, 28, 170, 340, 180),
    sponsor(id, 390, 250, 140, 48),
    ...qrPlate(id, 664, 248, 120, 12),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "signature-gala-crest": layoutCrest,
  "signature-private-supper": layoutSupper,
  "signature-black-tie": layoutBlackTie,
  "signature-candle-table": layoutCandle,
  "signature-host-card": layoutHost,
};

function pairs(surface: string, keys: readonly string[]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

function template(
  partial: Omit<PremiumTemplate, "formats" | "publication" | "version" | "collectionId" | "category" | "accessibility" | "responsive" | "marketplace"> & { contrast: PremiumTemplate["contrast"] },
  contrast: PremiumTemplate["accessibility"]["contrast"],
): PremiumTemplate {
  return {
    version: 1,
    collectionId: "signature",
    category: "Celebration",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast, minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
    ...partial,
  };
}

export const SIGNATURE_TEMPLATES: PremiumTemplate[] = [
  template({
    id: "signature-gala-crest",
    title: "Gala Crest",
    description: "A ringed crest over a champagne sash, with the photograph set on a dark plinth.",
    style: "signature-crest",
    tokens: { background: WINE, accent: CHAMPAGNE, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...pairs(WINE, ["monogram", "mark", "holder", "venue", "date", "gate", "section", "row", "seat", "class"]),
      { blockKey: "title", surface: CHAMPAGNE },
    ],
  }, "light-on-dark"),
  template({
    id: "signature-private-supper",
    title: "Private Supper",
    description: "A linen menu on a wine napkin, with the table photograph set inside a round charger.",
    style: "signature-supper",
    tokens: { background: LINEN, accent: NAPKIN, ink: SUPPER_INK, muted: SUPPER_MUTED, headingFont: "Cormorant Garamond", bodyFont: "Cormorant Garamond" },
    contrast: [
      ...pairs(NAPKIN, ["mark", "title"]),
      ...pairs(LINEN, BODY),
    ],
  }, "dark-on-light"),
  template({
    id: "signature-black-tie",
    title: "Black Tie",
    description: "Ivory bows and a narrow lapel on black, with a gold waistline above the portrait.",
    style: "signature-black-tie",
    tokens: { background: BLACK, accent: TIE_GOLD, ink: TIE_INK, muted: TIE_MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: BLACK },
      { blockKey: "title", surface: BLACK },
      ...pairs(BLACK, BODY),
    ],
  }, "light-on-dark"),
  template({
    id: "signature-candle-table",
    title: "Candle Table",
    description: "Three flames and a wood runner between place settings for a private table.",
    style: "signature-candle",
    tokens: { background: CANDLE, accent: FLAME, ink: CANDLE_INK, muted: CANDLE_MUTED, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: CANDLE },
      { blockKey: "title", surface: CANDLE },
      ...pairs(CANDLE, BODY),
    ],
  }, "light-on-dark"),
  template({
    id: "signature-host-card",
    title: "Host Card",
    description: "An offset calling card with a letterpress rule and an evergreen monogram plate.",
    style: "signature-host",
    tokens: { background: EVERGREEN, accent: HOST_GOLD, ink: HOST_INK, muted: HOST_MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "monogram", surface: EVERGREEN },
      { blockKey: "mark", surface: CREAM },
      { blockKey: "title", surface: CREAM },
      ...pairs(CREAM, BODY),
    ],
  }, "dark-on-light"),
];

export function signatureBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function signatureContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "signature-gala-crest" && format !== "portrait" && blockKey === "title") return WINE;
  if (id === "signature-gala-crest" && format !== "portrait" && blockKey === "class") return CHAMPAGNE;
  return null;
}

export const signatureModule = {
  collectionId: "signature" as const,
  templates: SIGNATURE_TEMPLATES,
  blocks: signatureBlocks,
  contrastSurface: signatureContrastSurface,
};
