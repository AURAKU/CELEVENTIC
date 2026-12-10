import type { TemplateBlock } from "@/types/template-engine";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

const NIGHT = "#12080c";
const CANOPY = "#e4b15a";
const ON_CANOPY = "#1a1208";
const CREAM = "#f7f1e6";
const NIGHT_MUTED = "#e7d3c4";
const CARPET = "#7a1c32";
const LAMP = "#fff6df";

const VOID = "#0a0a0c";
const SILVER = "#f3f1ec";
const SMOKE = "#c9c6be";
const NOIR_MARK = "#d5d0c6";
const BEAM = "#d9d2c6";
const BLIND = "#9a968e";

const LAB = "#101018";
const REEL_INK = "#f4f6ff";
const REEL_MUTED = "#c5cce0";
const AMBER = "#e8a54b";
const SPROCKET = "#d5d8e0";

const PLUM = "#160a14";
const BALCONY_INK = "#fbf6f1";
const BALCONY_MUTED = "#e4d0d6";
const VALANCE = "#e7c98a";
const CURTAIN = "#6a1a38";

const PAPER = "#f4eadc";
const SUN = "#e2a63a";
const ON_SUN = "#2a1c0e";
const PROGRAM = "#24180f";
const PROGRAM_MUTED = "#5a4030";
const STUB = "#e9dcc8";
const PERFORATION = "#b9a48c";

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
type Axis = "x" | "y";

const BODY: FieldKey[] = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"];
const LEFT: FieldKey[] = ["holder", "venue", "date", "gate"];
const RIGHT: FieldKey[] = ["section", "row", "seat", "class"];

const QR = {
  portrait: { x: 532, y: 1088, size: 148, pad: 12 },
  landscape: { x: 1088, y: 540, size: 140, pad: 12 },
  compact: { x: 664, y: 264, size: 112, pad: 8 },
} as const;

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

function title(id: string, x: number, y: number, width: number, fontSize: number, color: string, font: string, align: "left" | "center" = "left"): TemplateBlock {
  return text(id, "title", { x, y, width, fontSize, color, font, align, content: "{{event_title}}", variable: "{{event_title}}", locked: true });
}

function qrPlate(id: string, format: TicketFormatId): TemplateBlock[] {
  const { x, y, size, pad } = QR[format];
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

function rule(id: string, key: string, x: number, y: number, width: number, color: string): TemplateBlock {
  return { id: `${id}-${key}`, type: "divider", key, x, y, width, height: 2, color, zIndex: 5 };
}

function repeat(id: string, key: string, count: number, origin: number, cross: number, size: number, step: number, axis: Axis, color: string, values: Partial<TemplateBlock> = {}): TemplateBlock[] {
  return Array.from({ length: count }, (_, index) => {
    const along = origin + index * step;
    return shape(id, `${key}-${index}`, {
      x: axis === "x" ? along : cross,
      y: axis === "y" ? along : cross,
      width: size,
      height: size,
      color,
      variant: "circle",
      zIndex: 4,
      ...values,
    });
  });
}

function stripes(id: string, key: string, x: number, y: number, widths: number[], height: number, step: number, color: string): TemplateBlock[] {
  return widths.map((width, index) => shape(id, `${key}-${index}`, { x, y: y + index * step, width, height, color, zIndex: 3 }));
}

function slats(id: string, x: number, y: number, width: number, count: number, gap: number): TemplateBlock[] {
  return Array.from({ length: count }, (_, index) => shape(id, `blind-${index}`, { x, y: y + index * gap, width, height: 6, color: BLIND, zIndex: 4 }));
}

function layoutMarquee(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const pass = qrPlate(id, format);
  if (format === "portrait") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 148, color: CANOPY, zIndex: 1 }),
      text(id, "mark", { x: 40, y: 28, width: 300, font: "Cinzel", fontSize: 14, color: ON_CANOPY, content: "PREMIERE" }),
      title(id, 40, 56, 620, 34, ON_CANOPY, "Playfair Display"),
      rule(id, "marquee-rule", 40, 108, 88, ON_CANOPY),
      ...repeat(id, "bulb", 8, 36, 122, 30, 82, "x", LAMP, { motion: "glow" }),
      ...column(id, LEFT, 40, 176, 32, 15, NIGHT_MUTED, 280),
      ...column(id, RIGHT, 360, 176, 32, 15, NIGHT_MUTED, 280),
      artwork(id, 40, 312, 640, 620),
      rule(id, "footlight", 40, 956, 140, CANOPY),
      shape(id, "carpet", { x: 0, y: 1020, width: 490, height: 260, color: CARPET, zIndex: 1 }),
      sponsor(id, 40, 1104, 160, 52),
      ...pass,
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 108, color: CANOPY, zIndex: 1 }),
      text(id, "mark", { x: 36, y: 16, width: 240, font: "Cinzel", fontSize: 14, color: ON_CANOPY, content: "PREMIERE" }),
      title(id, 36, 44, 640, 32, ON_CANOPY, "Playfair Display"),
      rule(id, "marquee-rule", 740, 48, 100, ON_CANOPY),
      ...repeat(id, "bulb", 7, 36, 90, 22, 68, "x", LAMP, { motion: "glow" }),
      ...column(id, LEFT, 36, 140, 28, 14, NIGHT_MUTED, 270),
      ...column(id, RIGHT, 342, 140, 28, 14, NIGHT_MUTED, 270),
      artwork(id, 700, 132, 500, 376),
      rule(id, "footlight", 36, 520, 120, CANOPY),
      shape(id, "carpet", { x: 0, y: 552, width: 1020, height: 168, color: CARPET, zIndex: 1 }),
      sponsor(id, 36, 608, 160, 52),
      ...pass,
    ];
  }
  return [
    shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 66, color: CANOPY, zIndex: 1 }),
    text(id, "mark", { x: 16, y: 8, width: 160, font: "Cinzel", fontSize: 12, color: ON_CANOPY, content: "PREMIERE" }),
    title(id, 16, 26, 440, 20, ON_CANOPY, "Playfair Display"),
    rule(id, "marquee-rule", 500, 30, 56, ON_CANOPY),
    ...repeat(id, "bulb", 6, 16, 54, 14, 40, "x", LAMP, { motion: "glow" }),
    ...column(id, LEFT, 16, 84, 18, 12, NIGHT_MUTED, 190),
    ...column(id, RIGHT, 234, 84, 18, 12, NIGHT_MUTED, 190),
    rule(id, "footlight", 16, 156, 80, CANOPY),
    artwork(id, 16, 168, 470, 208),
    shape(id, "carpet", { x: 504, y: 168, width: 136, height: 72, color: CARPET, zIndex: 1 }),
    sponsor(id, 512, 180, 112, 40),
    ...pass,
  ];
}

function layoutNoir(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const pass = qrPlate(id, format);
  if (format === "portrait") {
    return [
      shape(id, "aisle", { x: 0, y: 0, width: 48, height: canvas.height, color: BEAM, zIndex: 1 }),
      ...slats(id, 72, 24, 600, 6, 18),
      text(id, "mark", { x: 72, y: 148, width: 240, font: "Cinzel", fontSize: 14, color: NOIR_MARK, content: "NOIR" }),
      title(id, 72, 176, 560, 36, SILVER, "Cormorant Garamond"),
      ...column(id, LEFT, 72, 240, 30, 15, SMOKE, 260),
      ...column(id, RIGHT, 368, 240, 30, 15, SMOKE, 260),
      { id: `${id}-still`, type: "frame", key: "still", x: 72, y: 388, width: 584, height: 612, color: SMOKE, variant: "stroke", borderWidth: 2, zIndex: 4 },
      artwork(id, 88, 404, 552, 580),
      sponsor(id, 72, 1044, 150, 52),
      ...pass,
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "aisle", { x: 0, y: 0, width: 40, height: canvas.height, color: BEAM, zIndex: 1 }),
      text(id, "mark", { x: 64, y: 24, width: 220, font: "Cinzel", fontSize: 14, color: NOIR_MARK, content: "NOIR" }),
      title(id, 64, 52, 520, 32, SILVER, "Cormorant Garamond"),
      ...column(id, LEFT, 64, 112, 26, 14, SMOKE, 240),
      ...column(id, RIGHT, 336, 112, 26, 14, SMOKE, 240),
      { id: `${id}-still`, type: "frame", key: "still", x: 648, y: 16, width: 564, height: 496, color: SMOKE, variant: "stroke", borderWidth: 2, zIndex: 4 },
      artwork(id, 664, 32, 532, 464),
      ...slats(id, 688, 56, 480, 5, 52),
      sponsor(id, 64, 616, 160, 52),
      ...pass,
    ];
  }
  return [
    shape(id, "aisle", { x: 0, y: 0, width: 22, height: canvas.height, color: BEAM, zIndex: 1 }),
    ...slats(id, 40, 10, 200, 3, 10),
    text(id, "mark", { x: 40, y: 44, width: 180, font: "Cinzel", fontSize: 12, color: NOIR_MARK, content: "NOIR" }),
    title(id, 40, 62, 430, 20, SILVER, "Cormorant Garamond"),
    ...column(id, LEFT, 40, 96, 18, 12, SMOKE, 180),
    ...column(id, RIGHT, 244, 96, 18, 12, SMOKE, 180),
    { id: `${id}-still`, type: "frame", key: "still", x: 36, y: 172, width: 480, height: 208, color: SMOKE, variant: "stroke", borderWidth: 2, zIndex: 4 },
    artwork(id, 48, 184, 456, 176),
    sponsor(id, 528, 180, 112, 40),
    ...pass,
  ];
}

function layoutReel(id: string, format: TicketFormatId): TemplateBlock[] {
  const pass = qrPlate(id, format);
  if (format === "portrait") {
    return [
      ...repeat(id, "sprocket", 11, 28, 16, 20, 84, "y", SPROCKET),
      ...stripes(id, "leader", 60, 28, [84, 58, 36], 8, 14, AMBER),
      text(id, "mark", { x: 168, y: 28, width: 260, font: "Oswald", fontSize: 14, color: AMBER, content: "FESTIVAL" }),
      title(id, 60, 84, 600, 36, REEL_INK, "Oswald"),
      ...column(id, LEFT, 60, 152, 30, 15, REEL_MUTED, 270),
      ...column(id, RIGHT, 370, 152, 30, 15, REEL_MUTED, 270),
      { id: `${id}-film-gate`, type: "frame", key: "film-gate", x: 56, y: 300, width: 608, height: 688, color: AMBER, variant: "double", borderWidth: 1, zIndex: 4 },
      artwork(id, 76, 320, 568, 648),
      ...repeat(id, "countdown", 3, 60, 1024, 24, 38, "x", AMBER),
      sponsor(id, 200, 1016, 150, 48),
      ...pass,
    ];
  }
  if (format === "landscape") {
    return [
      ...repeat(id, "sprocket", 10, 18, 14, 16, 68, "y", SPROCKET),
      text(id, "mark", { x: 52, y: 20, width: 220, font: "Oswald", fontSize: 14, color: AMBER, content: "FESTIVAL" }),
      title(id, 52, 48, 560, 32, REEL_INK, "Oswald"),
      ...column(id, LEFT, 52, 116, 26, 14, REEL_MUTED, 250),
      ...column(id, RIGHT, 330, 116, 26, 14, REEL_MUTED, 250),
      { id: `${id}-film-gate`, type: "frame", key: "film-gate", x: 668, y: 16, width: 540, height: 488, color: AMBER, variant: "double", borderWidth: 1, zIndex: 4 },
      artwork(id, 684, 32, 508, 456),
      ...repeat(id, "countdown", 3, 52, 392, 22, 34, "x", AMBER),
      ...stripes(id, "leader", 52, 440, [120, 84, 52], 8, 16, AMBER),
      sponsor(id, 52, 512, 160, 48),
      ...pass,
    ];
  }
  return [
    ...repeat(id, "sprocket", 7, 12, 8, 12, 30, "y", SPROCKET),
    text(id, "mark", { x: 36, y: 10, width: 150, font: "Oswald", fontSize: 12, color: AMBER, content: "FESTIVAL" }),
    title(id, 36, 28, 400, 20, REEL_INK, "Oswald"),
    ...stripes(id, "leader", 460, 12, [64, 44, 28], 6, 12, AMBER),
    ...column(id, LEFT, 36, 64, 18, 12, REEL_MUTED, 176),
    ...column(id, RIGHT, 232, 64, 18, 12, REEL_MUTED, 176),
    { id: `${id}-film-gate`, type: "frame", key: "film-gate", x: 32, y: 152, width: 456, height: 228, color: AMBER, variant: "stroke", borderWidth: 2, zIndex: 4 },
    artwork(id, 44, 164, 432, 204),
    ...repeat(id, "countdown", 3, 508, 160, 14, 20, "x", AMBER),
    sponsor(id, 508, 188, 112, 36),
    ...pass,
  ];
}

function layoutBalcony(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const pass = qrPlate(id, format);
  if (format === "portrait") {
    return [
      shape(id, "curtain-left", { x: 0, y: 0, width: 40, height: canvas.height, color: CURTAIN, zIndex: 1 }),
      shape(id, "curtain-right", { x: 680, y: 0, width: 40, height: 1040, color: CURTAIN, zIndex: 1 }),
      shape(id, "swag", { x: 160, y: 22, width: 400, height: 26, color: VALANCE, variant: "pill", zIndex: 3 }),
      text(id, "mark", { x: 360, y: 64, width: 240, font: "Cinzel", fontSize: 14, color: VALANCE, align: "center", content: "BALCONY" }),
      title(id, 360, 96, 520, 34, BALCONY_INK, "Playfair Display", "center"),
      ...column(id, LEFT, 68, 160, 28, 14, BALCONY_MUTED, 250),
      ...column(id, RIGHT, 354, 160, 28, 14, BALCONY_MUTED, 250),
      artwork(id, 68, 292, 560, 600),
      shape(id, "rail", { x: 56, y: 916, width: 600, height: 14, color: VALANCE, radius: 8, zIndex: 3 }),
      ...repeat(id, "post", 3, 88, 930, 12, 136, "x", VALANCE),
      sponsor(id, 68, 1104, 150, 48),
      ...pass,
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "curtain-left", { x: 0, y: 0, width: 28, height: canvas.height, color: CURTAIN, zIndex: 1 }),
      shape(id, "curtain-right", { x: 1252, y: 0, width: 28, height: canvas.height, color: CURTAIN, zIndex: 1 }),
      shape(id, "swag", { x: 510, y: 16, width: 260, height: 20, color: VALANCE, variant: "pill", zIndex: 3 }),
      text(id, "mark", { x: 640, y: 46, width: 200, font: "Cinzel", fontSize: 14, color: VALANCE, align: "center", content: "BALCONY" }),
      title(id, 640, 74, 560, 32, BALCONY_INK, "Playfair Display", "center"),
      ...column(id, LEFT, 52, 136, 26, 14, BALCONY_MUTED, 240),
      ...column(id, RIGHT, 324, 136, 26, 14, BALCONY_MUTED, 240),
      artwork(id, 56, 268, 940, 236),
      shape(id, "rail", { x: 56, y: 520, width: 940, height: 12, color: VALANCE, radius: 8, zIndex: 3 }),
      ...repeat(id, "post", 3, 72, 532, 10, 108, "x", VALANCE),
      sponsor(id, 56, 612, 150, 48),
      ...pass,
    ];
  }
  return [
    shape(id, "curtain-left", { x: 0, y: 0, width: 16, height: canvas.height, color: CURTAIN, zIndex: 1 }),
    shape(id, "curtain-right", { x: 784, y: 0, width: 16, height: 236, color: CURTAIN, zIndex: 1 }),
    shape(id, "swag", { x: 310, y: 8, width: 180, height: 14, color: VALANCE, variant: "pill", zIndex: 3 }),
    text(id, "mark", { x: 400, y: 26, width: 150, font: "Cinzel", fontSize: 12, color: VALANCE, align: "center", content: "BALCONY" }),
    title(id, 400, 44, 380, 20, BALCONY_INK, "Playfair Display", "center"),
    ...column(id, LEFT, 28, 76, 18, 12, BALCONY_MUTED, 170),
    ...column(id, RIGHT, 214, 76, 18, 12, BALCONY_MUTED, 170),
    shape(id, "rail", { x: 28, y: 152, width: 460, height: 8, color: VALANCE, radius: 6, zIndex: 3 }),
    ...repeat(id, "post", 3, 48, 160, 8, 96, "x", VALANCE),
    artwork(id, 28, 176, 450, 200),
    sponsor(id, 508, 176, 112, 40),
    ...pass,
  ];
}

function layoutMatinee(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const pass = qrPlate(id, format);
  const note = (x: number, y: number, width: number, fontSize: number) =>
    text(id, "note", { x, y, width, font: "Cormorant Garamond", fontSize, color: PROGRAM, content: "Afternoon program" });
  if (format === "portrait") {
    return [
      shape(id, "sunband", { x: 0, y: 0, width: canvas.width, height: 104, color: SUN, zIndex: 1 }),
      text(id, "mark", { x: 40, y: 16, width: 260, font: "Cinzel", fontSize: 14, color: ON_SUN, content: "MATINEE" }),
      title(id, 40, 42, 620, 32, ON_SUN, "Cormorant Garamond"),
      shape(id, "ray-0", { x: 40, y: 116, width: 180, height: 4, color: SUN, zIndex: 2 }),
      shape(id, "ray-1", { x: 40, y: 126, width: 110, height: 4, color: SUN, zIndex: 2 }),
      ...column(id, LEFT, 40, 148, 30, 15, PROGRAM_MUTED, 280, "Cormorant Garamond"),
      ...column(id, RIGHT, 368, 148, 30, 15, PROGRAM_MUTED, 280, "Cormorant Garamond"),
      artwork(id, 40, 292, 640, 560),
      ...repeat(id, "perforation", 15, 40, 888, 10, 42, "x", PERFORATION),
      shape(id, "stub", { x: 0, y: 928, width: canvas.width, height: 352, color: STUB, zIndex: 1 }),
      note(40, 960, 340, 16),
      sponsor(id, 40, 1000, 160, 48),
      ...pass,
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "sunband", { x: 0, y: 0, width: canvas.width, height: 84, color: SUN, zIndex: 1 }),
      text(id, "mark", { x: 32, y: 12, width: 220, font: "Cinzel", fontSize: 14, color: ON_SUN, content: "MATINEE" }),
      title(id, 32, 38, 600, 28, ON_SUN, "Cormorant Garamond"),
      shape(id, "ray-0", { x: 32, y: 96, width: 140, height: 4, color: SUN, zIndex: 2 }),
      shape(id, "ray-1", { x: 32, y: 106, width: 90, height: 4, color: SUN, zIndex: 2 }),
      ...column(id, LEFT, 32, 128, 28, 14, PROGRAM_MUTED, 260, "Cormorant Garamond"),
      ...repeat(id, "perforation", 16, 108, 748, 10, 34, "y", PERFORATION),
      shape(id, "stub", { x: 792, y: 100, width: 488, height: 620, color: STUB, zIndex: 1 }),
      ...column(id, RIGHT, 816, 128, 28, 14, PROGRAM_MUTED, 210, "Cormorant Garamond"),
      note(816, 248, 220, 16),
      artwork(id, 32, 268, 680, 400),
      sponsor(id, 816, 300, 160, 48),
      ...pass,
    ];
  }
  return [
    shape(id, "sunband", { x: 0, y: 0, width: canvas.width, height: 56, color: SUN, zIndex: 1 }),
    text(id, "mark", { x: 16, y: 6, width: 160, font: "Cinzel", fontSize: 12, color: ON_SUN, content: "MATINEE" }),
    title(id, 16, 24, 420, 18, ON_SUN, "Cormorant Garamond"),
    shape(id, "ray-0", { x: 16, y: 62, width: 90, height: 3, color: SUN, zIndex: 2 }),
    shape(id, "ray-1", { x: 16, y: 70, width: 56, height: 3, color: SUN, zIndex: 2 }),
    ...column(id, LEFT, 16, 82, 18, 12, PROGRAM_MUTED, 186, "Cormorant Garamond"),
    ...column(id, RIGHT, 224, 82, 18, 12, PROGRAM_MUTED, 186, "Cormorant Garamond"),
    ...repeat(id, "perforation", 12, 16, 158, 8, 30, "x", PERFORATION),
    artwork(id, 16, 176, 468, 200),
    shape(id, "stub", { x: 504, y: 176, width: 136, height: 64, color: STUB, zIndex: 1 }),
    sponsor(id, 512, 188, 112, 36),
    ...pass,
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "cinema-premiere-marquee": layoutMarquee,
  "cinema-noir-aisle": layoutNoir,
  "cinema-festival-reel": (id, format) => layoutReel(id, format),
  "cinema-balcony": layoutBalcony,
  "cinema-matinee": layoutMatinee,
};

function entry(partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">, mode: "light-on-dark" | "dark-on-light" = "light-on-dark"): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "cinema",
    category: "Cinema",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: mode, minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const nightFields = (surface: string) => BODY.map((blockKey) => ({ blockKey, surface }));

export const CINEMA_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "cinema-premiere-marquee",
    title: "Premiere Marquee",
    description: "A gold premiere canopy, lamp bulbs, and a red-carpet runner under the one-sheet.",
    style: "cinema-marquee",
    tokens: { background: NIGHT, accent: CANOPY, ink: CREAM, muted: NIGHT_MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: CANOPY },
      { blockKey: "title", surface: CANOPY },
      ...nightFields(NIGHT),
    ],
  }),
  entry({
    id: "cinema-noir-aisle",
    title: "Noir Aisle",
    description: "Venetian blinds and a pale aisle beam around a noir still.",
    style: "cinema-noir",
    tokens: { background: VOID, accent: BEAM, ink: SILVER, muted: SMOKE, headingFont: "Cormorant Garamond", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: VOID },
      { blockKey: "title", surface: VOID },
      ...nightFields(VOID),
    ],
  }),
  entry({
    id: "cinema-festival-reel",
    title: "Festival Reel",
    description: "Sprocket holes, a film gate, and a festival leader beside the poster.",
    style: "cinema-reel",
    tokens: { background: LAB, accent: AMBER, ink: REEL_INK, muted: REEL_MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: LAB },
      { blockKey: "title", surface: LAB },
      ...nightFields(LAB),
    ],
  }),
  entry({
    id: "cinema-balcony",
    title: "Balcony",
    description: "Velvet curtains, a valance, and a balcony rail around the screen.",
    style: "cinema-balcony",
    tokens: { background: PLUM, accent: VALANCE, ink: BALCONY_INK, muted: BALCONY_MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: PLUM },
      { blockKey: "title", surface: PLUM },
      ...nightFields(PLUM),
    ],
  }),
  entry({
    id: "cinema-matinee",
    title: "Matinee",
    description: "A sunlit program with a perforated tear-off stub.",
    style: "cinema-matinee",
    tokens: { background: PAPER, accent: SUN, ink: PROGRAM, muted: PROGRAM_MUTED, headingFont: "Cormorant Garamond", bodyFont: "Cormorant Garamond" },
    contrast: [
      { blockKey: "mark", surface: SUN },
      { blockKey: "title", surface: SUN },
      { blockKey: "note", surface: STUB },
      ...nightFields(PAPER),
    ],
  }, "dark-on-light"),
];

export function cinemaBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function cinemaContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "cinema-matinee" && format === "landscape" && RIGHT.includes(blockKey as FieldKey)) return STUB;
  if (id === "cinema-matinee" && format === "landscape" && blockKey === "note") return STUB;
  return null;
}

export const cinemaModule: CollectionModule = {
  collectionId: "cinema",
  templates: CINEMA_TEMPLATES,
  blocks: cinemaBlocks,
  contrastSurface: cinemaContrastSurface,
};
