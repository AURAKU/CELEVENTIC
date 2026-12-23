import type { TemplateBlock } from "@/types/template-engine";
import { artwork, column, editable, locked, qrPlate, shape, splitFields, sponsor, text, title, BODY } from "./blocks";
import type { PremiumTemplate, TicketFormatId } from "./types";

/**
 * Celeventic Future. Technology, gaming, and futuristic experiences.
 * Category Technology, version 1. Publication is stored on each template.
 * Register later by importing futureModule into the catalog index.
 */

const VOID = "#07111c";
const SKY = "#d7ecff";
const ON_SKY = "#0c1c2e";
const HORIZON_INK = "#eef6ff";
const HORIZON_MUTED = "#c5d7ea";
const SUN = "#f2c14e";
const TOWER = "#163044";
const HORIZON_LINE = "#7ec8ff";

const CABINET = "#120814";
const MARQUEE = "#ffe56a";
const ON_MARQUEE = "#1a1206";
const ARCADE_INK = "#f6eef8";
const ARCADE_MUTED = "#e4d4ea";
const BEZEL = "#5c2a78";
const COIN = "#f0c14b";
const STICK = "#e7d4ff";
const BASE = "#3a1848";

const BOARD = "#071a14";
const BOARD_INK = "#e9fff4";
const BOARD_MUTED = "#c6ead8";
const TRACE = "#1f8a62";
const CHIP = "#12382f";
const NODE = "#3dffb0";
const BUS = "#c8f54a";

const NIGHT = "#070b16";
const COUNTDOWN = "#f4f1ea";
const ON_COUNT = "#1a120e";
const PAD_INK = "#eef3fb";
const PAD_MUTED = "#d5deea";
const GANTRY = "#8ea0b5";
const PAD = "#243044";
const EXHAUST = "#ff6b2c";
const NOSE = "#e8eef6";

const FIELD = "#070d18";
const SIGNAL_INK = "#e7f7ff";
const SIGNAL_MUTED = "#c9e4f2";
const MAST = "#8aa0b8";
const DISH = "#d5deea";
const WAVE = "#49e0ff";

type Canvas = { width: number; height: number };
const DECK = ["holder", "venue", "date", "gate", "section", "row", "seat"] as const;

function horizon(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 176, color: SKY, zIndex: 2 }),
      shape(id, "sun", { x: 28, y: 24, width: 112, height: 112, color: SUN, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "horizon", { x: 0, y: 176, width: canvas.width, height: 12, color: HORIZON_LINE, zIndex: 4 }),
      shape(id, "tower-a", { x: 48, y: 720, width: 28, height: 88, color: TOWER, zIndex: 4 }),
      shape(id, "tower-b", { x: 92, y: 680, width: 36, height: 128, color: TOWER, zIndex: 4 }),
      shape(id, "tower-c", { x: 144, y: 740, width: 24, height: 68, color: TOWER, zIndex: 4 }),
      text(id, "mark", { x: 168, y: 28, width: 500, font: "Cinzel", fontSize: 14, color: ON_SKY, content: "HORIZON" }),
      title(id, 168, 56, 520, 34, ON_SKY, "Cinzel"),
      editable(id, "billing", "Dawn protocol", 168, 108, 420, 16, ON_SKY, "Cinzel"),
      artwork(id, 36, 208, 648, 600),
      ...splitFields(id, 36, 832, 28, 14, HORIZON_MUTED, 190, 16),
      sponsor(id, 36, 960, 160, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 112, color: SKY, zIndex: 2 }),
      shape(id, "sun", { x: 24, y: 16, width: 80, height: 80, color: SUN, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "horizon", { x: 0, y: 112, width: canvas.width, height: 10, color: HORIZON_LINE, zIndex: 4 }),
      shape(id, "tower-a", { x: 40, y: 420, width: 24, height: 80, color: TOWER, zIndex: 4 }),
      shape(id, "tower-b", { x: 78, y: 390, width: 30, height: 110, color: TOWER, zIndex: 4 }),
      shape(id, "tower-c", { x: 122, y: 440, width: 20, height: 60, color: TOWER, zIndex: 4 }),
      text(id, "mark", { x: 124, y: 12, width: 360, font: "Cinzel", fontSize: 13, color: ON_SKY, content: "HORIZON" }),
      title(id, 124, 32, 720, 28, ON_SKY, "Cinzel"),
      editable(id, "billing", "Dawn protocol", 124, 74, 480, 14, ON_SKY, "Cinzel"),
      artwork(id, 24, 140, 680, 360),
      ...splitFields(id, 24, 520, 24, 13, HORIZON_MUTED, 220, 16),
      sponsor(id, 520, 520, 150, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "sky", { x: 0, y: 0, width: canvas.width, height: 70, color: SKY, zIndex: 2 }),
    shape(id, "sun", { x: 12, y: 8, width: 52, height: 52, color: SUN, variant: "circle", zIndex: 4, motion: "glow" }),
    shape(id, "horizon", { x: 0, y: 70, width: canvas.width, height: 8, color: HORIZON_LINE, zIndex: 4 }),
    shape(id, "tower-a", { x: 24, y: 150, width: 16, height: 38, color: TOWER, zIndex: 4 }),
    shape(id, "tower-b", { x: 48, y: 132, width: 18, height: 56, color: TOWER, zIndex: 4 }),
    shape(id, "tower-c", { x: 74, y: 156, width: 14, height: 32, color: TOWER, zIndex: 4 }),
    text(id, "mark", { x: 76, y: 6, width: 200, font: "Cinzel", fontSize: 12, color: ON_SKY, content: "HORIZON" }),
    title(id, 76, 22, 480, 18, ON_SKY, "Cinzel"),
    editable(id, "billing", "Dawn protocol", 76, 48, 280, 12, ON_SKY, "Cinzel"),
    artwork(id, 16, 88, 500, 100),
    ...splitFields(id, 16, 204, 18, 12, HORIZON_MUTED, 160, 12),
    sponsor(id, 380, 204, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function arcade(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 168, color: MARQUEE, zIndex: 2 }),
      shape(id, "coin", { x: 612, y: 36, width: 72, height: 72, color: COIN, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "bezel", { x: 36, y: 188, width: 648, height: 560, color: BEZEL, variant: "stroke", borderWidth: 10, radius: 12, zIndex: 4 }),
      shape(id, "stick", { x: 36, y: 780, width: 24, height: 140, color: STICK, variant: "pill", zIndex: 4 }),
      shape(id, "base", { x: 20, y: 908, width: 72, height: 22, color: BASE, zIndex: 3 }),
      text(id, "mark", { x: 32, y: 20, width: 280, font: "Oswald", fontSize: 14, color: ON_MARQUEE, content: "ARCADE" }),
      title(id, 32, 44, 540, 30, ON_MARQUEE, "Oswald"),
      locked(id, "class", 32, 88, 16, ON_MARQUEE, 420, "Oswald"),
      editable(id, "billing", "Insert to play", 32, 116, 400, 16, ON_MARQUEE, "Oswald"),
      artwork(id, 52, 204, 616, 528),
      ...column(id, [...DECK], 120, 776, 26, 14, ARCADE_MUTED, 300),
      sponsor(id, 120, 972, 160, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 120, color: MARQUEE, zIndex: 2 }),
      shape(id, "coin", { x: 1176, y: 24, width: 60, height: 60, color: COIN, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "bezel", { x: 24, y: 140, width: 580, height: 360, color: BEZEL, variant: "stroke", borderWidth: 10, radius: 12, zIndex: 4 }),
      shape(id, "stick", { x: 624, y: 168, width: 22, height: 120, color: STICK, variant: "pill", zIndex: 4 }),
      shape(id, "base", { x: 608, y: 276, width: 60, height: 16, color: BASE, zIndex: 3 }),
      text(id, "mark", { x: 28, y: 10, width: 220, font: "Oswald", fontSize: 13, color: ON_MARQUEE, content: "ARCADE" }),
      title(id, 28, 28, 820, 26, ON_MARQUEE, "Oswald"),
      locked(id, "class", 28, 66, 14, ON_MARQUEE, 360, "Oswald"),
      editable(id, "billing", "Insert to play", 28, 88, 400, 13, ON_MARQUEE, "Oswald"),
      artwork(id, 40, 156, 548, 328),
      ...column(id, [...DECK], 700, 148, 22, 14, ARCADE_MUTED, 320),
      sponsor(id, 24, 548, 160, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "marquee", { x: 0, y: 0, width: canvas.width, height: 84, color: MARQUEE, zIndex: 2 }),
    shape(id, "coin", { x: 724, y: 14, width: 46, height: 46, color: COIN, variant: "circle", zIndex: 4, motion: "glow" }),
    shape(id, "bezel", { x: 16, y: 96, width: 420, height: 100, color: BEZEL, variant: "stroke", borderWidth: 8, radius: 8, zIndex: 4 }),
    shape(id, "stick", { x: 452, y: 108, width: 16, height: 64, color: STICK, variant: "pill", zIndex: 4 }),
    shape(id, "base", { x: 440, y: 164, width: 42, height: 14, color: BASE, zIndex: 3 }),
    text(id, "mark", { x: 16, y: 4, width: 160, font: "Oswald", fontSize: 12, color: ON_MARQUEE, content: "ARCADE" }),
    title(id, 16, 18, 480, 16, ON_MARQUEE, "Oswald"),
    locked(id, "class", 16, 40, 12, ON_MARQUEE, 280, "Oswald"),
    editable(id, "billing", "Insert to play", 16, 58, 260, 12, ON_MARQUEE, "Oswald"),
    artwork(id, 28, 108, 396, 76),
    ...column(id, [...DECK], 16, 212, 16, 12, ARCADE_MUTED, 210),
    sponsor(id, 250, 212, 130, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function circuit(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "trace-h", { x: 20, y: 20, width: 680, height: 6, color: TRACE, zIndex: 2 }),
      shape(id, "trace-v", { x: 20, y: 20, width: 6, height: 940, color: TRACE, zIndex: 2 }),
      shape(id, "node-a", { x: 12, y: 12, width: 22, height: 22, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "node-b", { x: 684, y: 12, width: 22, height: 22, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "chip", { x: 540, y: 44, width: 140, height: 72, color: CHIP, radius: 6, zIndex: 3 }),
      shape(id, "bus", { x: 48, y: 924, width: 400, height: 10, color: BUS, zIndex: 3 }),
      text(id, "mark", { x: 48, y: 40, width: 280, font: "Inter", fontSize: 14, color: BOARD_INK, content: "CIRCUIT" }),
      title(id, 48, 64, 460, 32, BOARD_INK, "Inter"),
      editable(id, "billing", "Board revision", 48, 112, 400, 16, BOARD_MUTED, "Inter"),
      artwork(id, 48, 156, 632, 620),
      ...splitFields(id, 48, 800, 28, 14, BOARD_MUTED, 190, 16),
      sponsor(id, 48, 956, 160, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "trace-h", { x: 16, y: 16, width: 980, height: 6, color: TRACE, zIndex: 2 }),
      shape(id, "trace-v", { x: 16, y: 16, width: 6, height: 520, color: TRACE, zIndex: 2 }),
      shape(id, "node-a", { x: 8, y: 8, width: 22, height: 22, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "node-b", { x: 980, y: 8, width: 22, height: 22, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
      shape(id, "chip", { x: 1040, y: 36, width: 200, height: 90, color: CHIP, radius: 6, zIndex: 3 }),
      shape(id, "bus", { x: 48, y: 668, width: 980, height: 10, color: BUS, zIndex: 3 }),
      text(id, "mark", { x: 48, y: 36, width: 240, font: "Inter", fontSize: 13, color: BOARD_INK, content: "CIRCUIT" }),
      title(id, 48, 56, 700, 30, BOARD_INK, "Inter"),
      editable(id, "billing", "Board revision", 48, 100, 420, 15, BOARD_MUTED, "Inter"),
      artwork(id, 48, 148, 640, 380),
      ...splitFields(id, 720, 160, 26, 14, BOARD_MUTED, 200, 16),
      sponsor(id, 48, 548, 160, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "trace-h", { x: 12, y: 12, width: 520, height: 5, color: TRACE, zIndex: 2 }),
    shape(id, "trace-v", { x: 12, y: 12, width: 5, height: 200, color: TRACE, zIndex: 2 }),
    shape(id, "node-a", { x: 6, y: 6, width: 16, height: 16, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
    shape(id, "node-b", { x: 520, y: 6, width: 16, height: 16, color: NODE, variant: "circle", zIndex: 4, motion: "glow" }),
    shape(id, "chip", { x: 560, y: 16, width: 88, height: 52, color: CHIP, radius: 4, zIndex: 3 }),
    shape(id, "bus", { x: 28, y: 196, width: 400, height: 8, color: BUS, zIndex: 3 }),
    text(id, "mark", { x: 32, y: 24, width: 200, font: "Inter", fontSize: 12, color: BOARD_INK, content: "CIRCUIT" }),
    title(id, 32, 40, 480, 18, BOARD_INK, "Inter"),
    editable(id, "billing", "Board revision", 32, 64, 280, 12, BOARD_MUTED, "Inter"),
    artwork(id, 32, 88, 500, 96),
    ...splitFields(id, 32, 216, 18, 12, BOARD_MUTED, 145, 12),
    sponsor(id, 370, 216, 110, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function launchpad(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "countdown", { x: 0, y: 0, width: canvas.width, height: 168, color: COUNTDOWN, zIndex: 2 }),
      shape(id, "nose", { x: 604, y: 28, width: 80, height: 80, color: NOSE, variant: "circle", zIndex: 4 }),
      shape(id, "gantry", { x: 28, y: 184, width: 18, height: 680, color: GANTRY, zIndex: 3 }),
      shape(id, "pad", { x: 28, y: 864, width: 160, height: 16, color: PAD, zIndex: 3 }),
      shape(id, "exhaust", { x: 56, y: 910, width: 140, height: 14, color: EXHAUST, variant: "pill", zIndex: 4, motion: "glow" }),
      text(id, "mark", { x: 36, y: 24, width: 280, font: "Oswald", fontSize: 14, color: ON_COUNT, content: "LAUNCH" }),
      title(id, 36, 48, 520, 32, ON_COUNT, "Oswald"),
      editable(id, "billing", "T minus window", 36, 100, 420, 16, ON_COUNT, "Oswald"),
      artwork(id, 72, 196, 612, 640),
      ...splitFields(id, 220, 860, 26, 14, PAD_MUTED, 130, 12),
      sponsor(id, 220, 980, 150, 44),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "countdown", { x: 0, y: 0, width: canvas.width, height: 116, color: COUNTDOWN, zIndex: 2 }),
      shape(id, "nose", { x: 1160, y: 20, width: 72, height: 72, color: NOSE, variant: "circle", zIndex: 4 }),
      shape(id, "gantry", { x: 32, y: 136, width: 18, height: 380, color: GANTRY, zIndex: 3 }),
      shape(id, "pad", { x: 32, y: 516, width: 170, height: 16, color: PAD, zIndex: 3 }),
      shape(id, "exhaust", { x: 58, y: 540, width: 110, height: 12, color: EXHAUST, variant: "pill", zIndex: 4, motion: "glow" }),
      text(id, "mark", { x: 32, y: 14, width: 240, font: "Oswald", fontSize: 13, color: ON_COUNT, content: "LAUNCH" }),
      title(id, 32, 34, 800, 28, ON_COUNT, "Oswald"),
      editable(id, "billing", "T minus window", 32, 76, 460, 14, ON_COUNT, "Oswald"),
      artwork(id, 220, 140, 620, 360),
      ...splitFields(id, 880, 148, 26, 14, PAD_MUTED, 160, 12),
      sponsor(id, 220, 520, 160, 48),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "countdown", { x: 0, y: 0, width: canvas.width, height: 72, color: COUNTDOWN, zIndex: 2 }),
    shape(id, "nose", { x: 724, y: 12, width: 48, height: 48, color: NOSE, variant: "circle", zIndex: 4 }),
    shape(id, "gantry", { x: 16, y: 84, width: 12, height: 110, color: GANTRY, zIndex: 3 }),
    shape(id, "pad", { x: 16, y: 194, width: 80, height: 12, color: PAD, zIndex: 3 }),
    shape(id, "exhaust", { x: 32, y: 210, width: 52, height: 8, color: EXHAUST, variant: "pill", zIndex: 4, motion: "glow" }),
    text(id, "mark", { x: 16, y: 6, width: 180, font: "Oswald", fontSize: 12, color: ON_COUNT, content: "LAUNCH" }),
    title(id, 16, 22, 520, 18, ON_COUNT, "Oswald"),
    editable(id, "billing", "T minus window", 16, 46, 300, 12, ON_COUNT, "Oswald"),
    artwork(id, 112, 84, 420, 110),
    ...splitFields(id, 16, 228, 18, 12, PAD_MUTED, 150, 12),
    sponsor(id, 360, 228, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

function signal(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] {
  if (format === "portrait") {
    return [
      shape(id, "mast", { x: 668, y: 36, width: 14, height: 400, color: MAST, zIndex: 3 }),
      shape(id, "dish", { x: 608, y: 28, width: 100, height: 100, color: DISH, variant: "circle", zIndex: 4 }),
      shape(id, "wave-a", { x: 500, y: 52, width: 96, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      shape(id, "wave-b", { x: 460, y: 78, width: 136, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      shape(id, "wave-c", { x: 420, y: 104, width: 176, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      text(id, "mark", { x: 32, y: 28, width: 280, font: "Cinzel", fontSize: 14, color: SIGNAL_INK, content: "SIGNAL" }),
      title(id, 32, 52, 360, 32, SIGNAL_INK, "Cinzel"),
      editable(id, "billing", "Carrier lock", 32, 100, 340, 16, SIGNAL_MUTED, "Cinzel"),
      artwork(id, 32, 156, 620, 640),
      ...splitFields(id, 32, 820, 28, 14, SIGNAL_MUTED, 200, 16),
      sponsor(id, 32, 960, 160, 48),
      ...qrPlate(id, 520, 1096, 148, 12),
    ];
  }
  if (format === "landscape") {
    return [
      shape(id, "mast", { x: 36, y: 28, width: 14, height: 340, color: MAST, zIndex: 3 }),
      shape(id, "dish", { x: 16, y: 20, width: 88, height: 88, color: DISH, variant: "circle", zIndex: 4 }),
      shape(id, "wave-a", { x: 120, y: 28, width: 70, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      shape(id, "wave-b", { x: 120, y: 46, width: 110, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      shape(id, "wave-c", { x: 120, y: 64, width: 150, height: 8, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
      text(id, "mark", { x: 320, y: 20, width: 240, font: "Cinzel", fontSize: 13, color: SIGNAL_INK, content: "SIGNAL" }),
      title(id, 320, 40, 680, 28, SIGNAL_INK, "Cinzel"),
      editable(id, "billing", "Carrier lock", 320, 82, 400, 14, SIGNAL_MUTED, "Cinzel"),
      artwork(id, 320, 120, 700, 390),
      ...splitFields(id, 36, 400, 22, 12, SIGNAL_MUTED, 120, 10),
      sponsor(id, 320, 530, 150, 44),
      ...qrPlate(id, 1096, 548, 140, 12),
    ];
  }
  return [
    shape(id, "mast", { x: 14, y: 14, width: 10, height: 120, color: MAST, zIndex: 3 }),
    shape(id, "dish", { x: 8, y: 8, width: 44, height: 44, color: DISH, variant: "circle", zIndex: 4 }),
    shape(id, "wave-a", { x: 60, y: 14, width: 48, height: 6, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
    shape(id, "wave-b", { x: 60, y: 28, width: 78, height: 6, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
    shape(id, "wave-c", { x: 60, y: 42, width: 108, height: 6, color: WAVE, variant: "pill", zIndex: 4, motion: "glow" }),
    text(id, "mark", { x: 200, y: 8, width: 180, font: "Cinzel", fontSize: 12, color: SIGNAL_INK, content: "SIGNAL" }),
    title(id, 200, 24, 420, 18, SIGNAL_INK, "Cinzel"),
    editable(id, "billing", "Carrier lock", 200, 48, 240, 12, SIGNAL_MUTED, "Cinzel"),
    artwork(id, 36, 76, 480, 110),
    ...splitFields(id, 16, 200, 18, 12, SIGNAL_MUTED, 150, 12),
    sponsor(id, 360, 200, 120, 40),
    ...qrPlate(id, 668, 268, 112, 8),
  ];
}

const LAYOUTS: Record<string, (id: string, format: TicketFormatId, canvas: Canvas) => TemplateBlock[]> = {
  "future-horizon": horizon,
  "future-arcade": arcade,
  "future-circuit": circuit,
  "future-launchpad": launchpad,
  "future-signal": signal,
};

function entry(
  partial: Pick<PremiumTemplate, "id" | "title" | "description" | "style" | "tokens" | "contrast">,
): PremiumTemplate {
  return {
    ...partial,
    version: 1,
    collectionId: "future",
    category: "Technology",
    formats: ["portrait", "landscape", "compact"],
    publication: "published",
    accessibility: { contrast: "light-on-dark", minBodyPx: 12, motion: "optional-reduced-motion" },
    responsive: { mobileReadable: true, formats: ["portrait", "landscape", "compact"] },
    marketplace: { eligible: true, payments: "not-in-this-phase" },
  };
}

const on = (keys: readonly string[], surface: string) => keys.map((blockKey) => ({ blockKey, surface }));
const cast = ["mark", "title", "billing"] as const;

export const FUTURE_TEMPLATES: PremiumTemplate[] = [
  entry({
    id: "future-horizon",
    title: "Horizon Gate",
    description: "A dawn sky and sun sit on a horizon line, with three towers rising through the lower edge of the view.",
    style: "future-skyline",
    tokens: { background: VOID, accent: SUN, ink: HORIZON_INK, muted: HORIZON_MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [...on(cast, SKY), ...on(BODY, VOID)],
  }),
  entry({
    id: "future-arcade",
    title: "Arcade Cabinet",
    description: "A lit marquee, coin, screen bezel, and joystick frame a single control-deck column.",
    style: "future-cabinet",
    tokens: { background: CABINET, accent: MARQUEE, ink: ARCADE_INK, muted: ARCADE_MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [...on([...cast, "class"], MARQUEE), ...on(DECK, CABINET)],
  }),
  entry({
    id: "future-circuit",
    title: "Circuit Board",
    description: "Orthogonal traces meet two nodes, a chip, and a solder bus around the board photograph.",
    style: "future-pcb",
    tokens: { background: BOARD, accent: NODE, ink: BOARD_INK, muted: BOARD_MUTED, headingFont: "Inter", bodyFont: "Inter" },
    contrast: [...on([...cast, ...BODY], BOARD)],
  }),
  entry({
    id: "future-launchpad",
    title: "Launch Pad",
    description: "A countdown header, nose cone, gantry mast, pad, and exhaust plume bracket the vehicle photograph.",
    style: "future-gantry",
    tokens: { background: NIGHT, accent: EXHAUST, ink: PAD_INK, muted: PAD_MUTED, headingFont: "Oswald", bodyFont: "Inter" },
    contrast: [...on(cast, COUNTDOWN), ...on(BODY, NIGHT)],
  }),
  entry({
    id: "future-signal",
    title: "Signal Array",
    description: "A transmitter mast and dish throw three signal bars across the dark field beside the broadcast image.",
    style: "future-broadcast",
    tokens: { background: FIELD, accent: WAVE, ink: SIGNAL_INK, muted: SIGNAL_MUTED, headingFont: "Cinzel", bodyFont: "Inter" },
    contrast: [...on([...cast, ...BODY], FIELD)],
  }),
];

export function futureBlocks(id: string, format: TicketFormatId, canvas: Canvas): TemplateBlock[] | null {
  return LAYOUTS[id]?.(id, format, canvas) ?? null;
}

export function futureContrastSurface(_id: string, _format: TicketFormatId, _blockKey: string): string | null {
  return null;
}

export const futureModule = {
  collectionId: "future" as const,
  templates: FUTURE_TEMPLATES,
  blocks: futureBlocks,
  contrastSurface: futureContrastSurface,
};
