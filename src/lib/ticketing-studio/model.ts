import type { TemplateBlock, TemplateCanvas, TemplateSchema } from "@/types/template-engine";

export const TICKET_DESIGN_KIND = "ticket-design-v1" as const;
export const TICKET_PRODUCT_TYPE = "TICKET_DESIGN" as const;
export const TICKET_QR_PREVIEW_PAYLOAD = "celeventic-ticket-design-preview";
export const QR_MIN_SIZE = 96;
export const VERSION_LIMIT = 20;
export const HISTORY_LIMIT = 40;
export const DOCUMENT_BYTE_LIMIT = 500_000;

export const TICKET_FORMATS = {
  portrait: { width: 720, height: 1280, label: "Portrait" },
  landscape: { width: 1280, height: 720, label: "Landscape" },
  compact: { width: 800, height: 400, label: "Compact" },
} as const;

export type TicketFormat = keyof typeof TICKET_FORMATS;

export const TICKET_TEMPLATES = [
  { id: "concert", label: "Concert", background: "#0b1220", accent: "#f5c16c", ink: "#f8fafc", muted: "#cbd5e1" },
  { id: "cinema", label: "Cinema", background: "#140b12", accent: "#fb7185", ink: "#fff1f2", muted: "#fecdd3" },
  { id: "sports", label: "Sports", background: "#052e16", accent: "#4ade80", ink: "#f0fdf4", muted: "#bbf7d0" },
  { id: "theatre", label: "Theatre", background: "#1c1024", accent: "#e9d5ff", ink: "#faf5ff", muted: "#ddd6fe" },
  { id: "festival", label: "Festival", background: "#3b0764", accent: "#fde047", ink: "#fffbeb", muted: "#fde68a" },
  { id: "conference", label: "Conference", background: "#0f172a", accent: "#38bdf8", ink: "#f8fafc", muted: "#bae6fd" },
  { id: "vip", label: "VIP", background: "#1a1408", accent: "#d4af37", ink: "#fffbeb", muted: "#fde68a" },
] as const;

export type TicketTemplateKind = (typeof TICKET_TEMPLATES)[number]["id"];

export const LOCKED_TICKET_FIELDS = [
  { key: "holder", variable: "{{ticket_holder}}", label: "Ticket holder" },
  { key: "event", variable: "{{event_title}}", label: "Event" },
  { key: "venue", variable: "{{venue}}", label: "Venue" },
  { key: "date", variable: "{{event_date}}", label: "Date" },
  { key: "gate", variable: "{{entry_gate}}", label: "Gate" },
  { key: "section", variable: "{{section}}", label: "Section" },
  { key: "row", variable: "{{row}}", label: "Row" },
  { key: "seat", variable: "{{seat}}", label: "Seat" },
  { key: "class", variable: "{{ticket_class}}", label: "Ticket class" },
] as const;

const LOCKED_VARIABLES = new Set<string>(LOCKED_TICKET_FIELDS.map((field) => field.variable));
const FORBIDDEN_KEYS = new Set([
  "price",
  "ticketOrderId",
  "admissionToken",
  "ledgerId",
  "paymentId",
  "ownerId",
  "inventory",
]);

export interface EditorSnapshot {
  format: TicketFormat;
  templateKind: TicketTemplateKind;
  schema: TemplateSchema;
}

export interface HistoryState {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
}

export interface TicketDesignVersion {
  id: string;
  label: string;
  savedAt: string;
  snapshot: EditorSnapshot;
}

export interface TicketDesignDocument {
  kind: typeof TICKET_DESIGN_KIND;
  name: string;
  snapshot: EditorSnapshot;
  versions: TicketDesignVersion[];
  updatedAt: string;
}

export type AlignEdge = "left" | "center" | "right" | "top" | "middle" | "bottom";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function palette(kind: TicketTemplateKind) {
  return TICKET_TEMPLATES.find((item) => item.id === kind) ?? TICKET_TEMPLATES[0];
}

function isFormat(value: unknown): value is TicketFormat {
  return value === "portrait" || value === "landscape" || value === "compact";
}

function isTemplateKind(value: unknown): value is TicketTemplateKind {
  return TICKET_TEMPLATES.some((item) => item.id === value);
}

function containsForbidden(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== "object" || depth > 8) return false;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (containsForbidden(nested, depth + 1)) return true;
  }
  return false;
}

function blockSize(block: TemplateBlock): { width: number; height: number } {
  if (block.type === "qr") {
    const size = block.size ?? QR_MIN_SIZE;
    return { width: size, height: size };
  }
  return { width: block.width ?? 120, height: block.height ?? 48 };
}

export function clampBlock(block: TemplateBlock, canvas: Pick<TemplateCanvas, "width" | "height">): TemplateBlock {
  const next = { ...block };
  const box = blockSize(next);
  const maxX = Math.max(0, canvas.width - (next.type === "text" ? 8 : box.width));
  const maxY = Math.max(0, canvas.height - (next.type === "text" ? next.fontSize ?? 16 : box.height));
  next.x = Math.round(Math.min(maxX, Math.max(0, next.x)));
  next.y = Math.round(Math.min(maxY, Math.max(0, next.y)));
  if (next.type === "qr") {
    const fitted = Math.max(QR_MIN_SIZE, Math.min(next.size ?? QR_MIN_SIZE, canvas.width - 32, canvas.height - 32));
    next.size = fitted;
    next.width = fitted;
    next.height = fitted;
    next.locked = true;
    next.variable = "{{qr_credential}}";
  }
  return next;
}

function fieldBlock(
  kind: TicketTemplateKind,
  key: string,
  variable: string,
  label: string,
  x: number,
  y: number,
  fontSize: number,
  color: string,
  zIndex: number
): TemplateBlock {
  return {
    id: `${kind}-${key}`,
    type: "text",
    key,
    x,
    y,
    font: "Inter",
    fontSize,
    color,
    align: "left",
    content: `${label}  ${variable}`,
    variable,
    locked: true,
    zIndex,
  };
}

export function createTicketSnapshot(kind: TicketTemplateKind, format: TicketFormat): EditorSnapshot {
  const theme = palette(kind);
  const canvas = TICKET_FORMATS[format];
  const compact = format === "compact";
  const portrait = format === "portrait";
  const margin = compact ? 28 : 48;
  const qrSize = compact ? 112 : portrait ? 188 : 168;
  const titleSize = compact ? 22 : portrait ? 40 : 34;
  const bodySize = compact ? 14 : 16;
  const step = compact ? 24 : portrait ? 34 : 30;
  const left = margin;
  const textWidth = portrait ? canvas.width - margin * 2 : canvas.width - margin * 2 - qrSize - 36;
  let y = portrait ? 190 : compact ? 96 : 170;
  const fields = LOCKED_TICKET_FIELDS.filter((field) => (compact ? ["holder", "event", "gate", "seat", "class"].includes(field.key) : true));
  const blocks: TemplateBlock[] = [
    {
      id: `${kind}-frame`,
      type: "frame",
      key: "frame",
      x: 16,
      y: 16,
      width: canvas.width - 32,
      height: canvas.height - 32,
      color: theme.accent,
      zIndex: 1,
    },
    {
      id: `${kind}-mark`,
      type: "text",
      key: "mark",
      x: left,
      y: compact ? 36 : 56,
      font: "Inter",
      fontSize: compact ? 12 : 14,
      color: theme.accent,
      align: "left",
      content: theme.label.toUpperCase(),
      zIndex: 3,
    },
    {
      id: `${kind}-title`,
      type: "text",
      key: "title",
      x: left,
      y: compact ? 44 : 68,
      width: textWidth,
      font: "Playfair Display",
      fontSize: titleSize,
      color: theme.ink,
      align: "left",
      content: "{{event_title}}",
      variable: "{{event_title}}",
      locked: true,
      zIndex: 4,
    },
    {
      id: `${kind}-artwork`,
      type: "image",
      key: "artwork",
      x: margin,
      y: portrait ? 860 : compact ? 250 : 470,
      width: portrait ? canvas.width - margin * 2 : compact ? 220 : 360,
      height: portrait ? 180 : compact ? 96 : 140,
      zIndex: 2,
    },
    {
      id: `${kind}-qr`,
      type: "qr",
      key: "qr",
      x: canvas.width - margin - qrSize,
      y: portrait ? canvas.height - margin - qrSize : Math.round((canvas.height - qrSize) / 2),
      size: qrSize,
      width: qrSize,
      height: qrSize,
      locked: true,
      variable: "{{qr_credential}}",
      zIndex: 6,
    },
  ];

  for (const field of fields) {
    if (field.key === "event") continue;
    blocks.push(fieldBlock(kind, field.key, field.variable, field.label, left, y, field.key === "holder" ? bodySize + 2 : bodySize, field.key === "holder" ? theme.ink : theme.muted, 5));
    y += step;
  }

  const schema: TemplateSchema = {
    name: `${theme.label} ticket`,
    category: kind,
    style: "ticket-studio",
    productType: TICKET_PRODUCT_TYPE,
    canvas: { width: canvas.width, height: canvas.height, background: theme.background },
    blocks: blocks.map((block) => clampBlock(block, canvas)),
    colorPalette: { background: theme.background, accent: theme.accent, ink: theme.ink },
    fontPairing: { heading: "Playfair Display", body: "Inter" },
    variables: ["{{qr_credential}}", ...LOCKED_TICKET_FIELDS.map((field) => field.variable)],
  };

  return { format, templateKind: kind, schema };
}

export function historyInit(present: EditorSnapshot): HistoryState {
  return { past: [], present: clone(present), future: [] };
}

export function historyPush(history: HistoryState, next: EditorSnapshot): HistoryState {
  if (JSON.stringify(history.present) === JSON.stringify(next)) return history;
  return {
    past: [...history.past, clone(history.present)].slice(-HISTORY_LIMIT),
    present: clone(next),
    future: [],
  };
}

export function historyUndo(history: HistoryState): HistoryState {
  const previous = history.past[history.past.length - 1];
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: clone(previous),
    future: [clone(history.present), ...history.future].slice(0, HISTORY_LIMIT),
  };
}

export function historyRedo(history: HistoryState): HistoryState {
  const next = history.future[0];
  if (!next) return history;
  return {
    past: [...history.past, clone(history.present)].slice(-HISTORY_LIMIT),
    present: clone(next),
    future: history.future.slice(1),
  };
}

export function patchBlock(snapshot: EditorSnapshot, blockId: string, patch: Partial<TemplateBlock>): EditorSnapshot {
  const blocks = snapshot.schema.blocks.map((block) => {
    if (block.id !== blockId) return block;
    const locked = block.locked === true || block.type === "qr" || (block.variable ? LOCKED_VARIABLES.has(block.variable) : false);
    const next: TemplateBlock = {
      ...block,
      ...patch,
      id: block.id,
      type: block.type,
      key: block.key,
    };
    if (locked) {
      next.content = block.content;
      next.variable = block.variable;
      next.locked = true;
      next.type = block.type;
    }
    if (next.type === "qr") {
      const size = Math.max(QR_MIN_SIZE, Math.round(next.size ?? block.size ?? QR_MIN_SIZE));
      next.size = size;
      next.width = size;
      next.height = size;
    }
    return clampBlock(next, snapshot.schema.canvas);
  });
  return { ...snapshot, schema: { ...snapshot.schema, blocks } };
}

export function moveBlock(snapshot: EditorSnapshot, blockId: string, x: number, y: number): EditorSnapshot {
  return patchBlock(snapshot, blockId, { x, y });
}

export function resizeBlock(snapshot: EditorSnapshot, blockId: string, width: number, height: number): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block) return snapshot;
  if (block.type === "qr") {
    const size = Math.max(QR_MIN_SIZE, Math.round(Math.max(width, height)));
    return patchBlock(snapshot, blockId, { size, width: size, height: size });
  }
  return patchBlock(snapshot, blockId, {
    width: Math.max(24, Math.round(width)),
    height: Math.max(12, Math.round(height)),
  });
}

export function alignBlock(snapshot: EditorSnapshot, blockId: string, edge: AlignEdge): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block) return snapshot;
  const canvas = snapshot.schema.canvas;
  const box = blockSize(block);
  const margin = 24;
  if (block.type === "text" && (edge === "left" || edge === "center" || edge === "right")) {
    const x = edge === "left" ? margin : edge === "center" ? Math.round(canvas.width / 2) : canvas.width - margin;
    return patchBlock(snapshot, blockId, { align: edge, x });
  }
  const patch: Partial<TemplateBlock> = {};
  if (edge === "left") patch.x = margin;
  if (edge === "center") patch.x = Math.round((canvas.width - box.width) / 2);
  if (edge === "right") patch.x = canvas.width - box.width - margin;
  if (edge === "top") patch.y = margin;
  if (edge === "middle") patch.y = Math.round((canvas.height - box.height) / 2);
  if (edge === "bottom") patch.y = canvas.height - box.height - margin;
  return patchBlock(snapshot, blockId, patch);
}

export function restackBlock(snapshot: EditorSnapshot, blockId: string, direction: "up" | "down"): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block) return snapshot;
  const current = block.zIndex ?? 0;
  return patchBlock(snapshot, blockId, { zIndex: current + (direction === "up" ? 1 : -1) });
}

export function nudgeBlock(snapshot: EditorSnapshot, blockId: string, dx: number, dy: number): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block) return snapshot;
  return moveBlock(snapshot, blockId, block.x + dx, block.y + dy);
}

export function changeFormat(snapshot: EditorSnapshot, format: TicketFormat): EditorSnapshot {
  if (snapshot.format === format) return snapshot;
  const next = createTicketSnapshot(snapshot.templateKind, format);
  const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
  next.schema.canvas.background = snapshot.schema.canvas.background;
  next.schema.canvas.backgroundImage = snapshot.schema.canvas.backgroundImage;
  if (artwork?.content) {
    next.schema.blocks = next.schema.blocks.map((block) =>
      block.key === "artwork" ? { ...block, content: artwork.content } : block
    );
  }
  const known = new Set(next.schema.blocks.map((block) => block.id));
  const extras = snapshot.schema.blocks.filter((block) => !known.has(block.id) && !block.id.startsWith(`${snapshot.templateKind}-`));
  next.schema.blocks = [...next.schema.blocks, ...extras.map((block) => clampBlock(block, next.schema.canvas))];
  return next;
}

export function setCanvasBackground(snapshot: EditorSnapshot, background: string): EditorSnapshot {
  return { ...snapshot, schema: { ...snapshot.schema, canvas: { ...snapshot.schema.canvas, background } } };
}

export function addDecoration(snapshot: EditorSnapshot, kind: "text" | "frame" | "divider"): EditorSnapshot {
  const canvas = snapshot.schema.canvas;
  const id = `${kind}-${Date.now().toString(36)}`;
  const block: TemplateBlock =
    kind === "text"
      ? {
          id,
          type: "text",
          key: "note",
          x: 48,
          y: 48,
          font: "Inter",
          fontSize: 18,
          color: "#ffffff",
          align: "left",
          content: "Note",
          zIndex: 7,
        }
      : kind === "frame"
        ? { id, type: "frame", key: "frame", x: 32, y: 32, width: canvas.width - 64, height: canvas.height - 64, color: "#f5c16c", zIndex: 2 }
        : { id, type: "divider", key: "divider", x: 48, y: Math.round(canvas.height / 2), width: Math.round(canvas.width * 0.4), height: 2, color: "#f5c16c", zIndex: 3 };
  return { ...snapshot, schema: { ...snapshot.schema, blocks: [...snapshot.schema.blocks, clampBlock(block, canvas)] } };
}

export function removeBlock(snapshot: EditorSnapshot, blockId: string): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block || block.locked || block.type === "qr") return snapshot;
  return { ...snapshot, schema: { ...snapshot.schema, blocks: snapshot.schema.blocks.filter((item) => item.id !== blockId) } };
}

export function recordVersion(versions: TicketDesignVersion[], snapshot: EditorSnapshot, label: string, now = new Date().toISOString()): TicketDesignVersion[] {
  const entry: TicketDesignVersion = {
    id: `v-${now}`,
    label,
    savedAt: now,
    snapshot: clone(snapshot),
  };
  return [entry, ...versions].slice(0, VERSION_LIMIT);
}

export function readTicketDesignDocument(input: unknown): TicketDesignDocument {
  if (!input || typeof input !== "object") throw new Error("Ticket design is missing");
  const raw = input as Record<string, unknown>;
  if (raw.kind !== TICKET_DESIGN_KIND) throw new Error("Unsupported ticket design");
  if (containsForbidden(raw)) throw new Error("Ticket design cannot include pricing, ownership, or admission data");
  const encoded = JSON.stringify(raw);
  if (encoded.length > DOCUMENT_BYTE_LIMIT) throw new Error("Ticket design is too large");
  const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 120) : "Untitled ticket";
  const snapshot = raw.snapshot as EditorSnapshot | undefined;
  if (!snapshot || !isFormat(snapshot.format) || !isTemplateKind(snapshot.templateKind)) {
    throw new Error("Ticket design snapshot is invalid");
  }
  const schema = snapshot.schema;
  if (!schema || schema.productType !== TICKET_PRODUCT_TYPE || !schema.canvas || !Array.isArray(schema.blocks)) {
    throw new Error("Ticket design schema is invalid");
  }
  const expected = TICKET_FORMATS[snapshot.format];
  if (schema.canvas.width !== expected.width || schema.canvas.height !== expected.height) {
    throw new Error("Ticket canvas does not match the selected format");
  }
  const versions = Array.isArray(raw.versions) ? raw.versions.slice(0, VERSION_LIMIT) : [];
  return {
    kind: TICKET_DESIGN_KIND,
    name,
    snapshot: {
      format: snapshot.format,
      templateKind: snapshot.templateKind,
      schema: {
        ...schema,
        productType: TICKET_PRODUCT_TYPE,
        blocks: schema.blocks.map((block) => clampBlock(block, schema.canvas)),
      },
    },
    versions: versions as TicketDesignVersion[],
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

export function syntheticTicketContext() {
  return {
    guest_name: "Ama Serwaa",
    ticket_holder: "Ama Serwaa",
    event_title: "Accra Night Market Live",
    venue: "National Theatre",
    event_date: "12 Dec 2026",
    event_time: "19:30",
    entry_gate: "B",
    section: "Orchestra",
    row: "C",
    seat: "14",
    ticket_class: "VIP",
    ticket_type: "VIP",
    qr_credential: "synthetic-preview-credential",
    qr_code: "synthetic-preview-credential",
  };
}

export function paginateItems<T>(items: T[], page: number, limit: number) {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const pages = Math.max(1, Math.ceil(items.length / safeLimit));
  const safePage = Math.min(pages, Math.max(1, Math.floor(page)));
  const start = (safePage - 1) * safeLimit;
  return {
    items: items.slice(start, start + safeLimit),
    total: items.length,
    page: safePage,
    limit: safeLimit,
    pages,
    hasMore: safePage < pages,
  };
}
