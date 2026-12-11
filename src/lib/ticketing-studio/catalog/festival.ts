import type { TemplateBlock } from "@/types/template-engine";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

const FIELD = "#0f2419";
const SUN = "#f6c445";
const ON_SUN = "#1a1408";
const MEADOW = "#f4f7ef";
const SAGE = "#c9dcc0";

const NIGHT = "#120a16";
const AMBER = "#ffb347";
const LANTERN_INK = "#fff6ea";
const LANTERN_MUTED = "#f0d0b4";
const CORD = "#5c3a28";

const STAGE = "#090b10";
const CANOPY = "#ff6a2a";
const ON_CANOPY = "#1a0904";
const STAGE_INK = "#f7f4f1";
const STAGE_MUTED = "#e4d2c6";
const DECK = "#14110f";
const STACK = "#2a211c";

const MIDWAY = "#141833";
const PINK = "#ff4d6d";
const YELLOW = "#ffe14a";
const ARCH = "#ff8fa3";
const WHEEL = "#ffd23f";
const ON_WHEEL = "#1a1208";
const BOOTH = "#fff8ef";
const ON_BOOTH = "#1c140c";
const MIDWAY_INK = "#f4f2ff";

const DUSK = "#1a0b18";
const SKY = "#3d1860";
const EMBER = "#ff8a3d";
const ON_EMBER = "#1a0c06";
const GROUND = "#100810";
const GLOW = "#ffd0a8";
const AFTER_INK = "#fff4ea";
const AFTER_MUTED = "#f0cfc4";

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
type SurfaceMap = Record<string, string>;

const BODY: FieldKey[] = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"];

function text(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "text", key, font: "Nunito", fontSize: 14, align: "left", zIndex: 6, ...values };
}

function locked(id: string, key: FieldKey, x: number, y: number, fontSize: number, color: string, width: number, font = "Nunito"): TemplateBlock {
  const field = FIELD_DEFS.find((item) => item[0] === key);
  if (!field) throw new Error(`Unknown ticket field ${key}`);
  return text(id, key, { x, y, font, fontSize, color, width, content: `${field[2]}  ${field[1]}`, variable: field[1], locked: true });
}

function column(id: string, keys: readonly FieldKey[], x: number, y: number, step: number, fontSize: number, color: string, width: number, font = "Nunito"): TemplateBlock[] {
  return keys.map((key, index) => locked(id, key, x, y + index * step, fontSize, color, width, font));
}

function title(id: string, x: number, y: number, width: number, fontSize: number, color: string, font: string, align: "left" | "center" = "left"): TemplateBlock {
  return text(id, "title", { x, y, width, fontSize, color, font, align, content: "{{event_title}}", variable: "{{event_title}}", locked: true });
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
  return { id: `${id}-${key}`, type: "pattern_overlay", key, variant: "fill", opacity: 1, zIndex: 1, ...values };
}

function arch(id: string, x: number, y: number, width: number, height: number, radius: number): TemplateBlock {
  return { id: `${id}-arch`, type: "frame", key: "arch", x, y, width, height, color: ARCH, variant: "stroke", borderWidth: 3, radius, zIndex: 4 };
}

function paint(surface: string, keys: readonly string[]): SurfaceMap {
  return Object.fromEntries(keys.map((key) => [key, surface]));
}

function merge(...maps: SurfaceMap[]): SurfaceMap {
  return Object.assign({}, ...maps);
}

function layoutSolstice(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "sun", { x: 288, y: 32, width: 144, height: 144, color: SUN, variant: "circle", zIndex: 4 }),
      text(id, "monogram", { x: 360, y: 88, width: 72, font: "Fraunces", fontSize: 20, color: ON_SUN, align: "center", content: "SUN" }),
      shape(id, "ray-0", { x: 64, y: 96, width: 200, height: 6, color: SUN, radius: 3, zIndex: 2 }),
      shape(id, "ray-1", { x: 456, y: 96, width: 200, height: 6, color: SUN, radius: 3, zIndex: 2 }),
      shape(id, "ray-2", { x: 332, y: 8, width: 56, height: 8, color: SUN, radius: 4, zIndex: 2 }),
      text(id, "mark", { x: 360, y: 196, width: 420, font: "Libre Baskerville", fontSize: 14, color: SUN, align: "center", content: "SOLSTICE FIELD" }),
      title(id, 360, 220, 600, 34, MEADOW, "Fraunces", "center"),
      ...column(id, ["holder", "venue", "date", "gate"], 48, 292, 30, 15, SAGE, 280),
      ...column(id, ["section", "row", "seat", "class"], 380, 292, 30, 15, SAGE, 280),
      text(id, "note", { x: 48, y: 420, width: 520, font: "Fraunces", fontSize: 16, color: MEADOW, content: "Dawn gates open with the field" }),
      artwork(id, 48, 456, 624, 488),
      sponsor(id, 48, 964, 160, 52),
      shape(id, "horizon", { x: 0, y: 1040, width: canvas.width, height: canvas.height - 1040, color: "#163528", zIndex: 2 }),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "sun", { x: 36, y: 28, width: 96, height: 96, color: SUN, variant: "circle", zIndex: 4 }),
      text(id, "monogram", { x: 84, y: 64, width: 48, font: "Fraunces", fontSize: 18, color: ON_SUN, align: "center", content: "SUN" }),
      text(id, "mark", { x: 156, y: 32, width: 240, font: "Libre Baskerville", fontSize: 14, color: SUN, content: "SOLSTICE FIELD" }),
      shape(id, "ray-2", { x: 420, y: 36, width: 180, height: 6, color: SUN, radius: 3, zIndex: 2 }),
      title(id, 156, 60, 440, 30, MEADOW, "Fraunces"),
      shape(id, "ray-0", { x: 156, y: 112, width: 160, height: 5, color: SUN, radius: 3, zIndex: 2 }),
      shape(id, "ray-1", { x: 36, y: 136, width: 120, height: 5, color: SUN, radius: 3, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate"], 36, 160, 28, 14, SAGE, 240),
      ...column(id, ["section", "row", "seat", "class"], 300, 160, 28, 14, SAGE, 240),
      text(id, "note", { x: 36, y: 288, width: 500, font: "Fraunces", fontSize: 16, color: MEADOW, content: "Dawn gates open with the field" }),
      artwork(id, 640, 28, 600, 480),
      shape(id, "horizon", { x: 0, y: 560, width: 620, height: 160, color: "#163528", zIndex: 2 }),
      sponsor(id, 36, 616, 170, 56),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "sun", { x: 16, y: 12, width: 52, height: 52, color: SUN, variant: "circle", zIndex: 4 }),
    text(id, "monogram", { x: 42, y: 28, width: 36, font: "Fraunces", fontSize: 12, color: ON_SUN, align: "center", content: "SUN" }),
    text(id, "mark", { x: 80, y: 12, width: 200, font: "Libre Baskerville", fontSize: 12, color: SUN, content: "SOLSTICE FIELD" }),
    title(id, 80, 32, 380, 18, MEADOW, "Fraunces"),
    shape(id, "ray-0", { x: 480, y: 16, width: 140, height: 5, color: SUN, radius: 3, zIndex: 2 }),
    shape(id, "ray-1", { x: 480, y: 36, width: 100, height: 5, color: SUN, radius: 3, zIndex: 2 }),
    ...column(id, ["holder", "venue", "date", "gate"], 16, 74, 18, 12, SAGE, 180),
    ...column(id, ["section", "row", "seat", "class"], 210, 74, 18, 12, SAGE, 180),
    shape(id, "ray-2", { x: 16, y: 146, width: 200, height: 4, color: SUN, radius: 2, zIndex: 2 }),
    text(id, "note", { x: 410, y: 74, width: 200, font: "Fraunces", fontSize: 12, color: MEADOW, content: "Dawn gates open with the field" }),
    artwork(id, 16, 160, 500, 188),
    sponsor(id, 530, 160, 110, 40),
    shape(id, "horizon", { x: 0, y: 356, width: 640, height: canvas.height - 356, color: "#163528", zIndex: 2 }),
    ...qrPlate(id, 668, 264, 112, 8),
  ];
}

function layoutLantern(id: string, format: TicketFormatId, _canvas: Canvas): TemplateBlock[] {
  const lantern = (index: number, x: number, y: number, size: number) =>
    shape(id, `lantern-${index}`, { x, y, width: size, height: size, color: AMBER, variant: "circle", zIndex: 4 });
  if (format === "portrait") {
    return [
      shape(id, "cord", { x: 54, y: 40, width: 8, height: 300, color: CORD, radius: 4, zIndex: 2 }),
      lantern(0, 38, 48, 40),
      lantern(1, 38, 132, 40),
      lantern(2, 38, 216, 40),
      lantern(3, 38, 300, 40),
      text(id, "mark", { x: 108, y: 40, width: 260, font: "Yeseva One", fontSize: 13, color: AMBER, content: "LANTERN MILE" }),
      title(id, 108, 64, 560, 34, LANTERN_INK, "Yeseva One"),
      ...column(id, ["holder", "venue", "date", "gate"], 108, 124, 30, 14, LANTERN_MUTED, 250),
      ...column(id, ["section", "row", "seat", "class"], 390, 124, 30, 14, LANTERN_MUTED, 250),
      text(id, "note", { x: 108, y: 260, width: 480, font: "Yeseva One", fontSize: 16, color: LANTERN_INK, content: "Follow the paper lanterns" }),
      artwork(id, 48, 372, 624, 600),
      sponsor(id, 48, 996, 160, 52),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "cord", { x: 36, y: 40, width: 520, height: 8, color: CORD, radius: 4, zIndex: 2 }),
      lantern(0, 48, 20, 44),
      lantern(1, 160, 20, 44),
      lantern(2, 272, 20, 44),
      lantern(3, 384, 20, 44),
      text(id, "mark", { x: 36, y: 84, width: 240, font: "Yeseva One", fontSize: 13, color: AMBER, content: "LANTERN MILE" }),
      title(id, 36, 108, 520, 30, LANTERN_INK, "Yeseva One"),
      ...column(id, ["holder", "venue", "date", "gate"], 36, 164, 26, 14, LANTERN_MUTED, 230),
      ...column(id, ["section", "row", "seat", "class"], 290, 164, 26, 14, LANTERN_MUTED, 230),
      text(id, "note", { x: 36, y: 284, width: 480, font: "Yeseva One", fontSize: 15, color: LANTERN_INK, content: "Follow the paper lanterns" }),
      artwork(id, 620, 28, 400, 470),
      sponsor(id, 36, 616, 160, 56),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "cord", { x: 16, y: 22, width: 300, height: 6, color: CORD, radius: 3, zIndex: 2 }),
    lantern(0, 16, 12, 24),
    lantern(1, 72, 12, 24),
    lantern(2, 128, 12, 24),
    lantern(3, 184, 12, 24),
    text(id, "mark", { x: 220, y: 10, width: 180, font: "Yeseva One", fontSize: 12, color: AMBER, content: "LANTERN MILE" }),
    title(id, 220, 28, 340, 18, LANTERN_INK, "Yeseva One"),
    ...column(id, ["holder", "venue", "date", "gate"], 16, 64, 18, 12, LANTERN_MUTED, 160),
    ...column(id, ["section", "row", "seat", "class"], 188, 64, 18, 12, LANTERN_MUTED, 160),
    text(id, "note", { x: 380, y: 64, width: 240, font: "Yeseva One", fontSize: 12, color: LANTERN_INK, content: "Follow the paper lanterns" }),
    artwork(id, 16, 148, 500, 210),
    sponsor(id, 530, 148, 110, 40),
    ...qrPlate(id, 668, 264, 112, 8),
  ];
}

function layoutStage(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 188, color: CANOPY }),
      text(id, "mark", { x: 36, y: 24, width: 240, font: "Bebas Neue", fontSize: 16, color: ON_CANOPY, content: "MAIN STAGE" }),
      locked(id, "class", 36, 52, 26, ON_CANOPY, 500, "Bebas Neue"),
      locked(id, "holder", 36, 104, 16, ON_CANOPY, 500, "Inter"),
      title(id, 36, 212, 640, 34, STAGE_INK, "Bebas Neue"),
      ...column(id, ["venue", "date"], 36, 272, 30, 15, STAGE_MUTED, 420, "Inter"),
      artwork(id, 36, 344, 648, 630),
      shape(id, "stack-left", { x: 0, y: 344, width: 24, height: 630, color: STACK, zIndex: 2 }),
      shape(id, "stack-right", { x: canvas.width - 24, y: 344, width: 24, height: 630, color: STACK, zIndex: 2 }),
      shape(id, "deck", { x: 0, y: 1000, width: canvas.width, height: canvas.height - 1000, color: DECK, zIndex: 2 }),
      ...column(id, ["gate", "section"], 36, 1024, 30, 15, STAGE_INK, 200, "Inter"),
      ...column(id, ["row", "seat"], 280, 1024, 30, 15, STAGE_INK, 190, "Inter"),
      sponsor(id, 36, 1156, 150, 48),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 128, color: CANOPY }),
      text(id, "mark", { x: 32, y: 16, width: 200, font: "Bebas Neue", fontSize: 14, color: ON_CANOPY, content: "MAIN STAGE" }),
      title(id, 32, 40, 780, 32, ON_CANOPY, "Bebas Neue"),
      locked(id, "class", 32, 86, 18, ON_CANOPY, 280, "Bebas Neue"),
      locked(id, "holder", 340, 88, 16, ON_CANOPY, 420, "Inter"),
      ...column(id, ["venue", "date", "gate"], 32, 152, 28, 14, STAGE_MUTED, 280, "Inter"),
      artwork(id, 460, 152, 540, 360),
      shape(id, "stack-left", { x: 0, y: 152, width: 20, height: 360, color: STACK, zIndex: 2 }),
      shape(id, "stack-right", { x: 1016, y: 152, width: 28, height: 360, color: STACK, zIndex: 2 }),
      shape(id, "deck", { x: 0, y: 536, width: 1048, height: canvas.height - 536, color: DECK, zIndex: 2 }),
      ...column(id, ["section", "row", "seat"], 32, 564, 30, 14, STAGE_INK, 220, "Inter"),
      sponsor(id, 360, 572, 160, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "canopy", { x: 0, y: 0, width: canvas.width, height: 64, color: CANOPY }),
    text(id, "mark", { x: 16, y: 8, width: 120, font: "Bebas Neue", fontSize: 14, color: ON_CANOPY, content: "MAIN STAGE" }),
    locked(id, "class", 150, 8, 16, ON_CANOPY, 250, "Bebas Neue"),
    locked(id, "holder", 16, 34, 13, ON_CANOPY, 420, "Inter"),
    title(id, 16, 76, 460, 18, STAGE_INK, "Bebas Neue"),
    ...column(id, ["venue", "date", "gate"], 16, 108, 18, 12, STAGE_MUTED, 200, "Inter"),
    artwork(id, 16, 170, 450, 200),
    shape(id, "stack-left", { x: 0, y: 170, width: 12, height: 200, color: STACK, zIndex: 2 }),
    shape(id, "stack-right", { x: 470, y: 170, width: 24, height: 100, color: STACK, zIndex: 2 }),
    shape(id, "deck", { x: 508, y: 76, width: 276, height: 168, color: DECK, zIndex: 2 }),
    ...column(id, ["section", "row", "seat"], 524, 92, 22, 12, STAGE_INK, 140, "Inter"),
    sponsor(id, 524, 168, 110, 36),
    ...qrPlate(id, 668, 264, 112, 8),
  ];
}

function stripes(id: string, x: number, y: number, width: number, height: number, gap: number): TemplateBlock[] {
  return [PINK, YELLOW, PINK].map((color, index) =>
    shape(id, `stripe-${index}`, { x, y: y + index * (height + gap), width, height, color, zIndex: 2 }),
  );
}

function layoutCarnival(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      arch(id, 24, 24, 672, 340, 170),
      ...stripes(id, 48, 40, 624, 14, 4),
      shape(id, "wheel", { x: 292, y: 112, width: 136, height: 136, color: WHEEL, variant: "circle", zIndex: 5 }),
      text(id, "monogram", { x: 360, y: 168, width: 80, font: "Abril Fatface", fontSize: 18, color: ON_WHEEL, align: "center", content: "MID" }),
      text(id, "mark", { x: 48, y: 268, width: 280, font: "Oswald", fontSize: 14, color: ARCH, content: "CARNIVAL GATE" }),
      title(id, 48, 292, 620, 32, MIDWAY_INK, "Abril Fatface"),
      shape(id, "booth", { x: 36, y: 388, width: 300, height: 640, color: BOOTH, radius: 8, zIndex: 2 }),
      ...column(id, BODY, 52, 420, 32, 14, ON_BOOTH, 260),
      sponsor(id, 52, 940, 160, 48),
      artwork(id, 364, 388, 316, 640),
      text(id, "note", { x: 48, y: 1056, width: 420, font: "Abril Fatface", fontSize: 16, color: MIDWAY_INK, content: "Step through the midway" }),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "booth", { x: 0, y: 0, width: 400, height: canvas.height, color: BOOTH, zIndex: 2 }),
      text(id, "mark", { x: 28, y: 24, width: 340, font: "Oswald", fontSize: 14, color: ON_BOOTH, content: "CARNIVAL GATE" }),
      title(id, 28, 52, 340, 28, ON_BOOTH, "Abril Fatface"),
      ...column(id, BODY, 28, 112, 26, 14, ON_BOOTH, 340),
      sponsor(id, 28, 340, 180, 48),
      ...qrPlate(id, 40, 528, 140, 12),
      ...stripes(id, 424, 24, 820, 16, 4),
      arch(id, 424, 104, 820, 460, 28),
      shape(id, "wheel", { x: 1148, y: 108, width: 100, height: 100, color: WHEEL, variant: "circle", zIndex: 5 }),
      text(id, "monogram", { x: 1198, y: 150, width: 60, font: "Abril Fatface", fontSize: 16, color: ON_WHEEL, align: "center", content: "MID" }),
      artwork(id, 448, 128, 660, 412),
      text(id, "note", { x: 448, y: 600, width: 480, font: "Abril Fatface", fontSize: 15, color: MIDWAY_INK, content: "Step through the midway" }),
    ];
  }
  return [
    ...stripes(id, 0, 0, canvas.width, 10, 2),
    shape(id, "booth", { x: 0, y: 40, width: canvas.width, height: 128, color: BOOTH, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 48, width: 160, font: "Oswald", fontSize: 12, color: ON_BOOTH, content: "CARNIVAL GATE" }),
    title(id, 180, 46, 400, 16, ON_BOOTH, "Abril Fatface"),
    shape(id, "wheel", { x: 648, y: 46, width: 72, height: 72, color: WHEEL, variant: "circle", zIndex: 5 }),
    text(id, "monogram", { x: 684, y: 70, width: 40, font: "Abril Fatface", fontSize: 12, color: ON_WHEEL, align: "center", content: "MID" }),
    ...column(id, ["holder", "venue", "date", "gate"], 16, 76, 18, 12, ON_BOOTH, 200),
    ...column(id, ["section", "row", "seat", "class"], 240, 76, 18, 12, ON_BOOTH, 200),
    arch(id, 12, 180, 500, 196, 18),
    artwork(id, 16, 184, 490, 186),
    sponsor(id, 520, 184, 120, 40),
    text(id, "note", { x: 520, y: 232, width: 120, font: "Abril Fatface", fontSize: 12, color: MIDWAY_INK, content: "Step through the midway" }),
    ...qrPlate(id, 668, 264, 112, 8),
  ];
}

function layoutAfterglow(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 200, color: SKY }),
      text(id, "mark", { x: 40, y: 28, width: 260, font: "Fraunces", fontSize: 14, color: GLOW, content: "AFTERGLOW" }),
      title(id, 40, 54, 620, 36, AFTER_INK, "Fraunces"),
      text(id, "note", { x: 40, y: 112, width: 500, font: "Outfit", fontSize: 16, color: AFTER_INK, content: "Stay for the last color" }),
      shape(id, "ember", { x: 0, y: 200, width: canvas.width, height: 92, color: EMBER }),
      locked(id, "holder", 40, 216, 18, ON_EMBER, 420, "Outfit"),
      locked(id, "class", 40, 248, 15, ON_EMBER, 320, "Outfit"),
      ...column(id, ["venue", "date", "gate"], 40, 316, 30, 15, AFTER_MUTED, 280, "Outfit"),
      artwork(id, 40, 428, 640, 540),
      shape(id, "ground", { x: 0, y: 1000, width: canvas.width, height: canvas.height - 1000, color: GROUND, zIndex: 2 }),
      ...column(id, ["section", "row"], 40, 1024, 32, 15, AFTER_INK, 210, "Outfit"),
      locked(id, "seat", 280, 1024, 15, AFTER_INK, 180, "Outfit"),
      sponsor(id, 40, 1152, 150, 48),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: 500, height: canvas.height, color: SKY }),
      text(id, "mark", { x: 32, y: 28, width: 300, font: "Fraunces", fontSize: 14, color: GLOW, content: "AFTERGLOW" }),
      title(id, 32, 52, 430, 32, AFTER_INK, "Fraunces"),
      text(id, "note", { x: 32, y: 104, width: 430, font: "Outfit", fontSize: 15, color: AFTER_INK, content: "Stay for the last color" }),
      ...column(id, ["holder", "venue", "date", "gate"], 32, 156, 28, 14, AFTER_INK, 200, "Outfit"),
      ...column(id, ["section", "row", "seat", "class"], 250, 156, 28, 14, AFTER_INK, 200, "Outfit"),
      shape(id, "ember", { x: 500, y: 0, width: 28, height: canvas.height, color: EMBER, zIndex: 2 }),
      artwork(id, 552, 28, 460, 460),
      shape(id, "ground", { x: 552, y: 508, width: 500, height: canvas.height - 508, color: GROUND, zIndex: 2 }),
      sponsor(id, 572, 536, 160, 48),
      ...qrPlate(id, 1096, 540, 140, 12),
    ];
  }
  return [
    shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 72, color: SKY }),
    text(id, "mark", { x: 16, y: 10, width: 150, font: "Fraunces", fontSize: 12, color: GLOW, content: "AFTERGLOW" }),
    title(id, 184, 8, 420, 20, AFTER_INK, "Fraunces"),
    text(id, "note", { x: 184, y: 36, width: 400, font: "Outfit", fontSize: 13, color: AFTER_INK, content: "Stay for the last color" }),
    shape(id, "ember", { x: 0, y: 72, width: canvas.width, height: 42, color: EMBER }),
    locked(id, "holder", 16, 82, 14, ON_EMBER, 340, "Outfit"),
    locked(id, "class", 390, 82, 14, ON_EMBER, 250, "Outfit"),
    ...column(id, ["venue", "date", "gate"], 16, 126, 18, 12, AFTER_MUTED, 170, "Outfit"),
    ...column(id, ["section", "row", "seat"], 200, 126, 18, 12, AFTER_MUTED, 170, "Outfit"),
    artwork(id, 16, 188, 490, 164),
    shape(id, "ground", { x: 0, y: 356, width: 640, height: canvas.height - 356, color: GROUND, zIndex: 2 }),
    sponsor(id, 520, 188, 120, 36),
    ...qrPlate(id, 668, 264, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "festival-solstice-field": layoutSolstice,
  "festival-lantern-mile": layoutLantern,
  "festival-main-stage": layoutStage,
  "festival-carnival-gate": layoutCarnival,
  "festival-afterglow": layoutAfterglow,
};

const solsticeText = merge(paint(FIELD, ["mark", "title", "note", ...BODY]), paint(SUN, ["monogram"]));
const lanternText = paint(NIGHT, ["mark", "title", "note", ...BODY]);

const stagePortrait = merge(
  paint(CANOPY, ["mark", "class", "holder"]),
  paint(STAGE, ["title", "venue", "date"]),
  paint(DECK, ["gate", "section", "row", "seat"]),
);
const stageLandscape = merge(
  paint(CANOPY, ["mark", "title", "class", "holder"]),
  paint(STAGE, ["venue", "date", "gate"]),
  paint(DECK, ["section", "row", "seat"]),
);
const stageCompact = merge(
  paint(CANOPY, ["mark", "class", "holder"]),
  paint(STAGE, ["title", "venue", "date", "gate"]),
  paint(DECK, ["section", "row", "seat"]),
);

const carnivalPortrait = merge(paint(WHEEL, ["monogram"]), paint(MIDWAY, ["mark", "title", "note"]), paint(BOOTH, BODY));
const carnivalBooth = merge(paint(WHEEL, ["monogram"]), paint(BOOTH, ["mark", "title", ...BODY]), paint(MIDWAY, ["note"]));

const afterPortrait = merge(
  paint(SKY, ["mark", "title", "note"]),
  paint(EMBER, ["holder", "class"]),
  paint(DUSK, ["venue", "date", "gate"]),
  paint(GROUND, ["section", "row", "seat"]),
);
const afterLandscape = paint(SKY, ["mark", "title", "note", ...BODY]);
const afterCompact = merge(
  paint(SKY, ["mark", "title", "note"]),
  paint(EMBER, ["holder", "class"]),
  paint(DUSK, ["venue", "date", "gate", "section", "row", "seat"]),
);

const SURFACES: Record<string, Record<TicketFormatId, SurfaceMap>> = {
  "festival-solstice-field": { portrait: solsticeText, landscape: solsticeText, compact: solsticeText },
  "festival-lantern-mile": { portrait: lanternText, landscape: lanternText, compact: lanternText },
  "festival-main-stage": { portrait: stagePortrait, landscape: stageLandscape, compact: stageCompact },
  "festival-carnival-gate": { portrait: carnivalPortrait, landscape: carnivalBooth, compact: carnivalBooth },
  "festival-afterglow": { portrait: afterPortrait, landscape: afterLandscape, compact: afterCompact },
};

function checks(map: SurfaceMap): PremiumTemplate["contrast"] {
  return Object.entries(map).map(([blockKey, surface]) => ({ blockKey, surface }));
}

function entry(partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "festival",
    category: "Festival",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

export const FESTIVAL_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "festival-solstice-field",
    title: "Solstice Field",
    description: "A sunrise disc over a meadow horizon, with the photograph lying in the grass.",
    style: "festival-field",
    tokens: { background: FIELD, accent: SUN, ink: MEADOW, muted: SAGE, headingFont: "Fraunces", bodyFont: "Nunito" },
    contrast: checks(solsticeText),
  }),
  entry({
    id: "festival-lantern-mile",
    title: "Lantern Mile",
    description: "A cord of paper lanterns leads along the path to the credential.",
    style: "festival-lantern",
    tokens: { background: NIGHT, accent: AMBER, ink: LANTERN_INK, muted: LANTERN_MUTED, headingFont: "Yeseva One", bodyFont: "Nunito" },
    contrast: checks(lanternText),
  }),
  entry({
    id: "festival-main-stage",
    title: "Main Stage",
    description: "An orange canopy, speaker stacks, and a deck for the gate line.",
    style: "festival-stage",
    tokens: { background: STAGE, accent: CANOPY, ink: STAGE_INK, muted: STAGE_MUTED, headingFont: "Bebas Neue", bodyFont: "Inter" },
    contrast: checks(stagePortrait),
  }),
  entry({
    id: "festival-carnival-gate",
    title: "Carnival Gate",
    description: "A striped midway arch, a ferris wheel, and a ticket-booth window.",
    style: "festival-gate",
    tokens: { background: MIDWAY, accent: PINK, ink: MIDWAY_INK, muted: ON_BOOTH, headingFont: "Abril Fatface", bodyFont: "Nunito" },
    contrast: checks(carnivalPortrait),
  }),
  entry({
    id: "festival-afterglow",
    title: "Afterglow",
    description: "Sunset strata: a violet sky, an ember band, and a dark ground.",
    style: "festival-afterglow",
    tokens: { background: DUSK, accent: EMBER, ink: AFTER_INK, muted: AFTER_MUTED, headingFont: "Fraunces", bodyFont: "Outfit" },
    contrast: checks(afterPortrait),
  }),
];

export function festivalBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function festivalContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  const surface = SURFACES[id]?.[format]?.[blockKey];
  const published = SURFACES[id]?.portrait?.[blockKey];
  if (!surface || surface === published) return null;
  return surface;
}

export const festivalModule: CollectionModule = {
  collectionId: "festival",
  templates: FESTIVAL_TEMPLATES,
  blocks: festivalBlocks,
  contrastSurface: festivalContrastSurface,
};
