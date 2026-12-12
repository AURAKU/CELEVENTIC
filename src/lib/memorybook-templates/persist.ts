import { readMemoryBook } from "@/lib/memorybook-templates/document";
import { isReadingExperience, type Block, type MemoryBookDocument, type ReadingExperience } from "@/lib/memorybook-templates/types";

export function clientReadingExperience(value: unknown): ReadingExperience {
  if (typeof value !== "string" || !value.trim()) return "page-flip-book";
  if (isReadingExperience(value)) return value;
  const kebab = value.trim().toLowerCase().replace(/_/g, "-");
  if (isReadingExperience(kebab)) return kebab;
  if (kebab === "page-turn") return "page-flip-book";
  return "page-flip-book";
}

export type StudioContribution = {
  id: string;
  status: string;
  kind: string;
  text: string;
};

export function memorybookDocumentUrl(publicId: string): string {
  return `/api/funeral-memorybook/${encodeURIComponent(publicId)}/document`;
}

export function memorybookPublishUrl(publicId: string): string {
  return `/api/funeral-memorybook/${encodeURIComponent(publicId)}/publish`;
}

/** Guest pages keep photographs and still posters. Film and sound files stay off the reader. */
export function silencePlayableMedia(doc: MemoryBookDocument): MemoryBookDocument {
  return {
    ...doc,
    designTokensJson: {
      ...doc.designTokensJson,
      audioAssignments: [],
    },
    media: doc.media.map((item) =>
      item.kind === "VIDEO" || item.kind === "AUDIO" ? { ...item, storageKey: null } : item
    ),
  };
}

export function accessPolicyOperation(
  mode: "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION",
  password?: string
) {
  return {
    type: "accessPolicy" as const,
    accessPolicy: {
      mode,
      audience: mode,
      ...(mode === "PASSWORD" && password ? { password } : {}),
    },
  };
}

export function autosaveOperation(doc: MemoryBookDocument) {
  return {
    type: "autosave" as const,
    document: {
      title: doc.title,
      format: doc.format,
      widthMm: Math.round(doc.widthMm),
      heightMm: Math.round(doc.heightMm),
      readingExperience: doc.readingExperience,
      designTokens: doc.designTokensJson,
      chapters: doc.chapters.map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        sortOrder: chapter.sortOrder,
      })),
      pages: [...doc.pages]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
        .map((page) => ({
          id: page.id,
          chapterId: page.chapterId,
          sortOrder: page.sortOrder,
          pageType: page.pageType,
          layoutJson: page.layoutJson,
          blocksJson: page.blocksJson.map(serverBlock),
        })),
    },
  };
}

function serverBlock(block: Block) {
  return {
    id: block.id,
    kind: block.type,
    type: block.type,
    ...(block.content !== undefined ? { text: block.content, content: block.content } : {}),
    ...(block.mediaId ? { mediaId: block.mediaId } : {}),
    ...(block.role ? { role: block.role } : {}),
    ...(block.time ? { time: block.time } : {}),
    ...(block.column !== undefined ? { column: block.column } : {}),
    ...(block.flowGroupId ? { flowGroupId: block.flowGroupId } : {}),
  };
}

/**
 * Opens a studio document from a device draft or from the book API.
 * Contributor ids are not copied onto the editor document.
 */
export function studioBookFromApi(input: unknown): {
  doc: MemoryBookDocument;
  contributions: StudioContribution[];
  accessMode: string | null;
} | null {
  if (isClientDocument(input)) {
    const doc = readMemoryBook(input);
    return doc ? { doc, contributions: [], accessMode: null } : null;
  }
  const root = asRecord(input);
  const view = asRecord(root.data && !Array.isArray(root.data) ? root.data : root);
  const document = asRecord(view.document);
  if (!Array.isArray(document.pages) || typeof view.publicId !== "string" || typeof view.id !== "string") return null;
  const tokens = asRecord(document.designTokens ?? view.designTokens);
  const synthetic = {
    id: view.id,
    eventId: typeof view.eventId === "string" ? view.eventId : "",
    publicId: view.publicId,
    title: typeof document.title === "string" ? document.title : typeof view.title === "string" ? view.title : "",
    format: document.format ?? view.format,
    widthMm: document.widthMm ?? view.widthMm,
    heightMm: document.heightMm ?? view.heightMm,
    readingExperience: clientReadingExperience(document.readingExperience ?? view.readingExperience),
    designTokensJson: tokens,
    accessPolicyJson: { slideshow: Boolean(tokens.slideshow), linkOnly: true },
    publishedRevisionId: typeof view.publishedRevisionId === "string" ? view.publishedRevisionId : null,
    status: view.status === "PUBLISHED" || view.status === "REVIEW" || view.status === "DRAFT" ? view.status : "DRAFT",
    chapters: document.chapters,
    pages: document.pages.map(clientPage),
    media: Array.isArray(view.media) ? view.media.map(clientMedia) : [],
  };
  const doc = readMemoryBook(synthetic);
  if (!doc) return null;
  const access = asRecord(view.access);
  return {
    doc,
    contributions: studioContributions(view.contributions),
    accessMode: typeof access.mode === "string" ? access.mode : null,
  };
}

function isClientDocument(input: unknown): boolean {
  return Boolean(asRecord(input).pages && Array.isArray(asRecord(input).pages) && asRecord(input).designTokensJson);
}

function clientPage(input: unknown, index: number) {
  const page = asRecord(input);
  return {
    ...page,
    id: typeof page.id === "string" ? page.id : `page-${index + 1}`,
    sortOrder: typeof page.sortOrder === "number" ? page.sortOrder : index,
    blocksJson: Array.isArray(page.blocksJson) ? page.blocksJson.map(clientBlock) : [],
  };
}

function clientBlock(input: unknown, index: number) {
  const block = asRecord(input);
  const type = typeof block.type === "string" && block.type.trim() ? block.type : typeof block.kind === "string" ? block.kind : "text";
  const content = typeof block.content === "string" ? block.content : typeof block.text === "string" ? block.text : undefined;
  return {
    id: typeof block.id === "string" ? block.id : `block-${index + 1}`,
    type,
    ...(content !== undefined ? { content } : {}),
    ...(typeof block.mediaId === "string" ? { mediaId: block.mediaId } : {}),
    ...(typeof block.role === "string" ? { role: block.role } : {}),
    ...(typeof block.time === "string" ? { time: block.time } : {}),
    ...(typeof block.column === "number" ? { column: block.column } : {}),
    ...(typeof block.flowGroupId === "string" ? { flowGroupId: block.flowGroupId } : {}),
  };
}

function clientMedia(input: unknown) {
  const media = asRecord(input);
  return {
    id: media.id,
    kind: media.kind,
    storageKey: typeof media.storageKey === "string" ? media.storageKey : null,
    posterKey: typeof media.posterKey === "string" ? media.posterKey : null,
    caption: typeof media.caption === "string" ? media.caption : null,
    transcript: typeof media.transcript === "string" ? media.transcript : null,
  };
}

function studioContributions(value: unknown): StudioContribution[] {
  if (!Array.isArray(value)) return [];
  const contributions: StudioContribution[] = [];
  for (const item of value) {
    const row = asRecord(item);
    if (typeof row.id !== "string" || !row.id.trim()) continue;
    const payload = row.payload;
    let text = "";
    if (typeof payload === "string") text = payload.trim();
    else if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      const record = payload as Record<string, unknown>;
      for (const key of ["text", "message", "body", "content", "tribute"]) {
        if (typeof record[key] === "string" && record[key].trim()) {
          text = record[key].trim();
          break;
        }
      }
    }
    contributions.push({
      id: row.id,
      status: typeof row.status === "string" ? row.status : "PENDING",
      kind: typeof row.kind === "string" ? row.kind : "TEXT",
      text,
    });
  }
  return contributions;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
