import { withNewIds } from "@/lib/memorybook-templates/document";
import { getMemorybookTemplate, MEMORYBOOK_TEMPLATES } from "@/lib/memorybook-templates/templates";
import {
  MEMORYBOOK_CATALOGUE_STATUS,
  READING_EXPERIENCES,
  type MemoryBookDocument,
} from "@/lib/memorybook-templates/types";

export { MEMORYBOOK_CATALOGUE_STATUS, MEMORYBOOK_TEMPLATES, getMemorybookTemplate };
export { READING_EXPERIENCES as REQUIRED_READING_EXPERIENCES };

export function listMemorybookTemplates() {
  return MEMORYBOOK_TEMPLATES;
}

/** Stable seed used by the gallery preview and the distinctness test. */
export function materializeTemplate(id: string): MemoryBookDocument | null {
  const template = getMemorybookTemplate(id);
  if (!template) return null;
  return structuredClone(template.document);
}

/** A new local book. Fresh ids, draft status, title set once by the caller. */
export function createMemoryBookFromTemplate(
  id: string,
  init?: { eventId?: string; title?: string }
): MemoryBookDocument | null {
  const seed = materializeTemplate(id);
  if (!seed) return null;
  const book = withNewIds(seed);
  book.eventId = init?.eventId?.trim() ?? "";
  if (init?.title?.trim()) book.title = init.title.trim();
  book.status = "DRAFT";
  book.publishedRevisionId = null;
  return book;
}
