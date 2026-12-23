import type { TemplateBlock, TemplateCanvas, TemplateSchema } from "@/types/template-engine";
import { isPremiumTemplateId, premiumBlueprint, premiumSchema } from "@/lib/ticketing-studio/catalog";

export const TICKET_DESIGN_KIND = "ticket-design-v1" as const;
export const TICKET_PRODUCT_TYPE = "TICKET_DESIGN" as const;
export const TICKET_QR_PREVIEW_PAYLOAD = "celeventic-ticket-design-preview";
export const QR_MIN_SIZE = 96;
/** Keep the protected code off the canvas edge so its quiet zone is not clipped. */
export const QR_EDGE_INSET = 16;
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

export type TicketTemplateKind = (typeof TICKET_TEMPLATES)[number]["id"] | (string & {});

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
const ALLOWED_BLOCK_TYPES = new Set(["text", "qr", "image", "logo", "frame", "divider", "rsvp_button", "pattern_overlay"]);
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
  return typeof value === "string" && (TICKET_TEMPLATES.some((item) => item.id === value) || isPremiumTemplateId(value));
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
  if (next.type === "qr") {
    const inset = QR_EDGE_INSET;
    const maxSize = Math.max(QR_MIN_SIZE, Math.min(canvas.width - inset * 2, canvas.height - inset * 2));
    const requested = Math.round(next.size ?? next.width ?? QR_MIN_SIZE);
    const fitted = Math.max(QR_MIN_SIZE, Math.min(Number.isFinite(requested) ? requested : QR_MIN_SIZE, maxSize));
    next.size = fitted;
    next.width = fitted;
    next.height = fitted;
    next.locked = true;
    next.variable = "{{qr_credential}}";
    delete next.content;
    const maxX = Math.max(inset, canvas.width - fitted - inset);
    const maxY = Math.max(inset, canvas.height - fitted - inset);
    next.x = Math.round(Math.min(maxX, Math.max(inset, Number.isFinite(next.x) ? next.x : inset)));
    next.y = Math.round(Math.min(maxY, Math.max(inset, Number.isFinite(next.y) ? next.y : inset)));
    return next;
  }

  if (next.type === "text") {
    const font = Math.max(8, next.fontSize ?? 16);
    const width = Math.max(0, Number.isFinite(next.width) ? (next.width as number) : 0);
    if (next.align === "center") {
      const half = Math.max(8, width / 2);
      const min = Math.min(half, canvas.width / 2);
      const max = Math.max(min, canvas.width - half);
      next.x = Math.round(Math.min(max, Math.max(min, next.x || 0)));
    } else if (next.align === "right") {
      const min = Math.min(Math.max(8, width), Math.max(8, canvas.width - 8));
      const max = Math.max(min, canvas.width - 8);
      next.x = Math.round(Math.min(max, Math.max(min, next.x || 0)));
    } else {
      const maxX = Math.max(0, canvas.width - Math.max(8, width));
      next.x = Math.round(Math.min(maxX, Math.max(0, next.x || 0)));
    }
    const maxY = Math.max(0, canvas.height - font);
    next.y = Math.round(Math.min(maxY, Math.max(0, next.y || 0)));
    return next;
  }

  const box = blockSize(next);
  const minH = next.type === "divider" ? 1 : 12;
  const minW = next.type === "divider" ? 8 : 12;
  const width = Math.min(Math.max(box.width, minW), canvas.width);
  const height = Math.min(Math.max(box.height, minH), canvas.height);
  if (next.width != null) next.width = width;
  if (next.height != null) next.height = height;
  const drawnW = next.width ?? width;
  const drawnH = next.height ?? height;
  const maxX = Math.max(0, canvas.width - drawnW);
  const maxY = Math.max(0, canvas.height - drawnH);
  next.x = Math.round(Math.min(maxX, Math.max(0, Number.isFinite(next.x) ? next.x : 0)));
  next.y = Math.round(Math.min(maxY, Math.max(0, Number.isFinite(next.y) ? next.y : 0)));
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
  const canvas = TICKET_FORMATS[format];
  if (isPremiumTemplateId(kind)) {
    const premium = premiumBlueprint(kind, format, canvas);
    const blocks = premium?.blocks.map((block) => clampBlock(block, canvas));
    const schema = blocks ? premiumSchema(kind, format, canvas, blocks) : null;
    if (premium && schema) {
      schema.productType = TICKET_PRODUCT_TYPE;
      return { format, templateKind: kind, schema };
    }
  }
  const theme = palette(kind);

  const compact = format === "compact";
  const portrait = format === "portrait";
  const margin = compact ? 24 : 48;
  const qrSize = compact ? 128 : portrait ? 188 : 176;
  const titleSize = compact ? 24 : portrait ? 38 : 34;
  const bodySize = compact ? 14 : 16;
  const step = compact ? 26 : portrait ? 34 : 30;
  const left = margin;
  const textWidth = portrait ? canvas.width - margin * 2 : canvas.width - margin * 2 - qrSize - 40;
  const markY = compact ? 22 : 40;
  const titleY = compact ? 46 : portrait ? 78 : 72;
  const ruleY = titleY + Math.round(titleSize * 1.15) + 12;
  const fieldsY = ruleY + (compact ? 22 : 28);
  const artworkBox = portrait
    ? { x: margin, y: 448, width: canvas.width - margin * 2, height: 500 }
    : compact
      ? { x: margin, y: 248, width: 250, height: 112 }
      : { x: margin, y: 500, width: 620, height: 160 };
  let y = fieldsY;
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
      y: markY,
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
      y: titleY,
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
      id: `${kind}-rule`,
      type: "divider",
      key: "rule",
      x: left,
      y: ruleY,
      width: compact ? 72 : 96,
      height: 2,
      color: theme.accent,
      zIndex: 4,
    },
    {
      id: `${kind}-artwork`,
      type: "image",
      key: "artwork",
      x: artworkBox.x,
      y: artworkBox.y,
      width: artworkBox.width,
      height: artworkBox.height,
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
    blocks.push({
      ...fieldBlock(kind, field.key, field.variable, field.label, left, y, field.key === "holder" ? bodySize + 2 : bodySize, field.key === "holder" ? theme.ink : theme.muted, 5),
      width: textWidth,
    });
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
  const indexed = snapshot.schema.blocks.map((block, index) => ({ block, index }));
  indexed.sort((a, b) => (a.block.zIndex ?? 0) - (b.block.zIndex ?? 0) || a.index - b.index);
  const pos = indexed.findIndex((item) => item.block.id === blockId);
  if (pos < 0) return snapshot;
  const target = direction === "up" ? pos + 1 : pos - 1;
  if (target < 0 || target >= indexed.length) return snapshot;
  const nextOrder = [...indexed];
  const [moved] = nextOrder.splice(pos, 1);
  nextOrder.splice(target, 0, moved);
  const zById = new Map(nextOrder.map((item, index) => [item.block.id, index + 1]));
  return {
    ...snapshot,
    schema: {
      ...snapshot.schema,
      blocks: snapshot.schema.blocks.map((block) => ({ ...block, zIndex: zById.get(block.id) ?? block.zIndex })),
    },
  };
}

/** One undo step for a whole drag or resize. Later samples replace the present snapshot only. */
export function historyCoalesce(history: HistoryState, next: EditorSnapshot, coalescing: boolean): HistoryState {
  if (JSON.stringify(history.present) === JSON.stringify(next)) return history;
  if (!coalescing) return historyPush(history, next);
  return { past: history.past, present: clone(next), future: [] };
}

export function shouldWriteRecovery(state: { hydrated: boolean; recoveryPending: boolean; dirty: boolean }): boolean {
  return state.hydrated && !state.recoveryPending && state.dirty;
}

/**
 * A save that started on an older edit must not clear recovery or retarget the
 * editor after the user has moved on. The in-flight request still finishes.
 */
export function settleSaveResult(input: {
  capturedRevision: number;
  currentRevision: number;
  currentDraftId: string | null;
  draftIdAtStart: string | null;
  mode?: "autosave" | "explicit";
  /** Revision last announced as saved. A later autosave of that same edit must not replace the explicit status. */
  settledRevision?: number;
}): { clearRecovery: boolean; adoptDraftId: boolean; status: "Design saved" | "Autosaved" | null } {
  const mode = input.mode ?? "explicit";
  const alreadySettled = mode === "autosave" && input.settledRevision != null && input.capturedRevision <= input.settledRevision;
  const current = input.capturedRevision === input.currentRevision && !alreadySettled;
  return {
    clearRecovery: current,
    adoptDraftId: input.currentDraftId === input.draftIdAtStart,
    status: current ? (mode === "explicit" ? "Design saved" : "Autosaved") : null,
  };
}

/** Read a draft save response without throwing when the server returns an empty or non-JSON body. */
export function readSaveResponse(status: number, raw: string): { ok: true; id: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  let body: { error?: unknown; data?: { id?: unknown } } | null = null;
  if (trimmed) {
    try {
      body = JSON.parse(trimmed) as { error?: unknown; data?: { id?: unknown } };
    } catch {
      body = null;
    }
  }
  if (status < 200 || status >= 300 || !body) {
    const message = body && typeof body.error === "string" && body.error.trim() ? body.error : `Save failed (${status})`;
    return { ok: false, error: message };
  }
  const id = body.data?.id;
  if (typeof id !== "string" || !id.trim()) return { ok: false, error: "Save failed" };
  return { ok: true, id };
}

export function createSerialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = tail.then(job, job);
    tail = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  };
}

/** Studio guest serial — never a real admission credential. */
export const TICKET_STUDIO_GUEST_PREVIEW_SERIAL = "STUDIO-GUEST-PREVIEW-NOT-VALID";

export function isTicketDesignPreviewPayload(raw: string): boolean {
  const compact = raw.trim().replace(/\s+/g, "");
  if (!compact) return false;
  return (
    compact === TICKET_QR_PREVIEW_PAYLOAD ||
    compact.includes(TICKET_QR_PREVIEW_PAYLOAD) ||
    compact === TICKET_STUDIO_GUEST_PREVIEW_SERIAL ||
    compact.includes(TICKET_STUDIO_GUEST_PREVIEW_SERIAL)
  );
}

export function nudgeBlock(snapshot: EditorSnapshot, blockId: string, dx: number, dy: number): EditorSnapshot {
  const block = snapshot.schema.blocks.find((item) => item.id === blockId);
  if (!block) return snapshot;
  return moveBlock(snapshot, blockId, block.x + dx, block.y + dy);
}

export function changeFormat(snapshot: EditorSnapshot, format: TicketFormat): EditorSnapshot {
  if (snapshot.format === format) return snapshot;
  const next = createTicketSnapshot(snapshot.templateKind, format);
  next.schema.canvas.background = snapshot.schema.canvas.background;
  next.schema.canvas.backgroundImage = snapshot.schema.canvas.backgroundImage;
  const carried = snapshot.schema.blocks.filter((block) => (block.key === "artwork" || block.key === "sponsor") && block.content);
  if (carried.length) {
    next.schema.blocks = next.schema.blocks.map((block) => {
      const match = carried.find((item) => item.key === block.key);
      return match?.content ? { ...block, content: match.content } : block;
    });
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
    id: `v-${now}-${Math.random().toString(36).slice(2, 8)}`,
    label,
    savedAt: now,
    snapshot: clone(snapshot),
  };
  return [entry, ...versions].slice(0, VERSION_LIMIT);
}

function sanitizeDesignBlock(block: unknown, canvas: Pick<TemplateCanvas, "width" | "height">): TemplateBlock {
  if (!block || typeof block !== "object") throw new Error("Ticket design block is invalid");
  const raw = block as Partial<TemplateBlock>;
  if (typeof raw.id !== "string" || !raw.id.trim()) throw new Error("Ticket design block is invalid");
  if (typeof raw.type !== "string" || !ALLOWED_BLOCK_TYPES.has(raw.type)) throw new Error("Ticket design block is invalid");
  if (typeof raw.key !== "string" || !raw.key.trim()) throw new Error("Ticket design block is invalid");
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) throw new Error("Ticket design block is invalid");
  return clampBlock(raw as TemplateBlock, canvas);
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
  if (schema.blocks.length > 80) throw new Error("Ticket design is too large");
  const blocks = schema.blocks.map((block) => sanitizeDesignBlock(block, schema.canvas));
  if (!blocks.some((block) => block.type === "qr" && block.locked === true && block.variable === "{{qr_credential}}")) {
    throw new Error("Ticket design must keep the protected preview QR");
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
        blocks,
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
