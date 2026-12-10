import type { TemplateBlock } from "@/types/template-engine";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

const NIGHT = "#100e0b";
const INK = "#f7f3ea";
const MUTED = "#e4d8c4";
const GOLD = "#e8c97a";
const ON_GOLD = "#1a140b";
const IVORY = "#f6f0e6";
const IVORY_INK = "#1c140e";
const IVORY_MUTED = "#4a3f34";
const BRONZE = "#6e5124";
const PLATE = "#fffdf8";
const PANEL = "#2a211b";
const FOOTER = "#161820";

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

function text(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; color: string }): TemplateBlock {
  return {
    id: `${id}-${key}`,
    type: "text",
    key,
    font: "Inter",
    fontSize: 14,
    align: "left",
    zIndex: 6,
    ...values,
  };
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
    zIndex: 6,
  });
}

const BODY: FieldKey[] = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"];

function layoutCrest(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] {
  const gold = GOLD;
  if (format === "portrait") {
    return [
      { id: `${id}-corners`, type: "frame", key: "corners", x: 28, y: 28, width: canvas.width - 56, height: canvas.height - 56, color: gold, variant: "corners", borderWidth: 2, zIndex: 4 },
      { id: `${id}-double`, type: "frame", key: "double-frame", x: 44, y: 44, width: canvas.width - 88, height: canvas.height - 88, color: gold, variant: "double", borderWidth: 1, radius: 2, zIndex: 4 },
      { id: `${id}-seal`, type: "pattern_overlay", key: "seal", x: 324, y: 64, width: 72, height: 72, color: gold, variant: "circle", opacity: 1, zIndex: 5 },
      text(id, "monogram", { x: 360, y: 86, width: 48, font: "Cinzel", fontSize: 18, color: ON_GOLD, align: "center", content: "CE" }),
      text(id, "mark", { x: 360, y: 156, width: 420, font: "Cinzel", fontSize: 13, color: gold, align: "center", content: "CELEVENTIC ELITE" }),
      title(id, 360, 186, 560, 36, INK, "Playfair Display", "center"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 300, y: 242, width: 120, height: 2, color: gold, zIndex: 5 },
      ...column(id, ["holder"], 360, 262, 0, 16, INK, 480).map((block) => ({ ...block, align: "center" as const })),
      ...column(id, ["venue", "date", "gate", "section"], 56, 312, 34, 15, MUTED, 280),
      ...column(id, ["row", "seat", "class"], 380, 312, 34, 15, MUTED, 280),
      artwork(id, 56, 470, 608, 500),
      sponsor(id, 56, 990, 140, 52),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      { id: `${id}-corners`, type: "frame", key: "corners", x: 20, y: 20, width: canvas.width - 40, height: canvas.height - 40, color: gold, variant: "corners", borderWidth: 2, zIndex: 4 },
      { id: `${id}-seal`, type: "pattern_overlay", key: "seal", x: 48, y: 40, width: 64, height: 64, color: gold, variant: "circle", opacity: 1, zIndex: 5 },
      text(id, "monogram", { x: 80, y: 58, width: 44, font: "Cinzel", fontSize: 16, color: ON_GOLD, align: "center", content: "CE" }),
      text(id, "mark", { x: 132, y: 52, width: 360, font: "Cinzel", fontSize: 13, color: gold, content: "CELEVENTIC ELITE" }),
      title(id, 48, 124, 620, 32, INK, "Playfair Display"),
      ...column(id, ["holder", "venue", "date", "gate"], 48, 184, 30, 15, MUTED, 280),
      ...column(id, ["section", "row", "seat", "class"], 340, 184, 30, 15, MUTED, 280),
      artwork(id, 680, 40, 520, 470),
      sponsor(id, 48, 620, 150, 52),
      ...qrPlate(id, 1088, 540, 140, 12),
    ];
  }
  return [
    { id: `${id}-corners`, type: "frame", key: "corners", x: 12, y: 12, width: canvas.width - 24, height: canvas.height - 24, color: gold, variant: "corners", borderWidth: 2, zIndex: 4 },
    { id: `${id}-seal`, type: "pattern_overlay", key: "seal", x: 20, y: 20, width: 40, height: 40, color: gold, variant: "circle", opacity: 1, zIndex: 5 },
    text(id, "monogram", { x: 40, y: 30, width: 32, font: "Cinzel", fontSize: 12, color: ON_GOLD, align: "center", content: "CE" }),
    text(id, "mark", { x: 72, y: 18, width: 280, font: "Cinzel", fontSize: 12, color: gold, content: "CELEVENTIC ELITE" }),
    title(id, 72, 38, 420, 20, INK, "Playfair Display"),
    ...column(id, ["holder", "venue", "date", "gate"], 20, 78, 18, 12, MUTED, 250),
    ...column(id, ["section", "row", "seat", "class"], 280, 78, 18, 12, MUTED, 250),
    artwork(id, 20, 168, 500, 200),
    sponsor(id, 536, 176, 100, 40),
    ...qrPlate(id, 664, 264, 112, 8),
  ];
}

function layoutRail(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] {
  if (format === "portrait") {
    return [
      { id: `${id}-rail`, type: "pattern_overlay", key: "rail", x: 0, y: 0, width: 92, height: canvas.height, color: GOLD, variant: "fill", opacity: 1, zIndex: 1 },
      text(id, "mark", { x: 46, y: 36, width: 72, font: "Cinzel", fontSize: 13, color: ON_GOLD, align: "center", content: "ELITE" }),
      title(id, 116, 40, 560, 34, INK, "Cinzel"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 116, y: 96, width: 72, height: 3, color: GOLD, zIndex: 5 },
      ...column(id, BODY, 116, 120, 32, 15, MUTED, 400),
      artwork(id, 116, 400, 560, 520),
      sponsor(id, 116, 940, 140, 52),
      ...qrPlate(id, 524, 1092, 152, 12),
    ];
  }
  if (format === "landscape") {
    return [
      { id: `${id}-rail`, type: "pattern_overlay", key: "rail", x: 0, y: 0, width: 340, height: canvas.height, color: GOLD, variant: "fill", opacity: 1, zIndex: 1 },
      text(id, "mark", { x: 170, y: 28, width: 200, font: "Cinzel", fontSize: 14, color: ON_GOLD, align: "center", content: "ELITE" }),
      ...column(id, BODY, 28, 72, 28, 14, ON_GOLD, 280),
      sponsor(id, 28, 320, 150, 48),
      title(id, 380, 36, 840, 34, INK, "Cinzel"),
      artwork(id, 380, 120, 840, 450),
      ...qrPlate(id, 36, 536, 140, 10),
    ];
  }
  return [
    { id: `${id}-rail`, type: "pattern_overlay", key: "rail", x: 0, y: 0, width: canvas.width, height: 56, color: GOLD, variant: "fill", opacity: 1, zIndex: 1 },
    text(id, "mark", { x: 16, y: 8, width: 80, font: "Cinzel", fontSize: 12, color: ON_GOLD, content: "ELITE" }),
    title(id, 110, 14, 500, 20, ON_GOLD, "Cinzel"),
    ...column(id, ["holder", "venue", "date", "gate"], 16, 72, 18, 12, MUTED, 250),
    ...column(id, ["section", "row", "seat", "class"], 290, 72, 18, 12, MUTED, 240),
    artwork(id, 16, 156, 500, 210),
    sponsor(id, 530, 164, 110, 40),
    ...qrPlate(id, 660, 260, 112, 8),
  ];
}

function layoutSalon(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] {
  if (format === "portrait") {
    return [
      { id: `${id}-double`, type: "frame", key: "double-frame", x: 18, y: 18, width: canvas.width - 36, height: canvas.height - 36, color: BRONZE, variant: "double", borderWidth: 1, radius: 0, zIndex: 4 },
      text(id, "mark", { x: 48, y: 44, width: 280, font: "Cinzel", fontSize: 13, color: BRONZE, content: "SALON" }),
      title(id, 48, 72, 300, 40, IVORY_INK, "Cormorant Garamond"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 48, y: 132, width: 56, height: 1, color: BRONZE, zIndex: 5 },
      ...column(id, BODY, 48, 160, 32, 14, IVORY_MUTED, 280, "Cormorant Garamond"),
      sponsor(id, 48, 440, 160, 48),
      { id: `${id}-mat`, type: "frame", key: "mat", x: 372, y: 160, width: 300, height: 1040, color: BRONZE, variant: "stroke", borderWidth: 1, radius: 2, zIndex: 4 },
      artwork(id, 388, 176, 268, 1008),
      text(id, "note", { x: 48, y: 980, width: 280, font: "Cormorant Garamond", fontSize: 16, color: IVORY_INK, content: "Admit one guest" }),
      ...qrPlate(id, 48, 1060, 150, 10),
    ];
  }
  if (format === "landscape") {
    return [
      { id: `${id}-double`, type: "frame", key: "double-frame", x: 16, y: 16, width: canvas.width - 32, height: canvas.height - 32, color: BRONZE, variant: "double", borderWidth: 1, radius: 0, zIndex: 4 },
      text(id, "mark", { x: 40, y: 36, width: 240, font: "Cinzel", fontSize: 13, color: BRONZE, content: "SALON" }),
      title(id, 40, 64, 680, 36, IVORY_INK, "Cormorant Garamond"),
      ...column(id, ["holder", "venue", "date", "gate"], 40, 140, 28, 14, IVORY_MUTED, 300, "Cormorant Garamond"),
      ...column(id, ["section", "row", "seat", "class"], 360, 140, 28, 14, IVORY_MUTED, 300, "Cormorant Garamond"),
      { id: `${id}-mat`, type: "frame", key: "mat", x: 760, y: 36, width: 480, height: 500, color: BRONZE, variant: "stroke", borderWidth: 1, radius: 2, zIndex: 4 },
      artwork(id, 776, 52, 448, 468),
      sponsor(id, 220, 560, 160, 48),
      ...qrPlate(id, 40, 548, 130, 10),
    ];
  }
  return [
    text(id, "mark", { x: 16, y: 14, width: 160, font: "Cinzel", fontSize: 12, color: BRONZE, content: "SALON" }),
    title(id, 16, 34, 380, 22, IVORY_INK, "Cormorant Garamond"),
    { id: `${id}-mat`, type: "frame", key: "mat", x: 420, y: 16, width: 220, height: 160, color: BRONZE, variant: "stroke", borderWidth: 1, radius: 2, zIndex: 4 },
    artwork(id, 432, 28, 196, 136),
    ...column(id, ["holder", "venue", "date", "gate"], 16, 78, 18, 12, IVORY_MUTED, 190),
    ...column(id, ["section", "row", "seat", "class"], 214, 78, 18, 12, IVORY_MUTED, 190),
    sponsor(id, 16, 300, 140, 44),
    text(id, "note", { x: 180, y: 310, width: 280, font: "Cormorant Garamond", fontSize: 14, color: IVORY_INK, content: "Admit one guest" }),
    ...qrPlate(id, 660, 250, 112, 8),
  ];
}

function layoutBand(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] {
  if (format === "portrait") {
    return [
      { id: `${id}-band`, type: "pattern_overlay", key: "band", x: 0, y: 0, width: canvas.width, height: 176, color: GOLD, variant: "fill", opacity: 1, zIndex: 1 },
      text(id, "mark", { x: 36, y: 28, width: 320, font: "Cinzel", fontSize: 13, color: ON_GOLD, content: "CELEVENTIC" }),
      locked(id, "class", 36, 58, 28, ON_GOLD, 460, "Cinzel"),
      locked(id, "holder", 36, 112, 16, ON_GOLD, 460),
      title(id, 36, 204, 640, 36, INK, "Playfair Display"),
      ...column(id, ["venue", "date"], 36, 268, 28, 15, MUTED, 420),
      artwork(id, 36, 348, 648, 640),
      { id: `${id}-footer`, type: "pattern_overlay", key: "footer", x: 0, y: 1020, width: canvas.width, height: 260, color: FOOTER, variant: "fill", opacity: 1, zIndex: 2 },
      ...column(id, ["gate", "section"], 36, 1048, 32, 16, INK, 240),
      ...column(id, ["row", "seat"], 300, 1048, 32, 16, INK, 200),
      sponsor(id, 36, 1148, 140, 48),
      ...qrPlate(id, 520, 1064, 152, 12),
    ];
  }
  if (format === "landscape") {
    return [
      title(id, 40, 28, 780, 32, INK, "Playfair Display"),
      ...column(id, ["holder", "venue", "date"], 40, 84, 26, 14, MUTED, 280),
      { id: `${id}-band`, type: "pattern_overlay", key: "band", x: 0, y: 180, width: canvas.width, height: 108, color: GOLD, variant: "fill", opacity: 1, zIndex: 2 },
      locked(id, "class", 40, 196, 22, ON_GOLD, 280, "Cinzel"),
      ...column(id, ["gate", "section", "row", "seat"], 360, 196, 22, 14, ON_GOLD, 180),
      artwork(id, 40, 316, 860, 360),
      sponsor(id, 40, 640, 150, 48),
      text(id, "mark", { x: 220, y: 652, width: 240, font: "Cinzel", fontSize: 13, color: GOLD, content: "CELEVENTIC" }),
      ...qrPlate(id, 1088, 400, 140, 12),
    ];
  }
  return [
    { id: `${id}-band`, type: "pattern_overlay", key: "band", x: 0, y: 0, width: canvas.width, height: 72, color: GOLD, variant: "fill", opacity: 1, zIndex: 1 },
    text(id, "mark", { x: 16, y: 8, width: 180, font: "Cinzel", fontSize: 12, color: ON_GOLD, content: "CELEVENTIC" }),
    locked(id, "class", 16, 30, 18, ON_GOLD, 280, "Cinzel"),
    title(id, 16, 84, 460, 20, INK, "Playfair Display"),
    ...column(id, ["holder", "venue", "date"], 16, 116, 18, 12, MUTED, 220),
    artwork(id, 16, 180, 480, 190),
    ...column(id, ["gate", "section", "row", "seat"], 510, 180, 18, 12, INK, 120),
    sponsor(id, 510, 268, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

function layoutSplit(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] {
  if (format === "portrait") {
    return [
      { id: `${id}-panel`, type: "pattern_overlay", key: "panel", x: 0, y: 0, width: 276, height: canvas.height, color: PANEL, variant: "fill", opacity: 1, zIndex: 1 },
      { id: `${id}-seal`, type: "pattern_overlay", key: "seal", x: 240, y: 36, width: 72, height: 72, color: GOLD, variant: "circle", opacity: 1, zIndex: 5 },
      text(id, "monogram", { x: 276, y: 58, width: 48, font: "Cinzel", fontSize: 16, color: ON_GOLD, align: "center", content: "CE" }),
      text(id, "mark", { x: 24, y: 128, width: 220, font: "Cinzel", fontSize: 13, color: GOLD, content: "ATELIER" }),
      ...column(id, BODY, 24, 164, 30, 14, INK, 220),
      sponsor(id, 24, 430, 180, 48),
      title(id, 332, 48, 350, 36, INK, "Playfair Display"),
      text(id, "note", { x: 332, y: 140, width: 340, font: "Cormorant Garamond", fontSize: 18, color: MUTED, content: "A private holding" }),
      artwork(id, 332, 200, 352, 980),
      ...qrPlate(id, 36, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      artwork(id, 28, 28, 640, 450),
      sponsor(id, 210, 500, 150, 48),
      { id: `${id}-panel`, type: "pattern_overlay", key: "panel", x: 720, y: 0, width: 560, height: canvas.height, color: PANEL, variant: "fill", opacity: 1, zIndex: 1 },
      { id: `${id}-seal`, type: "pattern_overlay", key: "seal", x: 752, y: 28, width: 56, height: 56, color: GOLD, variant: "circle", opacity: 1, zIndex: 5 },
      text(id, "monogram", { x: 780, y: 44, width: 40, font: "Cinzel", fontSize: 14, color: ON_GOLD, align: "center", content: "CE" }),
      text(id, "mark", { x: 824, y: 44, width: 280, font: "Cinzel", fontSize: 13, color: GOLD, content: "ATELIER" }),
      title(id, 752, 108, 480, 32, INK, "Playfair Display"),
      ...column(id, ["holder", "venue", "date", "gate"], 752, 168, 26, 14, INK, 230),
      ...column(id, ["section", "row", "seat", "class"], 1000, 168, 26, 14, INK, 240),
      text(id, "note", { x: 752, y: 300, width: 420, font: "Cormorant Garamond", fontSize: 16, color: MUTED, content: "A private holding" }),
      ...qrPlate(id, 36, 548, 132, 10),
    ];
  }
  return [
    { id: `${id}-panel`, type: "pattern_overlay", key: "panel", x: 0, y: 0, width: 250, height: canvas.height, color: PANEL, variant: "fill", opacity: 1, zIndex: 1 },
    text(id, "mark", { x: 16, y: 14, width: 200, font: "Cinzel", fontSize: 12, color: GOLD, content: "ATELIER" }),
    ...column(id, BODY, 16, 40, 18, 12, INK, 210),
    title(id, 270, 16, 360, 20, INK, "Playfair Display"),
    text(id, "note", { x: 270, y: 46, width: 250, font: "Cormorant Garamond", fontSize: 14, color: MUTED, content: "A private holding" }),
    artwork(id, 270, 80, 250, 280),
    sponsor(id, 540, 80, 90, 40),
    ...qrPlate(id, 540, 250, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: { width: number; height: number }) => TemplateBlock[]> = {
  "elite-noir-crest": layoutCrest,
  "elite-gilded-rail": layoutRail,
  "elite-ivory-salon": layoutSalon,
  "elite-obsidian-band": layoutBand,
  "elite-atelier-split": layoutSplit,
};

function template(partial: Omit<PremiumTemplate, "formats" | "publication" | "version" | "collectionId" | "category" | "accessibility" | "responsive" | "marketplace"> & { contrast: PremiumTemplate["contrast"] }): PremiumTemplate {
  return {
    version: 1,
    collectionId: "elite",
    category: "Luxury",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: partial.tokens.background === IVORY ? "dark-on-light" : "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
    ...partial,
  };
}

export const ELITE_TEMPLATES: PremiumTemplate[] = [
  template({
    id: "elite-noir-crest",
    title: "Noir Crest",
    description: "Centered ceremonial seal, gold crop marks, and a lower photograph.",
    style: "elite-ceremonial",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "monogram", surface: GOLD },
      { blockKey: "mark", surface: NIGHT },
      { blockKey: "title", surface: NIGHT },
      { blockKey: "holder", surface: NIGHT },
      { blockKey: "venue", surface: NIGHT },
      { blockKey: "date", surface: NIGHT },
      { blockKey: "gate", surface: NIGHT },
      { blockKey: "section", surface: NIGHT },
      { blockKey: "row", surface: NIGHT },
      { blockKey: "seat", surface: NIGHT },
      { blockKey: "class", surface: NIGHT },
    ],
  }),
  template({
    id: "elite-gilded-rail",
    title: "Gilded Rail",
    description: "A gold rail carries the metadata while the performance image holds the dark field.",
    style: "elite-rail",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: GOLD },
      { blockKey: "title", surface: NIGHT },
      ...BODY.map((key) => ({ blockKey: key, surface: NIGHT })),
    ],
  }),
  template({
    id: "elite-ivory-salon",
    title: "Ivory Salon",
    description: "A light editorial page with a matted photograph and bronze rules.",
    style: "elite-salon",
    tokens: { background: IVORY, accent: BRONZE, ink: IVORY_INK, muted: IVORY_MUTED, headingFont: "Cormorant Garamond", bodyFont: "Cormorant Garamond" },
    contrast: [
      { blockKey: "mark", surface: IVORY },
      { blockKey: "title", surface: IVORY },
      { blockKey: "note", surface: IVORY },
      ...BODY.map((key) => ({ blockKey: key, surface: IVORY })),
    ],
  }),
  template({
    id: "elite-obsidian-band",
    title: "Obsidian Band",
    description: "A gold class band, a cinematic photograph, and a dark information footer.",
    style: "elite-band",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "mark", surface: GOLD },
      { blockKey: "class", surface: GOLD },
      { blockKey: "holder", surface: GOLD },
      { blockKey: "title", surface: NIGHT },
      { blockKey: "venue", surface: NIGHT },
      { blockKey: "date", surface: NIGHT },
      { blockKey: "gate", surface: FOOTER },
      { blockKey: "section", surface: FOOTER },
      { blockKey: "row", surface: FOOTER },
      { blockKey: "seat", surface: FOOTER },
    ],
  }),
  template({
    id: "elite-atelier-split",
    title: "Atelier Split",
    description: "An asymmetric panel for private holdings, with the photograph on the opposite field.",
    style: "elite-split",
    tokens: { background: NIGHT, accent: GOLD, ink: INK, muted: MUTED, headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      { blockKey: "monogram", surface: GOLD },
      { blockKey: "mark", surface: PANEL },
      { blockKey: "note", surface: NIGHT },
      { blockKey: "title", surface: NIGHT },
      ...BODY.map((key) => ({ blockKey: key, surface: PANEL })),
    ],
  }),
];

export function eliteBlocks(id: string, format: TicketFormatId, canvas: { width: number; height: number }): TemplateBlock[] | null {
  const layout = LAYOUTS[id];
  if (!layout) return null;
  return layout(id, format, canvas);
}

export function eliteContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "elite-gilded-rail" && format === "landscape" && BODY.includes(blockKey as FieldKey)) return GOLD;
  if (id === "elite-gilded-rail" && format === "compact" && blockKey === "title") return GOLD;
  if (id === "elite-obsidian-band" && format === "landscape" && ["gate", "section", "row", "seat", "class"].includes(blockKey)) return GOLD;
  if (id === "elite-obsidian-band" && format === "landscape" && ["mark", "title", "holder", "venue", "date"].includes(blockKey)) return NIGHT;
  if (id === "elite-obsidian-band" && format === "compact" && ["title", "holder", "venue", "date", "gate", "section", "row", "seat"].includes(blockKey)) return NIGHT;
  if (id === "elite-ivory-salon" && format === "compact" && blockKey === "note") return IVORY;
  if (id === "elite-atelier-split" && format === "landscape" && (BODY.includes(blockKey as FieldKey) || blockKey === "title" || blockKey === "mark" || blockKey === "note")) {
    return PANEL;
  }
  if (id === "elite-atelier-split" && format === "compact" && (blockKey === "title" || blockKey === "note")) return NIGHT;
  if (id === "elite-atelier-split" && format === "compact" && BODY.includes(blockKey as FieldKey)) return PANEL;
  return null;
}

export const eliteModule: CollectionModule = {
  collectionId: "elite",
  templates: ELITE_TEMPLATES,
  blocks: eliteBlocks,
  contrastSurface: eliteContrastSurface,
};
