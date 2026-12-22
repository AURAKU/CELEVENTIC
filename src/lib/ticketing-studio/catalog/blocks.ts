import type { TemplateBlock } from "@/types/template-engine";

const FIELDS = [
  ["holder", "{{ticket_holder}}", "Ticket holder"],
  ["venue", "{{venue}}", "Venue"],
  ["date", "{{event_date}}", "Date"],
  ["gate", "{{entry_gate}}", "Gate"],
  ["section", "{{section}}", "Section"],
  ["row", "{{row}}", "Row"],
  ["seat", "{{seat}}", "Seat"],
  ["class", "{{ticket_class}}", "Ticket class"],
] as const;

export type FieldKey = (typeof FIELDS)[number][0];
export const BODY: FieldKey[] = ["holder", "venue", "date", "gate", "section", "row", "seat", "class"];

export function text(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "text", key, font: "Inter", fontSize: 14, align: "left", zIndex: 6, ...values };
}

export function locked(id: string, key: FieldKey, x: number, y: number, fontSize: number, color: string, width: number, font = "Inter"): TemplateBlock {
  const field = FIELDS.find((item) => item[0] === key);
  if (!field) throw new Error(`Unknown ticket field ${key}`);
  return text(id, key, { x, y, font, fontSize, color, width, content: `${field[2]}  ${field[1]}`, variable: field[1], locked: true });
}

export function column(id: string, keys: FieldKey[], x: number, y: number, step: number, fontSize: number, color: string, width: number): TemplateBlock[] {
  return keys.map((key, index) => locked(id, key, x, y + index * step, fontSize, color, width));
}

export function splitFields(id: string, x: number, y: number, step: number, fontSize: number, color: string, width: number, gap = 20): TemplateBlock[] {
  return [
    ...column(id, ["holder", "venue", "date", "gate"], x, y, step, fontSize, color, width),
    ...column(id, ["section", "row", "seat", "class"], x + width + gap, y, step, fontSize, color, width),
  ];
}

export function title(id: string, x: number, y: number, width: number, fontSize: number, color: string, font: string, align: "left" | "center" = "left"): TemplateBlock {
  return text(id, "title", { x, y, width, fontSize, color, font, align, content: "{{event_title}}", variable: "{{event_title}}", locked: true });
}

export function editable(id: string, key: string, content: string, x: number, y: number, width: number, fontSize: number, color: string, font = "Oswald"): TemplateBlock {
  return text(id, key, { x, y, width, fontSize, color, font, content });
}

export function qrPlate(id: string, x: number, y: number, size: number, pad: number): TemplateBlock[] {
  return [
    { id: `${id}-plate`, type: "pattern_overlay", key: "plate", x: x - pad, y: y - pad, width: size + pad * 2, height: size + pad * 2, color: "#fffdf8", variant: "fill", opacity: 1, radius: 6, zIndex: 7 },
    { id: `${id}-qr`, type: "qr", key: "qr", x, y, size, width: size, height: size, locked: true, variable: "{{qr_credential}}", zIndex: 8 },
  ];
}

export function artwork(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  content?: string,
  extras?: Partial<TemplateBlock>,
): TemplateBlock {
  return {
    id: `${id}-artwork`,
    type: "image",
    key: "artwork",
    x,
    y,
    width,
    height,
    zIndex: 3,
    ...(content ? { content } : {}),
    ...extras,
  };
}

export function sponsor(id: string, x: number, y: number, width = 140, height = 48): TemplateBlock {
  return { id: `${id}-sponsor`, type: "logo", key: "sponsor", x, y, width, height, zIndex: 5 };
}

export function shape(id: string, key: string, values: Partial<TemplateBlock> & { x: number; y: number; width: number; height: number; color: string }): TemplateBlock {
  return { id: `${id}-${key}`, type: "pattern_overlay", key, variant: "fill", opacity: 1, zIndex: 1, ...values };
}
