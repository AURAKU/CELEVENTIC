import { MemoryBookError } from "./contract";

const INVENTION = [
  /\binvent\b/i,
  /\bfabricat/i,
  /\bmake up\b/i,
  /\bhallucin/i,
  /\bbiographical facts?\b/i,
  /\blife facts?\b/i,
  /\bwrite (?:a |the )?(?:biography|life story|obituary)\b/i,
  /\bcreate (?:a |the )?(?:biography|life story|facts?)\b/i,
  /\badd (?:a |the )?(?:fact|story|detail)s?\b/i,
  /\bfill in\b/i,
  /\bimagine\b/i,
  /\byou decide\b/i,
];

function words(value: string): string[] {
  return value.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

function asksToInventFacts(instruction: string): boolean {
  return INVENTION.some((pattern) => pattern.test(instruction));
}

/**
 * Rearranges organizer-supplied strings. Never calls a model and never adds words.
 * An empty source, or an instruction to create biographical facts, is an error.
 */
export function arrangeSuppliedMemoryText(input: {
  supplied: readonly string[];
  instruction?: string;
}): { text: string; sourceCount: number } {
  const instruction = input.instruction?.trim() || "organize";
  if (asksToInventFacts(instruction)) {
    throw new MemoryBookError(
      "CelePocket can only format or organize text the organizer supplied. It cannot create biographical facts.",
      { status: 422, code: "FACT_INVENTION" }
    );
  }

  const parts = input.supplied.map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new MemoryBookError(
      "CelePocket can only format or organize text the organizer supplied. It cannot create biographical facts.",
      { status: 422, code: "FACT_INVENTION" }
    );
  }

  const text = parts.join("\n\n");
  const sourceWords = new Set(words(parts.join(" ")));
  const invented = words(text).filter((word) => !sourceWords.has(word));
  if (invented.length > 0) {
    throw new MemoryBookError(
      "CelePocket can only format or organize text the organizer supplied. It cannot create biographical facts.",
      { status: 422, code: "FACT_INVENTION" }
    );
  }

  return { text, sourceCount: parts.length };
}
