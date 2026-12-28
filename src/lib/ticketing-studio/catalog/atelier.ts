import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { CollectionModule, PremiumTemplate, TicketFormatId } from "./types";

type Canvas = { width: number; height: number };

/** Seed photography — Unsplash License; documented in design/ticketing-creative/licensing-register.md */
const SEED = {
  concert: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80",
  typeRiot: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1200&q=80",
  cinema: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=80",
  football: "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=1200&q=80",
  sport: "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1200&q=80",
  luxury: "https://images.unsplash.com/photo-1519677100203-a0e668c92439?auto=format&fit=crop&w=1200&q=80",
  fashion: "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1200&q=80",
  african: "https://images.unsplash.com/photo-1523805009345-7448845a9e53?auto=format&fit=crop&w=1200&q=80",
  festival: "https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=1200&q=80",
  conference: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80",
  retro: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
  gallery: "https://images.unsplash.com/photo-1541961017774-22349e4a1262?auto=format&fit=crop&w=1200&q=80",
} as const;

/** Subtle paper grain (SVG noise) — original, not a third-party asset. */
const PAPER_GRAIN =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="0.45"/></svg>`,
  );

function perforation(id: string, x: number, y: number, width: number, color: string): TemplateBlock[] {
  return Array.from({ length: 14 }, (_, index) =>
    shape(id, `perf-${index}`, {
      x: x + index * (width / 13),
      y,
      width: 8,
      height: 8,
      color,
      variant: "circle",
      opacity: 0.85,
      zIndex: 4,
    }),
  );
}

function verticalPerforation(id: string, x: number, y: number, height: number, color: string): TemplateBlock[] {
  return Array.from({ length: 16 }, (_, index) =>
    shape(id, `vperf-${index}`, {
      x,
      y: y + index * (height / 15),
      width: 9,
      height: 9,
      color,
      variant: "circle",
      opacity: 0.9,
      zIndex: 6,
    }),
  );
}

function grain(id: string, canvas: Canvas, opacity = 0.12): TemplateBlock {
  return {
    id: `${id}-grain`,
    type: "pattern_overlay",
    key: "grain",
    x: 0,
    y: 0,
    width: canvas.width,
    height: canvas.height,
    color: "transparent",
    texture: PAPER_GRAIN,
    opacity,
    zIndex: 9,
  };
}

function stubField(
  id: string,
  key: string,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
  ink: string,
  muted: string,
): TemplateBlock[] {
  return [
    text(id, `${key}-label`, {
      x,
      y,
      width,
      font: "Inter",
      fontSize: 10,
      color: muted,
      letterSpacing: "0.14em",
      content: label.toUpperCase(),
      fontWeight: 600,
    }),
    text(id, key, {
      x,
      y: y + 16,
      width,
      font: "Oswald",
      fontSize: 22,
      color: ink,
      content: value,
      fontWeight: 700,
    }),
  ];
}

/** 1 — Artist-led concert billboard (collectible stub anatomy) */
function headliner(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const ink = "#f4efe6";
  const accent = "#ff5c39";
  const stock = "#120e18";
  const stub = "#f7f1e8";
  const stubInk = "#16120f";
  if (format === "portrait") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: canvas.width, height: canvas.height, color: stock, zIndex: 0 }),
      artwork(id, 0, 0, canvas.width, 620, SEED.concert),
      shape(id, "fade", {
        x: 0,
        y: 420,
        width: canvas.width,
        height: 220,
        color: stock,
        variant: "gradient",
        background: `linear-gradient(180deg, transparent, ${stock})`,
        zIndex: 2,
      }),
      text(id, "mark", {
        x: 40,
        y: 560,
        width: 420,
        font: "Oswald",
        fontSize: 16,
        color: accent,
        letterSpacing: "0.22em",
        fontWeight: 600,
        content: "LIVE HEADLINER",
      }),
      title(id, 40, 600, 640, 56, ink, "Oswald"),
      shape(id, "info-panel", { x: 40, y: 690, width: 420, height: 220, color: "#1c1624", radius: 4, zIndex: 3 }),
      ...splitFields(id, 56, 710, 28, 14, "#d9d0c4", 180, 16),
      sponsor(id, 40, 940, 140, 44),
      ...qrPlate(id, 532, 1088, 148, 12),
      grain(id, canvas, 0.1),
    ];
  }
  if (format === "landscape") {
    // Warner-style: main field + perforated stub
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: stock, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: stub, zIndex: 0 }),
      artwork(id, 28, 28, 560, 420, SEED.concert),
      shape(id, "photo-frame", {
        x: 28,
        y: 28,
        width: 560,
        height: 420,
        color: accent,
        variant: "stroke",
        borderWidth: 0,
        background: "linear-gradient(90deg, transparent 92%, rgba(255,92,57,0.35))",
        zIndex: 3,
      }),
      text(id, "mark", {
        x: 620,
        y: 48,
        width: 320,
        font: "Oswald",
        fontSize: 14,
        color: accent,
        letterSpacing: "0.2em",
        fontWeight: 600,
        content: "LIVE HEADLINER",
      }),
      title(id, 620, 84, 330, 42, ink, "Oswald"),
      text(id, "note", {
        x: 620,
        y: 150,
        width: 330,
        font: "Inter",
        fontSize: 13,
        color: "#d9d0c4",
        content: "Doors 7:00 · Show 8:30 · All ages",
      }),
      shape(id, "meta-box", { x: 620, y: 200, width: 330, height: 200, color: "#1c1624", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 636, 216, 32, 14, "#e8dfd4", 300),
      sponsor(id, 620, 430, 140, 40),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#9a9188"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Oswald",
        fontSize: 28,
        color: "#b42318",
        letterSpacing: "0.08em",
        fontWeight: 700,
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 100, 48, 18, stubInk, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.14),
    ];
  }
  return [
    shape(id, "stock", { x: 0, y: 0, width: 560, height: canvas.height, color: stock, zIndex: 0 }),
    shape(id, "stub", { x: 560, y: 0, width: canvas.width - 560, height: canvas.height, color: stub, zIndex: 0 }),
    artwork(id, 16, 16, 340, 180, SEED.concert),
    title(id, 16, 210, 340, 22, ink, "Oswald"),
    ...splitFields(id, 16, 250, 18, 12, "#d9d0c4", 160),
    ...verticalPerforation(id, 548, 12, canvas.height - 24, "#9a9188"),
    text(id, "admit", { x: 580, y: 24, width: 180, font: "Oswald", fontSize: 18, color: "#b42318", content: "ADMIT ONE" }),
    sponsor(id, 370, 16, 100, 36),
    ...qrPlate(id, 620, 250, 112, 8),
    grain(id, canvas, 0.12),
  ];
}

/** 2 — Experimental typography music (collage stub, Warner-grade density) */
function typeRiot(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const ink = "#161616";
  const paper = "#f7f4ef";
  const blue = "#2d6cff";
  const barRed = "#e11d48";
  const red = "#9f1239";
  if (format === "portrait") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: canvas.width, height: canvas.height, color: paper, zIndex: 0 }),
      shape(id, "bar-a", { x: 36, y: 36, width: 220, height: 18, color: blue, zIndex: 2 }),
      shape(id, "bar-b", { x: 270, y: 36, width: 120, height: 18, color: barRed, zIndex: 2 }),
      editable(id, "display", "TYPE", 36, 80, 420, 88, ink, "Bebas Neue"),
      editable(id, "display2", "RIOT", 36, 168, 420, 88, red, "Bebas Neue"),
      title(id, 36, 280, 420, 28, ink, "Space Grotesk"),
      artwork(id, 400, 70, 280, 280, SEED.typeRiot, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      shape(id, "meta", { x: 36, y: 360, width: 648, height: 120, color: "#fff", radius: 2, zIndex: 2 }),
      { id: `${id}-rule-a`, type: "divider", key: "rule-a", x: 220, y: 372, width: 2, height: 96, color: barRed, zIndex: 5 },
      { id: `${id}-rule-b`, type: "divider", key: "rule-b", x: 420, y: 372, width: 2, height: 96, color: barRed, zIndex: 5 },
      ...column(id, ["date", "venue", "gate"], 52, 384, 28, 14, ink, 150),
      ...column(id, ["holder", "class", "section"], 240, 384, 28, 14, ink, 160),
      ...column(id, ["row", "seat"], 440, 384, 28, 14, ink, 160),
      artwork(id, 36, 520, 648, 420, SEED.typeRiot),
      sponsor(id, 36, 980, 140, 44),
      ...qrPlate(id, 532, 1088, 148, 12),
      grain(id, canvas, 0.18),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: paper, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: "#fffdf8", zIndex: 0 }),
      editable(id, "display", "TYPE RIOT", 36, 36, 520, 64, red, "Bebas Neue"),
      title(id, 36, 110, 420, 28, ink, "Space Grotesk"),
      shape(id, "bar-a", { x: 36, y: 160, width: 160, height: 12, color: blue, zIndex: 2 }),
      shape(id, "bar-b", { x: 210, y: 160, width: 90, height: 12, color: barRed, zIndex: 2 }),
      artwork(id, 520, 40, 280, 280, SEED.typeRiot, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      shape(id, "meta", { x: 36, y: 220, width: 460, height: 140, color: "#fff", radius: 2, zIndex: 2 }),
      { id: `${id}-rule-a`, type: "divider", key: "rule-a", x: 180, y: 236, width: 2, height: 108, color: barRed, zIndex: 5 },
      { id: `${id}-rule-b`, type: "divider", key: "rule-b", x: 330, y: 236, width: 2, height: 108, color: barRed, zIndex: 5 },
      ...column(id, ["date", "venue"], 52, 248, 36, 14, ink, 110),
      ...column(id, ["holder", "class"], 196, 248, 36, 14, ink, 120),
      ...column(id, ["gate"], 346, 248, 28, 13, ink, 130),
      artwork(id, 36, 390, 460, 280, SEED.typeRiot),
      sponsor(id, 520, 360, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#b0a89e"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Oswald",
        fontSize: 26,
        color: red,
        letterSpacing: "0.1em",
        fontWeight: 700,
        content: "ADMIT ONE",
      }),
      text(id, "ga", { x: 1010, y: 100, width: 220, font: "Bebas Neue", fontSize: 42, color: red, content: "GA" }),
      ...column(id, ["section", "row", "seat"], 1010, 170, 40, 16, ink, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.2),
    ];
  }
  return [
    shape(id, "stock", { x: 0, y: 0, width: canvas.width, height: canvas.height, color: paper, zIndex: 0 }),
    shape(id, "bar-a", { x: 16, y: 12, width: 120, height: 10, color: blue, zIndex: 2 }),
    shape(id, "bar-b", { x: 144, y: 12, width: 72, height: 10, color: barRed, zIndex: 2 }),
    editable(id, "display", "TYPE RIOT", 16, 28, 480, 28, red, "Bebas Neue"),
    title(id, 16, 64, 460, 18, ink, "Space Grotesk"),
    ...splitFields(id, 16, 90, 18, 12, ink, 200),
    artwork(id, 16, 176, 400, 180, SEED.typeRiot),
    artwork(id, 440, 176, 100, 100, SEED.typeRiot, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
    sponsor(id, 560, 176, 100, 40),
    ...qrPlate(id, 668, 260, 112, 8),
    grain(id, canvas, 0.16),
  ];
}

/** 3 — Cinematic premiere letterbox */
function premiere(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const brass = "#c4a574";
  const ink = "#d9d2c6";
  if (format === "portrait") {
    return [
      shape(id, "letter-top", { x: 0, y: 0, width: canvas.width, height: 72, color: "#0a0a0c", zIndex: 5 }),
      shape(id, "letter-bot", { x: 0, y: canvas.height - 72, width: canvas.width, height: 72, color: "#0a0a0c", zIndex: 5 }),
      artwork(id, 0, 72, canvas.width, 620, SEED.cinema),
      shape(id, "strip", { x: 0, y: 692, width: canvas.width, height: canvas.height - 764, color: "#1c1418", zIndex: 2 }),
      text(id, "mark", { x: 36, y: 716, width: 320, font: "Cinzel", fontSize: 13, color: brass, content: "WORLD PREMIERE" }),
      title(id, 36, 748, 640, 36, ink, "Playfair Display"),
      ...splitFields(id, 36, 820, 28, 14, ink, 260),
      sponsor(id, 36, 1040),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: "#0a0a0c", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: "#f4efe6", zIndex: 0 }),
      shape(id, "letter-top", { x: 0, y: 0, width: 980, height: 40, color: "#000", zIndex: 5 }),
      shape(id, "letter-bot", { x: 0, y: canvas.height - 40, width: 980, height: 40, color: "#000", zIndex: 5 }),
      artwork(id, 36, 56, 620, 420, SEED.cinema),
      text(id, "mark", {
        x: 680,
        y: 64,
        width: 270,
        font: "Cinzel",
        fontSize: 13,
        color: brass,
        letterSpacing: "0.18em",
        content: "WORLD PREMIERE",
      }),
      title(id, 680, 100, 270, 34, ink, "Playfair Display"),
      shape(id, "panel", { x: 680, y: 190, width: 270, height: 220, color: "#1c1418", zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 696, 210, 32, 13, ink, 240),
      sponsor(id, 680, 440, 120, 40),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#8a8178"),
      text(id, "admit", {
        x: 1010,
        y: 48,
        width: 220,
        font: "Cinzel",
        fontSize: 20,
        color: "#1c1418",
        letterSpacing: "0.12em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#1c1418", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.16),
    ];
  }
  return [
    artwork(id, 16, 12, 500, 140, SEED.cinema),
    text(id, "mark", { x: 16, y: 164, width: 220, font: "Cinzel", fontSize: 12, color: brass, content: "WORLD PREMIERE" }),
    title(id, 16, 184, 460, 20, ink, "Playfair Display"),
    ...splitFields(id, 16, 216, 18, 12, ink, 200),
    sponsor(id, 530, 16, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
    grain(id, canvas, 0.12),
  ];
}

/** 4 — Collectible football */
function matchCollectible(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const gold = "#f6c453";
  const green = "#0e7a4b";
  const ink = "#f4f7fb";
  if (format === "portrait") {
    return [
      shape(id, "field-a", { x: 0, y: 0, width: canvas.width, height: 420, color: "#07111c", zIndex: 1 }),
      shape(id, "field-b", { x: 0, y: 420, width: canvas.width, height: canvas.height - 420, color: green, zIndex: 1 }),
      artwork(id, 40, 40, 640, 340, SEED.football),
      shape(id, "crest", { x: 300, y: 360, width: 120, height: 120, color: gold, variant: "circle", zIndex: 5 }),
      text(id, "monogram", { x: 360, y: 402, width: 80, font: "Oswald", fontSize: 28, color: "#07111c", align: "center", content: "FC" }),
      text(id, "mark", { x: 40, y: 520, width: 400, font: "Oswald", fontSize: 14, color: ink, content: "MATCHDAY · COLLECTIBLE" }),
      title(id, 40, 556, 640, 36, ink, "Oswald"),
      ...splitFields(id, 40, 620, 30, 14, ink, 260),
      sponsor(id, 40, 920),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "field-a", { x: 0, y: 0, width: 980, height: canvas.height, color: "#07111c", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: "#f4f7fb", zIndex: 0 }),
      artwork(id, 28, 28, 520, 380, SEED.football),
      shape(id, "crest", { x: 470, y: 320, width: 96, height: 96, color: gold, variant: "circle", zIndex: 5 }),
      text(id, "monogram", { x: 518, y: 350, width: 60, font: "Oswald", fontSize: 24, color: "#07111c", align: "center", content: "FC" }),
      text(id, "mark", {
        x: 580,
        y: 40,
        width: 360,
        font: "Oswald",
        fontSize: 14,
        color: gold,
        letterSpacing: "0.16em",
        content: "MATCHDAY COLLECTIBLE",
      }),
      title(id, 580, 78, 360, 34, ink, "Oswald"),
      shape(id, "meta", { x: 580, y: 150, width: 360, height: 220, color: green, radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 596, 170, 34, 14, ink, 320),
      sponsor(id, 580, 400, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#9aa7b5"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Oswald",
        fontSize: 24,
        color: "#07111c",
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#07111c", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.14),
    ];
  }
  return [
    artwork(id, 16, 12, 420, 150, SEED.football),
    shape(id, "crest", { x: 450, y: 20, width: 64, height: 64, color: gold, variant: "circle", zIndex: 5 }),
    text(id, "mark", { x: 16, y: 174, width: 280, font: "Oswald", fontSize: 12, color: ink, content: "MATCHDAY" }),
    title(id, 16, 194, 460, 20, ink, "Oswald"),
    ...splitFields(id, 16, 224, 18, 12, ink, 200),
    sponsor(id, 530, 16, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
    grain(id, canvas, 0.12),
  ];
}

/** 5 — Modern sporting lanes */
function raceLane(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const orange = "#ff6b2c";
  const cyan = "#49e0ff";
  const ink = "#f4f7fb";
  const lanes = (originX: number, y: number, h: number) =>
    [0, 1, 2, 3, 4].map((i) =>
      shape(id, `lane-${i}`, {
        x: originX + i * 28,
        y,
        width: 14,
        height: h,
        color: i % 2 === 0 ? orange : cyan,
        opacity: 0.95,
        zIndex: 2,
      }),
    );
  if (format === "portrait") {
    return [
      ...lanes(36, 36, 200),
      text(id, "mark", { x: 200, y: 48, width: 360, font: "Space Grotesk", fontSize: 14, color: cyan, content: "SESSION PASS" }),
      title(id, 200, 80, 460, 36, ink, "Space Grotesk"),
      ...splitFields(id, 36, 260, 30, 14, "#c5d0dc", 260),
      artwork(id, 36, 520, 648, 480, SEED.sport),
      sponsor(id, 36, 1020),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: "#0b1220", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: "#f2f6fb", zIndex: 0 }),
      ...lanes(28, 28, canvas.height - 56),
      artwork(id, 200, 28, 520, 360, SEED.sport),
      text(id, "mark", {
        x: 740,
        y: 40,
        width: 210,
        font: "Space Grotesk",
        fontSize: 13,
        color: cyan,
        letterSpacing: "0.14em",
        content: "SESSION PASS",
      }),
      title(id, 740, 72, 210, 30, ink, "Space Grotesk"),
      shape(id, "meta", { x: 740, y: 160, width: 210, height: 240, color: "#121a2c", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 756, 176, 36, 13, "#c5d0dc", 180),
      sponsor(id, 740, 430, 120, 40),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#7a8899"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Space Grotesk",
        fontSize: 22,
        color: "#0b1220",
        letterSpacing: "0.08em",
        fontWeight: 700,
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#0b1220", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.12),
    ];
  }
  return [
    ...lanes(16, 12, 100),
    title(id, 170, 20, 360, 20, ink, "Space Grotesk"),
    ...splitFields(id, 16, 120, 18, 12, "#c5d0dc", 200),
    artwork(id, 440, 12, 220, 180, SEED.sport),
    sponsor(id, 440, 210, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 6 — Luxury editorial VIP (not black/gold) */
function editorialVip(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const teal = "#0d3d4a";
  const cream = "#f6f1e8";
  const coral = "#e07a5f";
  if (format === "portrait") {
    return [
      shape(id, "mast", { x: 0, y: 0, width: canvas.width, height: 120, color: teal, zIndex: 2 }),
      text(id, "mark", { x: 40, y: 44, width: 400, font: "Cormorant Garamond", fontSize: 18, color: cream, content: "CELEVENTIC EDITORIAL" }),
      text(id, "issue", { x: 40, y: 76, width: 280, font: "Libre Franklin", fontSize: 12, color: cream, content: "VIP ISSUE" }),
      artwork(id, 40, 150, 640, 420, SEED.luxury),
      shape(id, "panel", { x: 40, y: 600, width: 640, height: 420, color: cream, zIndex: 2 }),
      title(id, 64, 632, 580, 36, teal, "Cormorant Garamond"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 64, y: 688, width: 120, height: 2, color: coral, zIndex: 5 },
      ...splitFields(id, 64, 720, 30, 14, "#1c2a2e", 250),
      sponsor(id, 64, 960, 140, 44),
      ...qrPlate(id, 500, 920, 140, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: teal, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: cream, zIndex: 0 }),
      shape(id, "mast", { x: 0, y: 0, width: 980, height: 72, color: "#0a303a", zIndex: 2 }),
      text(id, "mark", {
        x: 36,
        y: 24,
        width: 420,
        font: "Cormorant Garamond",
        fontSize: 18,
        color: cream,
        letterSpacing: "0.12em",
        content: "CELEVENTIC EDITORIAL",
      }),
      text(id, "issue", { x: 500, y: 28, width: 200, font: "Libre Franklin", fontSize: 12, color: coral, content: "VIP ISSUE" }),
      artwork(id, 36, 100, 540, 380, SEED.luxury),
      artwork(id, 500, 280, 160, 160, SEED.luxury, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      shape(id, "panel", { x: 600, y: 100, width: 350, height: 380, color: cream, zIndex: 2 }),
      title(id, 624, 128, 300, 30, teal, "Cormorant Garamond"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 624, y: 176, width: 96, height: 2, color: coral, zIndex: 5 },
      ...column(id, ["holder", "venue", "date", "gate", "class"], 624, 200, 34, 13, "#1c2a2e", 300),
      sponsor(id, 624, 400, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#b8a99a"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Cormorant Garamond",
        fontSize: 24,
        color: teal,
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, teal, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.14),
    ];
  }
  return [
    shape(id, "mast", { x: 0, y: 0, width: canvas.width, height: 48, color: teal, zIndex: 2 }),
    text(id, "mark", { x: 16, y: 16, width: 300, font: "Cormorant Garamond", fontSize: 14, color: cream, content: "EDITORIAL VIP" }),
    artwork(id, 16, 60, 360, 160, SEED.luxury),
    title(id, 400, 60, 360, 22, teal, "Cormorant Garamond"),
    ...splitFields(id, 400, 100, 18, 12, "#1c2a2e", 180),
    sponsor(id, 400, 210, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 7 — Minimalist fashion runway */
function runway(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const ink = "#161616";
  const muted = "#9a8f84";
  if (format === "portrait") {
    return [
      { id: `${id}-rule-top`, type: "divider", key: "rule-top", x: 48, y: 48, width: canvas.width - 96, height: 1, color: ink, zIndex: 5 },
      editable(id, "season", "SS26", 48, 80, 80, 120, ink, "Syne"),
      title(id, 160, 100, 480, 42, ink, "Syne"),
      text(id, "mark", { x: 160, y: 160, width: 320, font: "Inter", fontSize: 13, color: "#5c564f", content: "FASHION SHOW PASS" }),
      artwork(id, 48, 220, canvas.width - 96, 560, SEED.fashion),
      ...splitFields(id, 48, 820, 28, 14, ink, 260),
      { id: `${id}-rule-bot`, type: "divider", key: "rule-bot", x: 48, y: 1060, width: canvas.width - 96, height: 1, color: ink, zIndex: 5 },
      sponsor(id, 48, 1080, 120, 40),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: "#f7f5f2", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: "#161616", zIndex: 0 }),
      { id: `${id}-rule-top`, type: "divider", key: "rule-top", x: 36, y: 36, width: 900, height: 1, color: ink, zIndex: 5 },
      editable(id, "season", "SS26", 36, 56, 90, 100, ink, "Syne"),
      title(id, 140, 72, 420, 36, ink, "Syne"),
      text(id, "mark", { x: 140, y: 126, width: 280, font: "Inter", fontSize: 13, color: ink, content: "FASHION SHOW PASS" }),
      artwork(id, 36, 180, 560, 360, SEED.fashion),
      shape(id, "meta", { x: 620, y: 180, width: 320, height: 280, color: "#fff", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 640, 200, 36, 14, ink, 280),
      sponsor(id, 620, 490, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#9a9188"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Syne",
        fontSize: 22,
        color: "#f7f5f2",
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#f7f5f2", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.1),
    ];
  }
  return [
    editable(id, "season", "SS26", 16, 12, 60, 48, ink, "Syne"),
    title(id, 90, 20, 400, 22, ink, "Syne"),
    artwork(id, 16, 70, 480, 160, SEED.fashion),
    ...splitFields(id, 520, 70, 18, 12, ink, 140),
    sponsor(id, 520, 210, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 8 — Contemporary African cultural festival */
function ankaraField(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const night = "#1b1630";
  const cream = "#f3e6c8";
  const earth = "#c45c26";
  const teal = "#2f5d50";
  const tiles = (ox: number, oy: number) =>
    [
      [0, 0, earth],
      [44, 0, teal],
      [88, 0, cream],
      [0, 44, teal],
      [44, 44, cream],
      [88, 44, earth],
      [132, 0, teal],
      [132, 44, earth],
    ].map(([x, y, color], index) =>
      shape(id, `tile-${index}`, { x: ox + (x as number), y: oy + (y as number), width: 40, height: 40, color: color as string, zIndex: 2 }),
    );
  if (format === "portrait") {
    return [
      ...tiles(36, 36),
      text(id, "mark", { x: 220, y: 48, width: 400, font: "Fraunces", fontSize: 16, color: cream, content: "CULTURAL FESTIVAL" }),
      title(id, 36, 140, 640, 40, cream, "Fraunces"),
      artwork(id, 36, 220, 648, 480, SEED.african),
      shape(id, "band", { x: 0, y: 720, width: canvas.width, height: 200, color: teal, zIndex: 2 }),
      ...splitFields(id, 36, 752, 28, 14, cream, 260),
      sponsor(id, 36, 960),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: night, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: cream, zIndex: 0 }),
      ...tiles(28, 28),
      text(id, "mark", {
        x: 220,
        y: 36,
        width: 360,
        font: "Fraunces",
        fontSize: 14,
        color: cream,
        letterSpacing: "0.14em",
        content: "CULTURAL FESTIVAL",
      }),
      title(id, 220, 72, 400, 32, cream, "Fraunces"),
      artwork(id, 28, 140, 560, 340, SEED.african),
      shape(id, "band", { x: 620, y: 140, width: 320, height: 340, color: teal, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 640, 168, 36, 14, cream, 280),
      sponsor(id, 640, 400, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#c9b896"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Fraunces",
        fontSize: 22,
        color: night,
        letterSpacing: "0.08em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, night, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.16),
    ];
  }
  return [
    ...tiles(16, 12),
    title(id, 200, 20, 360, 20, cream, "Fraunces"),
    artwork(id, 16, 110, 500, 160, SEED.african),
    ...splitFields(id, 530, 110, 18, 12, cream, 160),
    sponsor(id, 530, 220, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 9 — Expressive illustrated festival */
function carnivalInk(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const pink = "#ff4d6d";
  const gold = "#ffd166";
  const mint = "#06d6a0";
  const ink = "#f8f7ff";
  if (format === "portrait") {
    return [
      shape(id, "block-a", { x: 0, y: 0, width: 280, height: 220, color: pink, zIndex: 1 }),
      shape(id, "block-b", { x: 280, y: 0, width: canvas.width - 280, height: 120, color: gold, zIndex: 1 }),
      shape(id, "block-c", { x: 280, y: 120, width: 200, height: 100, color: mint, zIndex: 1 }),
      editable(id, "display", "INK", 36, 48, 220, 72, "#141833", "Abril Fatface"),
      title(id, 36, 250, 640, 40, ink, "Oswald"),
      text(id, "mark", { x: 36, y: 310, width: 320, font: "Oswald", fontSize: 14, color: gold, content: "FESTIVAL PASS" }),
      artwork(id, 36, 360, 648, 460, SEED.festival),
      ...splitFields(id, 36, 860, 28, 14, ink, 260),
      sponsor(id, 36, 1100, 120, 40),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: "#141833", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: gold, zIndex: 0 }),
      shape(id, "block-a", { x: 0, y: 0, width: 200, height: canvas.height, color: pink, zIndex: 1 }),
      shape(id, "block-b", { x: 200, y: 0, width: 360, height: 96, color: gold, zIndex: 1 }),
      shape(id, "block-c", { x: 200, y: 96, width: 180, height: 80, color: mint, zIndex: 1 }),
      editable(id, "display", "INK", 24, 36, 160, 56, "#141833", "Abril Fatface"),
      title(id, 220, 120, 320, 30, ink, "Oswald"),
      artwork(id, 220, 180, 420, 300, SEED.festival),
      artwork(id, 560, 360, 140, 140, SEED.festival, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      shape(id, "meta", { x: 680, y: 120, width: 270, height: 280, color: "#1c2240", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 696, 140, 36, 13, ink, 240),
      sponsor(id, 680, 430, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#c9a84a"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Oswald",
        fontSize: 24,
        color: "#141833",
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#141833", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.14),
    ];
  }
  return [
    shape(id, "block-a", { x: 0, y: 0, width: 120, height: canvas.height, color: pink, zIndex: 1 }),
    editable(id, "display", "INK", 16, 16, 90, 40, "#141833", "Abril Fatface"),
    title(id, 140, 16, 400, 20, ink, "Oswald"),
    artwork(id, 140, 56, 400, 160, SEED.festival),
    ...splitFields(id, 560, 56, 18, 12, ink, 160),
    sponsor(id, 560, 220, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 10 — Corporate conference Swiss grid */
function delegateGrid(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const teal = "#0c4a5e";
  const ink = "#12343c";
  const paper = "#f4f7fa";
  if (format === "portrait") {
    return [
      shape(id, "badge", { x: 36, y: 36, width: canvas.width - 72, height: 200, color: "#d7e3ea", zIndex: 1 }),
      artwork(id, 56, 56, 160, 160, SEED.conference),
      text(id, "mark", { x: 240, y: 70, width: 360, font: "IBM Plex Sans", fontSize: 13, color: teal, content: "DELEGATE PASS" }),
      title(id, 240, 100, 400, 28, ink, "IBM Plex Sans"),
      text(id, "note", { x: 240, y: 150, width: 400, font: "Inter", fontSize: 14, color: ink, content: "Bring this pass to every session" }),
      ...column(id, BODY, 36, 280, 36, 15, ink, 420),
      shape(id, "footer", { x: 0, y: 700, width: canvas.width, height: canvas.height - 700, color: teal, zIndex: 2 }),
      text(id, "access", { x: 36, y: 740, width: 400, font: "IBM Plex Sans", fontSize: 14, color: paper, content: "ACCESS · SESSION FLOOR" }),
      sponsor(id, 36, 800, 140, 44),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: paper, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: teal, zIndex: 0 }),
      shape(id, "badge", { x: 28, y: 28, width: 920, height: canvas.height - 56, color: "#d7e3ea", zIndex: 1 }),
      artwork(id, 48, 48, 220, 220, SEED.conference),
      artwork(id, 200, 180, 120, 120, SEED.conference, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      text(id, "mark", {
        x: 300,
        y: 56,
        width: 360,
        font: "IBM Plex Sans",
        fontSize: 13,
        color: teal,
        letterSpacing: "0.12em",
        content: "DELEGATE PASS",
      }),
      title(id, 300, 90, 400, 28, ink, "IBM Plex Sans"),
      text(id, "note", {
        x: 300,
        y: 140,
        width: 400,
        font: "Inter",
        fontSize: 14,
        color: ink,
        content: "Bring this pass to every session",
      }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 48, 300, 36, 14, ink, 420),
      text(id, "access", { x: 520, y: 300, width: 400, font: "IBM Plex Sans", fontSize: 14, color: teal, content: "ACCESS · SESSION FLOOR" }),
      sponsor(id, 520, 350, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#8aa0ad"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "IBM Plex Sans",
        fontSize: 20,
        color: paper,
        letterSpacing: "0.1em",
        fontWeight: 700,
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, paper, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.1),
    ];
  }
  return [
    artwork(id, 16, 12, 100, 100, SEED.conference),
    text(id, "mark", { x: 130, y: 16, width: 240, font: "IBM Plex Sans", fontSize: 12, color: teal, content: "DELEGATE" }),
    title(id, 130, 40, 360, 18, ink, "IBM Plex Sans"),
    ...splitFields(id, 16, 130, 18, 12, ink, 200),
    sponsor(id, 530, 16, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 11 — Retro entertainment stub */
function vinylRetro(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const cream = "#f3e8d4";
  const ink = "#1c140e";
  const red = "#b33a3a";
  const navy = "#2c4a6e";
  if (format === "portrait") {
    return [
      shape(id, "stock", { x: 24, y: 24, width: canvas.width - 48, height: canvas.height - 48, color: cream, zIndex: 1 }),
      text(id, "mark", { x: 56, y: 56, width: 400, font: "Bebas Neue", fontSize: 22, color: red, content: "ADMIT ONE" }),
      title(id, 56, 100, 600, 40, ink, "Bebas Neue"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 56, y: 160, width: canvas.width - 112, height: 2, color: navy, zIndex: 5 },
      ...perforation(id, 56, 190, canvas.width - 112, navy),
      artwork(id, 56, 220, canvas.width - 112, 420, SEED.retro),
      ...splitFields(id, 56, 680, 30, 14, ink, 260),
      text(id, "stamp", { x: 56, y: 980, width: 280, font: "Cormorant Garamond", fontSize: 18, color: red, content: "Not transferable" }),
      sponsor(id, 56, 1040, 140, 44),
      ...qrPlate(id, 520, 1080, 140, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: cream, zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: navy, zIndex: 0 }),
      text(id, "mark", {
        x: 48,
        y: 40,
        width: 280,
        font: "Bebas Neue",
        fontSize: 22,
        color: red,
        letterSpacing: "0.12em",
        content: "ADMIT ONE",
      }),
      title(id, 48, 84, 520, 36, ink, "Bebas Neue"),
      { id: `${id}-rule`, type: "divider", key: "rule", x: 48, y: 140, width: 520, height: 2, color: navy, zIndex: 5 },
      artwork(id, 48, 168, 520, 300, SEED.retro),
      shape(id, "meta", { x: 600, y: 168, width: 340, height: 260, color: "#fff8ec", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 620, 188, 36, 14, ink, 300),
      text(id, "stamp", {
        x: 600,
        y: 450,
        width: 280,
        font: "Cormorant Garamond",
        fontSize: 16,
        color: red,
        content: "Not transferable",
      }),
      sponsor(id, 600, 490, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#d4c4a8"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Bebas Neue",
        fontSize: 26,
        color: cream,
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, cream, 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.2),
    ];
  }
  return [
    shape(id, "stock", { x: 8, y: 8, width: canvas.width - 16, height: canvas.height - 16, color: cream, zIndex: 1 }),
    text(id, "mark", { x: 24, y: 20, width: 200, font: "Bebas Neue", fontSize: 16, color: red, content: "ADMIT ONE" }),
    title(id, 24, 48, 460, 20, ink, "Bebas Neue"),
    artwork(id, 24, 84, 480, 140, SEED.retro),
    ...splitFields(id, 520, 84, 18, 12, ink, 160),
    sponsor(id, 520, 220, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

/** 12 — Avant-garde gallery slash */
function gallerySlash(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  const ink = "#111111";
  const violet = "#6b5b95";
  if (format === "portrait") {
    return [
      shape(id, "slash", { x: 420, y: -40, width: 160, height: 900, color: violet, opacity: 0.9, zIndex: 2 }),
      artwork(id, 36, 36, 520, 520, SEED.gallery),
      editable(id, "display", "EXHIBIT", 36, 600, 640, 64, ink, "Syne"),
      title(id, 36, 680, 640, 32, ink, "Syne"),
      text(id, "mark", { x: 36, y: 730, width: 320, font: "Inter", fontSize: 13, color: violet, content: "GALLERY ADMISSION" }),
      ...splitFields(id, 36, 780, 28, 14, ink, 260),
      sponsor(id, 36, 1040),
      ...qrPlate(id, 532, 1088, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "stock", { x: 0, y: 0, width: 980, height: canvas.height, color: "#f8f6f2", zIndex: 0 }),
      shape(id, "stub", { x: 980, y: 0, width: canvas.width - 980, height: canvas.height, color: violet, zIndex: 0 }),
      shape(id, "slash", { x: 420, y: -60, width: 120, height: 700, color: violet, opacity: 0.92, zIndex: 2 }),
      artwork(id, 28, 28, 460, 420, SEED.gallery),
      artwork(id, 360, 300, 140, 140, SEED.gallery, { id: `${id}-portrait-cut`, variant: "circle", key: "portrait-cut", zIndex: 4 }),
      editable(id, "display", "EXHIBIT", 540, 40, 400, 48, ink, "Syne"),
      title(id, 540, 110, 400, 28, ink, "Syne"),
      text(id, "mark", { x: 540, y: 160, width: 320, font: "Inter", fontSize: 13, color: violet, content: "GALLERY ADMISSION" }),
      shape(id, "meta", { x: 540, y: 200, width: 400, height: 220, color: "#fff", radius: 2, zIndex: 2 }),
      ...column(id, ["holder", "venue", "date", "gate", "class"], 560, 220, 34, 13, ink, 360),
      sponsor(id, 540, 450, 140, 44),
      ...verticalPerforation(id, 968, 24, canvas.height - 48, "#a89bc0"),
      text(id, "admit", {
        x: 1010,
        y: 40,
        width: 220,
        font: "Syne",
        fontSize: 22,
        color: "#f8f6f2",
        letterSpacing: "0.1em",
        content: "ADMIT ONE",
      }),
      ...column(id, ["section", "row", "seat"], 1010, 110, 44, 16, "#f8f6f2", 220),
      ...qrPlate(id, 1048, 500, 140, 12),
      grain(id, canvas, 0.12),
    ];
  }
  return [
    shape(id, "slash", { x: 360, y: -20, width: 80, height: 420, color: violet, opacity: 0.9, zIndex: 2 }),
    artwork(id, 16, 12, 320, 180, SEED.gallery),
    title(id, 360, 20, 300, 20, ink, "Syne"),
    ...splitFields(id, 360, 60, 18, 12, ink, 180),
    sponsor(id, 360, 220, 100, 36),
    ...qrPlate(id, 668, 260, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "atelier-headliner-billboard": headliner,
  "atelier-type-riot": typeRiot,
  "atelier-premiere-strip": premiere,
  "atelier-match-collectible": matchCollectible,
  "atelier-race-lane": raceLane,
  "atelier-editorial-vip": editorialVip,
  "atelier-runway-minimal": runway,
  "atelier-ankara-field": ankaraField,
  "atelier-carnival-ink": carnivalInk,
  "atelier-delegate-grid": delegateGrid,
  "atelier-vinyl-retro": vinylRetro,
  "atelier-gallery-slash": gallerySlash,
};

function entry(
  partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "category" | "tokens" | "contrast"> & {
    accessibilityContrast?: PremiumTemplate["accessibility"]["contrast"];
  },
): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "atelier",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: {
      contrast: partial.accessibilityContrast ?? "light-on-dark",
      minBodyPx: 12,
      motion: "optional-reduced-motion",
    },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

function contrastKeys(surface: string, keys: string[] = ["mark", "title", "holder", "venue", "date", "gate", "section", "row", "seat", "class"]) {
  return keys.map((blockKey) => ({ blockKey, surface }));
}

const META = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"] as const;

export const ATELIER_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "atelier-headliner-billboard",
    title: "Headliner Billboard",
    description: "Artist-led concert ticket — performance photography over an editorial nameplate.",
    style: "atelier-concert-billboard",
    category: "Concert",
    tokens: { background: "#120e18", accent: "#ff5c39", ink: "#f4efe6", muted: "#d9d0c4", headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#120e18", ["mark", "title", "note", "admit", ...META]),
      ...contrastKeys("#1c1624", [...META]),
      ...contrastKeys("#f7f1e8", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-type-riot",
    title: "Type Riot",
    description: "Experimental typography concert pass with Bauhaus accent bars.",
    style: "atelier-type-experimental",
    category: "Concert",
    tokens: { background: "#f7f4ef", accent: "#9f1239", ink: "#161616", muted: "#5c564f", headingFont: "Bebas Neue", bodyFont: "Space Grotesk" },
    contrast: [
      ...contrastKeys("#f7f4ef", ["display", "display2", "title", "admit", "ga", ...META]),
      ...contrastKeys("#ffffff", [...META]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
  entry({
    id: "atelier-premiere-strip",
    title: "Premiere Strip",
    description: "Cinematic movie premiere with letterbox framing and brass rules.",
    style: "atelier-cinema-letterbox",
    category: "Cinema",
    tokens: { background: "#0a0a0c", accent: "#c4a574", ink: "#d9d2c6", muted: "#d9d2c6", headingFont: "Playfair Display", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#1c1418", ["mark", "title", ...META]),
      ...contrastKeys("#0a0a0c", ["mark", "title"]),
      ...contrastKeys("#f4efe6", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-match-collectible",
    title: "Match Collectible",
    description: "Collectible football match ticket with diagonal identity fields and crest seal.",
    style: "atelier-football-collectible",
    category: "Sports",
    tokens: { background: "#07111c", accent: "#f6c453", ink: "#f4f7fb", muted: "#f4f7fb", headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#f6c453", ["monogram"]),
      ...contrastKeys("#0e7a4b", ["mark", "title", ...META]),
      ...contrastKeys("#07111c", ["mark", "title"]),
      ...contrastKeys("#f4f7fb", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-race-lane",
    title: "Race Lane",
    description: "Modern sporting session pass with lane stripes and athletic sans.",
    style: "atelier-sport-lanes",
    category: "Sports",
    tokens: { background: "#0b1220", accent: "#ff6b2c", ink: "#f4f7fb", muted: "#c5d0dc", headingFont: "Space Grotesk", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#0b1220", ["mark", "title"]),
      ...contrastKeys("#121a2c", [...META]),
      ...contrastKeys("#f2f6fb", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-editorial-vip",
    title: "Editorial VIP",
    description: "Luxury editorial VIP pass in teal, cream, and coral — not black and gold.",
    style: "atelier-luxury-editorial",
    category: "Luxury",
    tokens: { background: "#0d3d4a", accent: "#e07a5f", ink: "#f6f1e8", muted: "#1c2a2e", headingFont: "Cormorant Garamond", bodyFont: "Libre Franklin" },
    contrast: [
      ...contrastKeys("#0d3d4a", ["mark", "issue"]),
      ...contrastKeys("#0a303a", ["mark", "issue"]),
      ...contrastKeys("#f6f1e8", ["title", "admit", ...META]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
  entry({
    id: "atelier-runway-minimal",
    title: "Runway Minimal",
    description: "Minimalist fashion show pass with white space and vertical season mark.",
    style: "atelier-fashion-minimal",
    category: "Fashion",
    tokens: { background: "#f7f5f2", accent: "#161616", ink: "#161616", muted: "#9a8f84", headingFont: "Syne", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#f7f5f2", ["season", "mark", "title"]),
      ...contrastKeys("#ffffff", [...META]),
      ...contrastKeys("#161616", ["admit", "section", "row", "seat"]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
  entry({
    id: "atelier-ankara-field",
    title: "Ankara Field",
    description: "Contemporary African cultural festival ticket with original geometric pattern field.",
    style: "atelier-african-cultural",
    category: "Festival",
    tokens: { background: "#1b1630", accent: "#c45c26", ink: "#f3e6c8", muted: "#f3e6c8", headingFont: "Fraunces", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#1b1630", ["mark", "title"]),
      ...contrastKeys("#2f5d50", [...META]),
      ...contrastKeys("#f3e6c8", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-carnival-ink",
    title: "Carnival Ink",
    description: "Expressive festival ticket built from bold print color blocks.",
    style: "atelier-festival-ink",
    category: "Festival",
    tokens: { background: "#141833", accent: "#ff4d6d", ink: "#f8f7ff", muted: "#ffd166", headingFont: "Abril Fatface", bodyFont: "Oswald" },
    contrast: [
      ...contrastKeys("#ff4d6d", ["display"]),
      ...contrastKeys("#ffd166", ["display"]),
      ...contrastKeys("#141833", ["mark", "title"]),
      ...contrastKeys("#1c2240", [...META]),
      ...contrastKeys("#ffd166", ["admit", "section", "row", "seat"]),
    ],
  }),
  entry({
    id: "atelier-delegate-grid",
    title: "Delegate Grid",
    description: "Professional conference pass on a Swiss grid with badge photography.",
    style: "atelier-conference-grid",
    category: "Conference",
    tokens: { background: "#f4f7fa", accent: "#0c4a5e", ink: "#12343c", muted: "#5a7a88", headingFont: "IBM Plex Sans", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#d7e3ea", ["mark", "title", "note", "access", ...META]),
      ...contrastKeys("#0c4a5e", ["admit", "section", "row", "seat"]),
      ...contrastKeys("#0c4a5e", ["access"]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
  entry({
    id: "atelier-vinyl-retro",
    title: "Vinyl Retro",
    description: "Retro entertainment stub on cream stock with perforation metaphor.",
    style: "atelier-retro-stub",
    category: "Concert",
    tokens: { background: "#f3e8d4", accent: "#b33a3a", ink: "#1c140e", muted: "#2c4a6e", headingFont: "Bebas Neue", bodyFont: "Cormorant Garamond" },
    contrast: [
      ...contrastKeys("#f3e8d4", ["mark", "title", "stamp"]),
      ...contrastKeys("#fff8ec", [...META]),
      ...contrastKeys("#2c4a6e", ["admit", "section", "row", "seat"]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
  entry({
    id: "atelier-gallery-slash",
    title: "Gallery Slash",
    description: "Avant-garde art exhibition ticket with asymmetric slash and experimental type.",
    style: "atelier-gallery-avant",
    category: "Exhibition",
    tokens: { background: "#f8f6f2", accent: "#6b5b95", ink: "#111111", muted: "#6b5b95", headingFont: "Syne", bodyFont: "Inter" },
    contrast: [
      ...contrastKeys("#f8f6f2", ["display", "mark", "title"]),
      ...contrastKeys("#ffffff", [...META]),
      ...contrastKeys("#6b5b95", ["admit", "section", "row", "seat"]),
    ],
    accessibilityContrast: "dark-on-light",
  }),
];

export function atelierBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function atelierContrastSurface(id: string, format: TicketFormatId, blockKey: string): string | null {
  if (id === "atelier-editorial-vip" && ["title", "holder", "venue", "date", "gate", "section", "row", "seat", "class"].includes(blockKey)) {
    return "#f6f1e8";
  }
  if (id === "atelier-delegate-grid" && blockKey === "access" && format === "portrait") return "#0c4a5e";
  if (id === "atelier-match-collectible" && format === "portrait" && ["mark", "title", ...BODY].includes(blockKey as (typeof BODY)[number] | "mark" | "title")) {
    return "#0e7a4b";
  }
  if (id === "atelier-match-collectible" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#f4f7fb";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#0e7a4b";
    if (["mark", "title"].includes(blockKey)) return "#07111c";
    if (blockKey === "monogram") return "#f6c453";
  }
  if (id === "atelier-ankara-field" && format === "portrait" && BODY.includes(blockKey as (typeof BODY)[number])) return "#2f5d50";
  if (id === "atelier-headliner-billboard" && format === "landscape") {
    if (["admit", "seat-label", "row-label", "section-label", "seat", "row", "section"].includes(blockKey)) return "#f7f1e8";
    if (["venue", "date", "gate", "class", "holder"].includes(blockKey)) return "#1c1624";
    if (["mark", "title", "note"].includes(blockKey)) return "#120e18";
  }
  if (id === "atelier-headliner-billboard" && format === "compact") {
    if (["admit"].includes(blockKey)) return "#f7f1e8";
    if (["title", "holder", "venue", "date", "gate", "section", "row", "seat", "class", "mark"].includes(blockKey)) return "#120e18";
  }
  if (id === "atelier-headliner-billboard" && format === "portrait") {
    if (["venue", "date", "gate", "class", "holder", "section", "row", "seat"].includes(blockKey)) return "#1c1624";
  }
  if (id === "atelier-type-riot") {
    if (["admit", "ga"].includes(blockKey)) return "#fffdf8";
    if (["section", "row", "seat"].includes(blockKey) && format === "landscape") return "#fffdf8";
    return "#f7f4ef";
  }
  if (id === "atelier-premiere-strip" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#f4efe6";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#1c1418";
    if (["mark", "title"].includes(blockKey)) return "#0a0a0c";
  }
  if (id === "atelier-race-lane" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#f2f6fb";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#121a2c";
    if (["mark", "title"].includes(blockKey)) return "#0b1220";
  }
  if (id === "atelier-editorial-vip" && format === "landscape") {
    if (["admit", "section", "row", "seat", "title", ...BODY].includes(blockKey)) return "#f6f1e8";
    if (["mark", "issue"].includes(blockKey)) return "#0a303a";
  }
  if (id === "atelier-runway-minimal" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#161616";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#ffffff";
    if (["season", "mark", "title"].includes(blockKey)) return "#f7f5f2";
  }
  if (id === "atelier-ankara-field" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#f3e6c8";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#2f5d50";
    if (["mark", "title"].includes(blockKey)) return "#1b1630";
  }
  if (id === "atelier-carnival-ink" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#ffd166";
    if (blockKey === "display") return "#ff4d6d";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#1c2240";
    if (["mark", "title"].includes(blockKey)) return "#141833";
  }
  if (id === "atelier-delegate-grid" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#0c4a5e";
    if (["mark", "title", "note", "access", ...BODY].includes(blockKey)) return "#d7e3ea";
  }
  if (id === "atelier-vinyl-retro" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#2c4a6e";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#fff8ec";
    if (["mark", "title", "stamp"].includes(blockKey)) return "#f3e8d4";
  }
  if (id === "atelier-gallery-slash" && format === "landscape") {
    if (["admit", "section", "row", "seat"].includes(blockKey)) return "#6b5b95";
    if ([...BODY].includes(blockKey as (typeof BODY)[number])) return "#ffffff";
    if (["display", "mark", "title"].includes(blockKey)) return "#f8f6f2";
  }
  return null;
}

export const atelierModule: CollectionModule = {
  collectionId: "atelier",
  templates: ATELIER_TEMPLATES,
  blocks: atelierBlocks,
  contrastSurface: atelierContrastSurface,
};
