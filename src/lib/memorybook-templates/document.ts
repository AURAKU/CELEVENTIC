import {
  isCoverStructure,
  isPageType,
  isReadingExperience,
  newMemoryId,
  type AccessPolicy,
  type Block,
  type DesignTokens,
  type FontId,
  type MasterPage,
  type MemoryBookDocument,
  type MemoryChapter,
  type MemoryMedia,
  type MemoryPage,
  type PageType,
  type ResolvedLayout,
  type Spread,
  type TextureId,
  type TocEntry,
} from "@/lib/memorybook-templates/types";

const UNNUMBERED = new Set<PageType>(["COVER", "BACK_COVER"]);

export function sortedPages(doc: MemoryBookDocument): MemoryPage[] {
  return [...doc.pages].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

export function reindexPages(pages: MemoryPage[]): MemoryPage[] {
  return pages.map((page, index) => ({ ...page, sortOrder: index }));
}

function clampColumns(value: number): number {
  if (value >= 3) return 3;
  if (value <= 1) return 1;
  return 2;
}

export function resolveLayout(page: MemoryPage, tokens: DesignTokens): ResolvedLayout {
  const master = tokens.masters.find((item) => item.id === page.layoutJson.masterPageId) ?? tokens.masters[0];
  const base = master?.layout;
  const fallback: ResolvedLayout = {
    columns: clampColumns(base?.columns ?? 1),
    marginMm: base?.marginMm ?? { top: 16, right: 16, bottom: 16, left: 16 },
    background: base?.background ?? { texture: tokens.texture, color: tokens.paper },
    decorations: base?.decorations ?? [],
    showPageNumber: base?.showPageNumber ?? true,
    align: base?.align ?? "left",
    masterPageId: page.layoutJson.masterPageId ?? master?.id ?? null,
    override: Boolean(page.layoutJson.override),
  };
  if (!page.layoutJson.override) return fallback;
  return {
    ...fallback,
    columns: clampColumns(page.layoutJson.columns ?? fallback.columns),
    marginMm: page.layoutJson.marginMm ?? fallback.marginMm,
    background: {
      texture: page.layoutJson.background?.texture ?? fallback.background.texture,
      color: page.layoutJson.background?.color ?? fallback.background.color,
    },
    decorations: page.layoutJson.decorations ?? fallback.decorations,
    showPageNumber: page.layoutJson.showPageNumber ?? fallback.showPageNumber,
    align: page.layoutJson.align ?? fallback.align,
    override: true,
  };
}

export function toRoman(value: number): string {
  const numerals: Array<[number, string]> = [
    [1000, "m"],
    [900, "cm"],
    [500, "d"],
    [400, "cd"],
    [100, "c"],
    [90, "xc"],
    [50, "l"],
    [40, "xl"],
    [10, "x"],
    [9, "ix"],
    [5, "v"],
    [4, "iv"],
    [1, "i"],
  ];
  let remaining = Math.max(1, Math.floor(value));
  let out = "";
  for (const [amount, glyph] of numerals) {
    while (remaining >= amount) {
      out += glyph;
      remaining -= amount;
    }
  }
  return out;
}

/** Automatic page numbers. Covers stay blank. Reordering recomputes the sequence. */
export function pageNumberMap(doc: MemoryBookDocument): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  let cursor = 0;
  for (const page of sortedPages(doc)) {
    const layout = resolveLayout(page, doc.designTokensJson);
    if (UNNUMBERED.has(page.pageType) || layout.showPageNumber === false) {
      out[page.id] = null;
      continue;
    }
    cursor += 1;
    out[page.id] = doc.designTokensJson.pageNumberStyle === "roman" ? toRoman(cursor) : String(cursor);
  }
  return out;
}

export function tableOfContents(doc: MemoryBookDocument): TocEntry[] {
  const numbers = pageNumberMap(doc);
  const pages = sortedPages(doc);
  return [...doc.chapters]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((chapter) => {
      const page = pages.find((item) => item.chapterId === chapter.id) ?? null;
      return {
        chapterId: chapter.id,
        title: chapter.title,
        pageId: page?.id ?? null,
        label: page ? (numbers[page.id] ?? null) : null,
      };
    });
}

export function numberSideFor(
  doc: MemoryBookDocument,
  pageId: string,
  spreadView: boolean
): "left" | "center" | "right" {
  if (!spreadView || doc.designTokensJson.pageNumberAnchor === "center") return "center";
  for (const spread of buildSpreads(doc.pages)) {
    if (spread.pages.length === 1 && spread.pages[0]?.id === pageId) return "center";
    if (spread.pages[0]?.id === pageId) return "left";
    if (spread.pages[1]?.id === pageId) return "right";
  }
  return "center";
}

/** Cover stands alone, interior pages pair, and the back cover stands alone. */
export function buildSpreads(pages: MemoryPage[]): Spread[] {
  const ordered = [...pages].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const spreads: Spread[] = [];
  let index = 0;
  if (ordered[0]?.pageType === "COVER") {
    spreads.push({ pages: [ordered[0]] });
    index = 1;
  }
  while (index < ordered.length) {
    const page = ordered[index];
    const next = ordered[index + 1];
    if (!page) break;
    if (page.pageType === "BACK_COVER" || !next || next.pageType === "BACK_COVER") {
      spreads.push({ pages: [page] });
      index += 1;
      continue;
    }
    spreads.push({ pages: [page, next] });
    index += 2;
  }
  return spreads;
}

export function estimateCapacity(doc: MemoryBookDocument, page: MemoryPage): number {
  const layout = resolveLayout(page, doc.designTokensJson);
  const innerW = Math.max(20, doc.widthMm - layout.marginMm.left - layout.marginMm.right);
  const gutter = layout.columns > 1 ? 8 : 0;
  const columnW = innerW / layout.columns - gutter;
  const innerH = Math.max(20, doc.heightMm - layout.marginMm.top - layout.marginMm.bottom);
  const charsPerLine = Math.max(
    16,
    Math.floor(((columnW / 25.4) * 72) / (doc.designTokensJson.bodySizePt * 0.5))
  );
  const lines = Math.max(
    3,
    Math.floor(((innerH / 25.4) * 72) / (doc.designTokensJson.bodySizePt * doc.designTokensJson.lineHeight))
  );
  return charsPerLine * lines;
}

export function reorderPages(doc: MemoryBookDocument, draggedId: string, targetId: string): MemoryBookDocument {
  if (draggedId === targetId) return doc;
  const pages = sortedPages(doc);
  const from = pages.findIndex((page) => page.id === draggedId);
  const to = pages.findIndex((page) => page.id === targetId);
  if (from < 0 || to < 0) return doc;
  const [moved] = pages.splice(from, 1);
  if (!moved) return doc;
  pages.splice(to, 0, moved);
  return { ...doc, pages: reindexPages(pages) };
}

export function duplicatePage(doc: MemoryBookDocument, pageId: string): MemoryBookDocument {
  const pages = sortedPages(doc);
  const index = pages.findIndex((page) => page.id === pageId);
  const source = pages[index];
  if (!source) return doc;
  const copy: MemoryPage = {
    ...structuredClone(source),
    id: newMemoryId("page"),
    blocksJson: source.blocksJson.map((block) => ({ ...structuredClone(block), id: newMemoryId("block") })),
  };
  pages.splice(index + 1, 0, copy);
  return { ...doc, pages: reindexPages(pages) };
}

export function removePage(doc: MemoryBookDocument, pageId: string): MemoryBookDocument {
  if (doc.pages.length <= 1) return doc;
  return { ...doc, pages: reindexPages(sortedPages(doc).filter((page) => page.id !== pageId)) };
}

export function addPage(doc: MemoryBookDocument, pageType: PageType, afterPageId: string | null): MemoryBookDocument {
  const pages = sortedPages(doc);
  const after = afterPageId ? pages.findIndex((page) => page.id === afterPageId) : pages.length - 1;
  const neighbor = pages[Math.max(0, after)];
  const bodyMaster =
    doc.designTokensJson.masters.find((item) => item.layout.showPageNumber) ?? doc.designTokensJson.masters[0];
  const coverMaster =
    doc.designTokensJson.masters.find((item) => !item.layout.showPageNumber) ?? bodyMaster;
  const isCover = pageType === "COVER" || pageType === "BACK_COVER";
  const page: MemoryPage = {
    id: newMemoryId("page"),
    sortOrder: 0,
    pageType,
    chapterId: isCover ? null : (neighbor?.chapterId ?? null),
    layoutJson: { masterPageId: (isCover ? coverMaster : bodyMaster)?.id ?? null },
    blocksJson: starterBlocks(pageType),
  };
  pages.splice(Math.max(0, after) + 1, 0, page);
  return { ...doc, pages: reindexPages(pages) };
}

function starterBlocks(pageType: PageType): Block[] {
  if (pageType === "COVER" || pageType === "BACK_COVER") {
    return [
      { id: newMemoryId("block"), type: "heading", role: "kicker", content: "In remembrance" },
      { id: newMemoryId("block"), type: "heading", role: "title", content: "Their name" },
      { id: newMemoryId("block"), type: "text", role: "subtitle", content: "A line the family chooses" },
      { id: newMemoryId("block"), type: "text", role: "dates", content: "Year — Year" },
    ];
  }
  if (pageType === "PROGRAMME") {
    return [
      { id: newMemoryId("block"), type: "heading", content: "Order of service" },
      { id: newMemoryId("block"), type: "row", time: "—", content: "A moment the family names" },
    ];
  }
  if (pageType === "GALLERY") {
    return [
      { id: newMemoryId("block"), type: "image" },
      { id: newMemoryId("block"), type: "image" },
      { id: newMemoryId("block"), type: "caption", content: "A caption, when you want one" },
    ];
  }
  if (pageType === "VIDEO") return [{ id: newMemoryId("block"), type: "video" }];
  if (pageType === "TIMELINE") {
    return [
      { id: newMemoryId("block"), type: "heading", content: "Years" },
      { id: newMemoryId("block"), type: "marker", content: "Year" },
      { id: newMemoryId("block"), type: "text", content: "What the family wants remembered from that year." },
    ];
  }
  if (pageType === "HYMN") {
    return [
      { id: newMemoryId("block"), type: "heading", content: "Hymn" },
      {
        id: newMemoryId("block"),
        type: "text",
        content: "The family may place a hymn title here, and only words they have permission to share.",
      },
    ];
  }
  return [
    { id: newMemoryId("block"), type: "heading", content: "Heading" },
    { id: newMemoryId("block"), type: "text", content: "Write here. These words stay as the family writes them." },
  ];
}

export function insertTableOfContents(doc: MemoryBookDocument, heading: string): MemoryBookDocument {
  if (doc.pages.some((page) => page.blocksJson.some((block) => block.type === "toc"))) return doc;
  const pages = sortedPages(doc);
  const coverAt = pages.findIndex((page) => page.pageType === "COVER");
  const master =
    doc.designTokensJson.masters.find((item) => item.layout.showPageNumber) ?? doc.designTokensJson.masters[0];
  const page: MemoryPage = {
    id: newMemoryId("page"),
    sortOrder: 0,
    pageType: "CUSTOM",
    chapterId: null,
    layoutJson: { masterPageId: master?.id ?? null },
    blocksJson: [
      { id: newMemoryId("block"), type: "heading", role: "title", content: heading },
      { id: newMemoryId("block"), type: "toc" },
    ],
  };
  pages.splice(coverAt + 1, 0, page);
  return { ...doc, pages: reindexPages(pages) };
}

/** Split overflowing text onto the next page. Both blocks share a flow group. */
export function continueTextFlow(
  doc: MemoryBookDocument,
  pageId: string,
  blockId: string | null
): MemoryBookDocument {
  const pages = sortedPages(doc);
  const index = pages.findIndex((page) => page.id === pageId);
  const page = pages[index];
  if (!page) return doc;
  const block =
    page.blocksJson.find((item) => item.id === blockId && item.type === "text" && item.content) ??
    [...page.blocksJson].reverse().find((item) => item.type === "text" && (item.content?.trim().length ?? 0) > 24);
  if (!block?.content) return doc;
  const capacity = estimateCapacity(doc, page);
  const cutAt = cutNear(block.content, Math.min(block.content.length - 8, Math.max(40, capacity)));
  const visible = block.content.slice(0, cutAt).trim();
  const rest = block.content.slice(cutAt).trim();
  if (!visible || !rest) return doc;
  const flowGroupId = block.flowGroupId ?? newMemoryId("flow");
  const updated: MemoryPage = {
    ...page,
    blocksJson: page.blocksJson.map((item) =>
      item.id === block.id ? { ...item, content: visible, flowGroupId } : item
    ),
  };
  const next: MemoryPage = {
    id: newMemoryId("page"),
    sortOrder: 0,
    pageType: page.pageType === "COVER" || page.pageType === "BACK_COVER" ? "CUSTOM" : page.pageType,
    chapterId: page.chapterId,
    layoutJson: { masterPageId: page.layoutJson.masterPageId ?? null },
    blocksJson: [
      { id: newMemoryId("block"), type: "text", column: block.column, content: rest, flowGroupId },
    ],
  };
  const nextPages = pages.map((item) => (item.id === page.id ? updated : item));
  nextPages.splice(index + 1, 0, next);
  return { ...doc, pages: reindexPages(nextPages) };
}

function cutNear(text: string, target: number): number {
  const safe = Math.max(1, Math.min(text.length - 1, target));
  const space = text.lastIndexOf(" ", safe);
  return space > 12 ? space : safe;
}

export function addChapter(doc: MemoryBookDocument, title: string): MemoryBookDocument {
  const sortOrder = doc.chapters.reduce((max, chapter) => Math.max(max, chapter.sortOrder), -1) + 1;
  const chapter: MemoryChapter = { id: newMemoryId("chapter"), title, sortOrder };
  return { ...doc, chapters: [...doc.chapters, chapter] };
}

export function withNewIds(doc: MemoryBookDocument): MemoryBookDocument {
  const clone = structuredClone(doc);
  const chapters = new Map<string, string>();
  const masters = new Map<string, string>();
  const media = new Map<string, string>();
  const flows = new Map<string, string>();
  const pages = new Map<string, string>();
  const fresh = (prefix: string) => newMemoryId(prefix);
  clone.chapters = clone.chapters.map((chapter) => {
    const id = fresh("chapter");
    chapters.set(chapter.id, id);
    return { ...chapter, id };
  });
  clone.designTokensJson.masters = clone.designTokensJson.masters.map((master) => {
    const id = fresh("master");
    masters.set(master.id, id);
    return { ...master, id };
  });
  clone.media = clone.media.map((item) => {
    const id = fresh("media");
    media.set(item.id, id);
    return { ...item, id };
  });
  for (const page of clone.pages) {
    for (const block of page.blocksJson) {
      if (block.flowGroupId && !flows.has(block.flowGroupId)) flows.set(block.flowGroupId, fresh("flow"));
    }
  }
  clone.pages = clone.pages.map((page) => {
    const id = fresh("page");
    pages.set(page.id, id);
    return {
      ...page,
      id,
      chapterId: page.chapterId ? (chapters.get(page.chapterId) ?? null) : null,
      layoutJson: {
        ...page.layoutJson,
        masterPageId: page.layoutJson.masterPageId ? (masters.get(page.layoutJson.masterPageId) ?? null) : null,
      },
      blocksJson: page.blocksJson.map((block) => ({
        ...block,
        id: fresh("block"),
        mediaId: block.mediaId ? (media.get(block.mediaId) ?? block.mediaId) : undefined,
        flowGroupId: block.flowGroupId ? (flows.get(block.flowGroupId) ?? block.flowGroupId) : undefined,
      })),
    };
  });
  clone.designTokensJson.audioAssignments = clone.designTokensJson.audioAssignments.map((assignment) => ({
    ...assignment,
    mediaId: media.get(assignment.mediaId) ?? assignment.mediaId,
    targetId: assignment.targetId
      ? (chapters.get(assignment.targetId) ?? pages.get(assignment.targetId) ?? assignment.targetId)
      : null,
  }));
  const publicId = newMemoryId("mb");
  clone.publicId = publicId;
  clone.id = `draft-${publicId}`;
  clone.publishedRevisionId = null;
  clone.status = "DRAFT";
  return clone;
}

export function toMemoryBookPayload(doc: MemoryBookDocument): MemoryBookDocument {
  return {
    ...doc,
    media: doc.media.map((media) => ({
      id: media.id,
      kind: media.kind,
      storageKey: media.storageKey,
      posterKey: media.posterKey,
      caption: media.caption,
      transcript: media.transcript,
    })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function readMemoryBook(input: unknown): MemoryBookDocument | null {
  const candidates: unknown[] = [];
  if (isRecord(input)) {
    candidates.push(input, input.book, input.data);
    if (isRecord(input.data)) candidates.push(input.data.book);
  }
  for (const candidate of candidates) {
    const book = coerceBook(candidate);
    if (book) return book;
  }
  return null;
}

function coerceBook(input: unknown): MemoryBookDocument | null {
  if (!isRecord(input)) return null;
  if (typeof input.id !== "string" || typeof input.publicId !== "string" || !Array.isArray(input.pages)) return null;
  if (!isRecord(input.designTokensJson)) return null;
  const tokens = coerceTokens(input.designTokensJson);
  if (!tokens) return null;
  const format = input.format === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT";
  const reading =
    typeof input.readingExperience === "string" && isReadingExperience(input.readingExperience)
      ? input.readingExperience
      : "page-flip-book";
  const pages = input.pages
    .map((page, index) => coercePage(page, index))
    .filter((page): page is MemoryPage => Boolean(page));
  if (!pages.length) return null;
  const status =
    input.status === "PUBLISHED" || input.status === "REVIEW" || input.status === "DRAFT" ? input.status : "DRAFT";
  return {
    id: input.id,
    eventId: typeof input.eventId === "string" ? input.eventId : "",
    publicId: input.publicId,
    title: typeof input.title === "string" && input.title.trim() ? input.title : "Remembrance book",
    format,
    widthMm: numberOr(input.widthMm, format === "LANDSCAPE" ? 280 : 148),
    heightMm: numberOr(input.heightMm, 210),
    readingExperience: reading,
    designTokensJson: tokens,
    accessPolicyJson: coerceAccess(input.accessPolicyJson),
    publishedRevisionId: typeof input.publishedRevisionId === "string" ? input.publishedRevisionId : null,
    status,
    chapters: Array.isArray(input.chapters)
      ? input.chapters.map(coerceChapter).filter((chapter): chapter is MemoryChapter => Boolean(chapter))
      : [],
    pages: reindexPages(pages),
    media: Array.isArray(input.media)
      ? input.media.map(coerceMedia).filter((media): media is MemoryMedia => Boolean(media))
      : [],
  };
}

function coerceTokens(input: Record<string, unknown>): DesignTokens | null {
  const cover =
    typeof input.coverStructure === "string" && isCoverStructure(input.coverStructure)
      ? input.coverStructure
      : "centered-medallion";
  const masters = Array.isArray(input.masters)
    ? input.masters.map(coerceMaster).filter((master): master is MasterPage => Boolean(master))
    : [];
  return {
    templateId: typeof input.templateId === "string" ? input.templateId : "",
    coverStructure: cover,
    ink: hexOr(input.ink, "#241c16"),
    paper: hexOr(input.paper, "#f4efe6"),
    accent: hexOr(input.accent, "#8a6a3b"),
    muted: hexOr(input.muted, "#6f675e"),
    coverInk: hexOr(input.coverInk, hexOr(input.ink, "#241c16")),
    coverPaper: hexOr(input.coverPaper, hexOr(input.paper, "#f4efe6")),
    displayFont: fontOr(input.displayFont),
    bodyFont: fontOr(input.bodyFont),
    bodySizePt: numberOr(input.bodySizePt, 12),
    headingSizePt: numberOr(input.headingSizePt, 28),
    lineHeight: numberOr(input.lineHeight, 1.45),
    trackingEm: numberOr(input.trackingEm, 0.04),
    pageNumberStyle: input.pageNumberStyle === "roman" ? "roman" : "arabic",
    pageNumberAnchor: input.pageNumberAnchor === "outside" ? "outside" : "center",
    texture: textureOr(input.texture),
    preferredSpread: Boolean(input.preferredSpread),
    masters,
    audioAssignments: Array.isArray(input.audioAssignments) ? input.audioAssignments.filter(isAudioAssignment) : [],
  };
}

function isAudioAssignment(value: unknown): value is DesignTokens["audioAssignments"][number] {
  if (!isRecord(value) || typeof value.mediaId !== "string") return false;
  if (value.scope !== "book" && value.scope !== "chapter" && value.scope !== "page") return false;
  return value.role === "ambience" || value.role === "narration";
}

function coerceMaster(input: unknown): MasterPage | null {
  if (!isRecord(input) || typeof input.id !== "string" || !isRecord(input.layout)) return null;
  const layout = input.layout;
  const margin = isRecord(layout.marginMm) ? layout.marginMm : {};
  const background = isRecord(layout.background) ? layout.background : {};
  return {
    id: input.id,
    name: typeof input.name === "string" ? input.name : "Master",
    layout: {
      columns: clampColumns(numberOr(layout.columns, 1)),
      marginMm: {
        top: numberOr(margin.top, 16),
        right: numberOr(margin.right, 16),
        bottom: numberOr(margin.bottom, 16),
        left: numberOr(margin.left, 16),
      },
      background: { texture: textureOr(background.texture), color: hexOr(background.color, "#f4efe6") },
      decorations: Array.isArray(layout.decorations) ? layout.decorations.filter(isDecoration) : [],
      showPageNumber: layout.showPageNumber !== false,
      align: layout.align === "center" ? "center" : "left",
    },
  };
}

function isDecoration(value: unknown): value is MasterPage["layout"]["decorations"][number] {
  return isRecord(value) && typeof value.kind === "string";
}

function coercePage(input: unknown, index: number): MemoryPage | null {
  if (!isRecord(input)) return null;
  const pageType = typeof input.pageType === "string" && isPageType(input.pageType) ? input.pageType : "CUSTOM";
  const layout = isRecord(input.layoutJson) ? (input.layoutJson as MemoryPage["layoutJson"]) : {};
  return {
    id: typeof input.id === "string" ? input.id : newMemoryId("page"),
    sortOrder: numberOr(input.sortOrder, index),
    pageType,
    chapterId: typeof input.chapterId === "string" ? input.chapterId : null,
    layoutJson: layout,
    blocksJson: Array.isArray(input.blocksJson) ? input.blocksJson.filter(isBlock) : [],
  };
}

function isBlock(value: unknown): value is Block {
  return isRecord(value) && typeof value.id === "string" && typeof value.type === "string";
}

function coerceChapter(input: unknown): MemoryChapter | null {
  if (!isRecord(input) || typeof input.id !== "string") return null;
  return {
    id: input.id,
    title: typeof input.title === "string" ? input.title : "",
    sortOrder: numberOr(input.sortOrder, 0),
  };
}

function coerceMedia(input: unknown): MemoryMedia | null {
  if (!isRecord(input) || typeof input.id !== "string") return null;
  const kind = input.kind === "VIDEO" || input.kind === "AUDIO" || input.kind === "IMAGE" ? input.kind : null;
  if (!kind) return null;
  return {
    id: input.id,
    kind,
    storageKey: typeof input.storageKey === "string" ? input.storageKey : null,
    posterKey: typeof input.posterKey === "string" ? input.posterKey : null,
    caption: typeof input.caption === "string" ? input.caption : null,
    transcript: typeof input.transcript === "string" ? input.transcript : null,
  };
}

function coerceAccess(input: unknown): AccessPolicy {
  if (!isRecord(input)) return { slideshow: false, linkOnly: true };
  return { slideshow: Boolean(input.slideshow), linkOnly: input.linkOnly !== false };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function hexOr(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function fontOr(value: unknown): FontId {
  if (
    value === "playfair" ||
    value === "cinzel" ||
    value === "cormorant" ||
    value === "marcellus" ||
    value === "garamond" ||
    value === "jost"
  ) {
    return value;
  }
  return "cormorant";
}

function textureOr(value: unknown): TextureId {
  if (value === "plain" || value === "linen" || value === "laid" || value === "grain" || value === "cloth" || value === "night") {
    return value;
  }
  return "plain";
}
