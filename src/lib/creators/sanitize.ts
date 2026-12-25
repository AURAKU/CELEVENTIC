import type { TemplateBlock } from "@/types/template-engine";

const SCRIPTISH = /<\s*script|javascript:|data:text\/html|on\w+\s*=|<\s*iframe|<\s*object|<\s*embed/i;

export function containsExecutableMarkup(value: string): boolean {
  return SCRIPTISH.test(value);
}

export function sanitizePlainText(value: string, max = 4000): string {
  return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function sanitizeTemplateBlocks(blocks: TemplateBlock[]): {
  blocks: TemplateBlock[];
  issues: string[];
} {
  const issues: string[] = [];
  const next = blocks.map((block) => {
    const content = typeof block.content === "string" ? block.content : "";
    if (content && containsExecutableMarkup(content)) {
      issues.push(`Block ${block.id} contains disallowed markup.`);
    }
    const variable = typeof block.variable === "string" ? block.variable : "";
    if (variable && containsExecutableMarkup(variable)) {
      issues.push(`Block ${block.id} variable contains disallowed markup.`);
    }
    return {
      ...block,
      content: content ? sanitizePlainText(content, 2000) : content,
      locked: block.type === "qr" ? true : block.locked,
    };
  });
  return { blocks: next, issues };
}

export function assertNoCredentialPayload(value: string | undefined): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  if (lower.includes("ticket-token") || lower.includes("admission") || lower.includes("passcode")) {
    return false;
  }
  if (/^https?:\/\//i.test(value) && !value.includes("/preview/")) {
    return false;
  }
  return true;
}
