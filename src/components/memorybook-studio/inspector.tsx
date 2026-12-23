"use client";

import { useState, type ReactNode } from "react";
import { ImageUploadCropper } from "@/components/media/image-upload-cropper";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import {
  addChapter,
  checkMemoryFile,
  continueTextFlow,
  insertTableOfContents,
  newMemoryId,
  memoryMediaSrc,
  postMemoryMedia,
  resolveLayout,
  type Block,
  type BookFormat,
  type Decoration,
  type FontId,
  type MediaKind,
  type MemoryBookDocument,
  type MemoryPage,
  type PageType,
  type TextureId,
} from "@/lib/memorybook-templates";
import { FONT_IDS, MEDIA_LIMITS, PAGE_TYPES, TEXTURES } from "@/lib/memorybook-templates";

const DECORATION_KINDS = [
  "corner-marks",
  "double-frame",
  "letterbox",
  "gutter-rule",
  "year-rule",
  "diamond",
  "arch",
  "hairline",
  "top-rule",
] as const;

export function Inspector({
  doc,
  page,
  block,
  overflow,
  pendingFile,
  onApply,
  onHoldFile,
  onMediaStored,
}: {
  doc: MemoryBookDocument;
  page: MemoryPage | null;
  block: Block | null;
  overflow: boolean;
  pendingFile?: File;
  onApply: (recipe: (doc: MemoryBookDocument) => MemoryBookDocument, mode?: "commit" | "coalesce") => void;
  onHoldFile: (mediaId: string, file: File) => void;
  onMediaStored?: () => void;
}) {
  const copy = useMemorybookCopy();
  const layout = page ? resolveLayout(page, doc.designTokensJson) : null;
  const media = block?.mediaId ? doc.media.find((item) => item.id === block.mediaId) : undefined;
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function storeFile(file: File, kind: MediaKind, existingId?: string) {
    const check = checkMemoryFile(file, kind);
    if (!check.ok) {
      setUploadNote(check.reason === "size" ? copy("studio.fileTooLarge", { max: check.maxMb ?? 0 }) : copy("studio.fileInvalid"));
      return;
    }
    if (!page || !block) return;
    const mediaId = existingId ?? newMemoryId("media");
    setUploading(true);
    setUploadNote(null);
    const bookRef = doc.id.startsWith("draft-") ? doc.id : doc.publicId;
    const result = await postMemoryMedia(file, kind, { bookId: bookRef, eventId: doc.eventId, caption: media?.caption ?? undefined });
    setUploading(false);
    if (!result.storageKey) {
      onHoldFile(mediaId, file);
      setUploadNote(copy("studio.uploadHeld"));
    } else {
      onMediaStored?.();
    }
    onApply((current) => attachMedia(current, page.id, block.id, mediaId, kind, result.storageKey, !result.storageKey));
  }

  return (
    <aside className="max-h-[46vh] space-y-4 overflow-auto border-slate-300 bg-white p-3 text-sm lg:max-h-none lg:w-80 lg:border-l">
      <section className="space-y-2">
        <h2 className="text-xs uppercase tracking-[0.16em] text-slate-500">{copy("studio.book")}</h2>
        <Field label={copy("studio.title")}>
          <input value={doc.title} onChange={(event) => onApply((current) => ({ ...current, title: event.target.value }), "coalesce")} className={fieldClass} />
        </Field>
        <div className="flex gap-2">
          <button type="button" className={chip(doc.format === "PORTRAIT")} onClick={() => onApply((current) => setFormat(current, "PORTRAIT"))}>{copy("studio.portrait")}</button>
          <button type="button" className={chip(doc.format === "LANDSCAPE")} onClick={() => onApply((current) => setFormat(current, "LANDSCAPE"))}>{copy("studio.landscape")}</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label={copy("studio.width")}>
            <input type="number" min={80} max={400} value={doc.widthMm} onChange={(event) => onApply((current) => ({ ...current, widthMm: Number(event.target.value) || current.widthMm }))} className={fieldClass} />
          </Field>
          <Field label={copy("studio.height")}>
            <input type="number" min={80} max={400} value={doc.heightMm} onChange={(event) => onApply((current) => ({ ...current, heightMm: Number(event.target.value) || current.heightMm }))} className={fieldClass} />
          </Field>
        </div>
        <ColorField label={copy("studio.ink")} value={doc.designTokensJson.ink} onChange={(value) => onApply((current) => patchTokens(current, { ink: value }))} />
        <ColorField label={copy("studio.paper")} value={doc.designTokensJson.paper} onChange={(value) => onApply((current) => patchTokens(current, { paper: value }))} />
        <ColorField label={copy("studio.accent")} value={doc.designTokensJson.accent} onChange={(value) => onApply((current) => patchTokens(current, { accent: value }))} />
        <ColorField label={copy("studio.coverInk")} value={doc.designTokensJson.coverInk} onChange={(value) => onApply((current) => patchTokens(current, { coverInk: value }))} />
        <ColorField label={copy("studio.coverPaper")} value={doc.designTokensJson.coverPaper} onChange={(value) => onApply((current) => patchTokens(current, { coverPaper: value }))} />
        <Field label={copy("studio.displayFont")}>
          <select value={doc.designTokensJson.displayFont} onChange={(event) => onApply((current) => patchTokens(current, { displayFont: event.target.value as FontId }))} className={fieldClass}>
            {FONT_IDS.map((id) => <option key={id} value={id}>{copy(`font.${id}`)}</option>)}
          </select>
        </Field>
        <Field label={copy("studio.bodyFont")}>
          <select value={doc.designTokensJson.bodyFont} onChange={(event) => onApply((current) => patchTokens(current, { bodyFont: event.target.value as FontId }))} className={fieldClass}>
            {FONT_IDS.map((id) => <option key={id} value={id}>{copy(`font.${id}`)}</option>)}
          </select>
        </Field>
        <Field label={copy("studio.pageNumbers")}>
          <select
            value={`${doc.designTokensJson.pageNumberStyle}:${doc.designTokensJson.pageNumberAnchor}`}
            onChange={(event) => {
              const [pageNumberStyle, pageNumberAnchor] = event.target.value.split(":") as ["arabic" | "roman", "center" | "outside"];
              onApply((current) => patchTokens(current, { pageNumberStyle, pageNumberAnchor }));
            }}
            className={fieldClass}
          >
            <option value="arabic:center">{copy("studio.numberCenter")}</option>
            <option value="arabic:outside">{copy("studio.numberOutside")}</option>
            <option value="roman:center">I</option>
            <option value="roman:outside">I · {copy("studio.numberOutside")}</option>
          </select>
        </Field>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={doc.accessPolicyJson.slideshow} onChange={(event) => onApply((current) => ({ ...current, accessPolicyJson: { ...current.accessPolicyJson, slideshow: event.target.checked } }))} />
          {copy("studio.slideshow")}
        </label>
      </section>

      {page && layout ? (
        <section className="space-y-2 border-t border-slate-200 pt-3">
          <h2 className="text-xs uppercase tracking-[0.16em] text-slate-500">{copy("studio.page")}</h2>
          <Field label={copy("studio.pageType")}>
            <select value={page.pageType} onChange={(event) => onApply((current) => patchPage(current, page.id, (item) => ({ ...item, pageType: event.target.value as PageType })))} className={fieldClass}>
              {PAGE_TYPES.map((pageType) => <option key={pageType} value={pageType}>{copy(`page.${pageType}`)}</option>)}
            </select>
          </Field>
          <Field label={copy("studio.chapterOfPage")}>
            <select value={page.chapterId ?? ""} onChange={(event) => onApply((current) => patchPage(current, page.id, (item) => ({ ...item, chapterId: event.target.value || null })))} className={fieldClass}>
              <option value="">{copy("studio.noChapter")}</option>
              {doc.chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
            </select>
          </Field>
          <Field label={copy("studio.master")}>
            <select value={layout.masterPageId ?? ""} onChange={(event) => onApply((current) => patchPage(current, page.id, (item) => ({ ...item, layoutJson: { masterPageId: event.target.value || null, override: false } })))} className={fieldClass}>
              {doc.designTokensJson.masters.map((master) => <option key={master.id} value={master.id}>{master.name}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(page.layoutJson.override)}
              onChange={(event) => onApply((current) => patchPage(current, page.id, (item) => ({
                ...item,
                layoutJson: event.target.checked
                  ? { ...item.layoutJson, override: true, columns: layout.columns, marginMm: layout.marginMm, background: layout.background, decorations: layout.decorations, showPageNumber: layout.showPageNumber, align: layout.align }
                  : { masterPageId: layout.masterPageId, override: false },
              })))}
            />
            {copy("studio.customLayout")}
          </label>
          {!page.layoutJson.override ? <p className="text-xs text-slate-500">{copy("studio.masterNote")}</p> : null}
          <button type="button" className={buttonClass} onClick={() => onApply((current) => addMaster(current, page.id))}>{copy("studio.newMaster")}</button>
          <Field label={copy("studio.columns")}>
            <select value={layout.columns} onChange={(event) => onApply((current) => patchLayout(current, page.id, { columns: Number(event.target.value) }))} className={fieldClass}>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </Field>
          <div className="grid grid-cols-4 gap-1">
            {(["top", "right", "bottom", "left"] as const).map((edge) => (
              <Field key={edge} label={copy(edge === "top" ? "studio.marginTop" : edge === "right" ? "studio.marginRight" : edge === "bottom" ? "studio.marginBottom" : "studio.marginLeft")}>
                <input type="number" value={layout.marginMm[edge]} onChange={(event) => onApply((current) => patchLayout(current, page.id, { marginMm: { ...layout.marginMm, [edge]: Number(event.target.value) || 0 } }))} className={fieldClass} />
              </Field>
            ))}
          </div>
          <Field label={copy("studio.texture")}>
            <select value={layout.background.texture} onChange={(event) => onApply((current) => patchLayout(current, page.id, { background: { ...layout.background, texture: event.target.value as TextureId } }))} className={fieldClass}>
              {TEXTURES.map((texture) => <option key={texture} value={texture}>{copy(`texture.${texture}`)}</option>)}
            </select>
          </Field>
          <ColorField label={copy("studio.background")} value={layout.background.color} onChange={(value) => onApply((current) => patchLayout(current, page.id, { background: { ...layout.background, color: value } }))} />
          <Field label={copy("studio.align")}>
            <select value={layout.align} onChange={(event) => onApply((current) => patchLayout(current, page.id, { align: event.target.value as "left" | "center" }))} className={fieldClass}>
              <option value="left">{copy("studio.alignLeft")}</option>
              <option value="center">{copy("studio.alignCenter")}</option>
            </select>
          </Field>
          <div>
            <p className="mb-1 text-xs text-slate-500">{copy("studio.decorations")}</p>
            <div className="flex flex-wrap gap-1">
              {DECORATION_KINDS.map((kind) => (
                <button key={kind} type="button" className={chip(layout.decorations.some((item) => item.kind === kind))} onClick={() => onApply((current) => patchLayout(current, page.id, { decorations: toggleDecor(layout.decorations, kind) }))}>
                  {copy(`decor.${kind}`)}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs">{overflow ? copy("studio.overflow") : copy("studio.textFits")}</p>
          {overflow ? (
            <button type="button" className={buttonClass} onClick={() => onApply((current) => continueTextFlow(current, page.id, block?.id ?? null))}>
              {copy("studio.continueFlow")}
            </button>
          ) : null}
          <button type="button" className={buttonClass} onClick={() => onApply((current) => insertTableOfContents(current, copy("studio.toc")))}>
            {copy("studio.insertToc")}
          </button>
          <p className="text-xs text-slate-500">{copy("studio.flowNote")}</p>
        </section>
      ) : null}

      <section className="space-y-2 border-t border-slate-200 pt-3">
        <h2 className="text-xs uppercase tracking-[0.16em] text-slate-500">{copy("studio.chapters")}</h2>
        {doc.chapters.map((chapter) => (
          <input key={chapter.id} value={chapter.title} aria-label={copy("studio.chapterTitle")} onChange={(event) => onApply((current) => ({ ...current, chapters: current.chapters.map((item) => item.id === chapter.id ? { ...item, title: event.target.value } : item) }), "coalesce")} className={fieldClass} />
        ))}
        <button type="button" className={buttonClass} onClick={() => onApply((current) => addChapter(current, copy("studio.chapters")))}>{copy("studio.addChapter")}</button>
      </section>

      {page ? (
        <section className="space-y-2 border-t border-slate-200 pt-3">
          <h2 className="text-xs uppercase tracking-[0.16em] text-slate-500">{copy("studio.block")}</h2>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "heading", content: "" }))}>{copy("studio.addHeading")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "text", content: "" }))}>{copy("studio.addText")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "quote", content: "" }))}>{copy("studio.addQuote")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "image" }))}>{copy("studio.addImage")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "video" }))}>{copy("studio.addVideo")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "audio" }))}>{copy("studio.addAudio")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "row", time: "—", content: "" }))}>{copy("studio.addRow")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addBlock(current, page.id, { id: newMemoryId("block"), type: "spacer" }))}>{copy("studio.addSpacer")}</button>
            <button type="button" className={buttonClass} onClick={() => onApply((current) => addGallery(current, page.id))}>{copy("studio.addGallery")}</button>
          </div>
          {block ? (
            <>
              <div className="flex gap-1">
                <button type="button" className={buttonClass} onClick={() => onApply((current) => moveBlock(current, page.id, block.id, -1))}>{copy("studio.layerBack")}</button>
                <button type="button" className={buttonClass} onClick={() => onApply((current) => moveBlock(current, page.id, block.id, 1))}>{copy("studio.layerForward")}</button>
              </div>
              {block.type === "image" ? (
                <ImageUploadCropper
                  buttonLabel={copy("studio.upload")}
                  hint={copy("studio.upload")}
                  defaultAspect="free"
                  allowedAspects={["free", "1:1", "4:5", "16:9"]}
                  maxFileBytes={MEDIA_LIMITS.IMAGE.maxBytes}
                  previewUrl={media?.storageKey ? memoryMediaSrc(media.storageKey, "display") : null}
                  onCustomUpload={async (blob, name) => {
                    const file = new File([blob], name, { type: blob.type || "image/jpeg" });
                    await storeFile(file, "IMAGE", media?.id);
                    return { url: URL.createObjectURL(blob), name };
                  }}
                  onUploaded={() => {}}
                  onError={(message) => setUploadNote(message)}
                />
              ) : null}
              {block.type !== "image" && block.type !== "video" && block.type !== "audio" && block.type !== "toc" ? (
                <Field label={copy("studio.blockText")}>
                  <textarea value={block.content ?? ""} rows={5} onChange={(event) => onApply((current) => patchBlock(current, page.id, block.id, { content: event.target.value }), "coalesce")} className={fieldClass} />
                </Field>
              ) : null}
              {block.type === "row" ? (
                <Field label={copy("studio.rowTime")}>
                  <input value={block.time ?? ""} onChange={(event) => onApply((current) => patchBlock(current, page.id, block.id, { time: event.target.value }), "coalesce")} className={fieldClass} />
                </Field>
              ) : null}
              {block.type === "image" || block.type === "video" || block.type === "audio" ? (
                <MediaFields
                  kind={block.type === "video" ? "VIDEO" : block.type === "audio" ? "AUDIO" : "IMAGE"}
                  uploading={uploading}
                  note={uploadNote}
                  caption={media?.caption ?? ""}
                  transcript={media?.transcript ?? ""}
                  pending={Boolean(media?.pending)}
                  hasFile={Boolean(pendingFile)}
                  onCaption={(value) => media && onApply((current) => patchMedia(current, media.id, { caption: value }), "coalesce")}
                  onTranscript={(value) => media && onApply((current) => patchMedia(current, media.id, { transcript: value }), "coalesce")}
                  onFile={(file) => void storeFile(file, block.type === "video" ? "VIDEO" : block.type === "audio" ? "AUDIO" : "IMAGE", media?.id)}
                  onUpload={() => pendingFile && void storeFile(pendingFile, block.type === "video" ? "VIDEO" : block.type === "audio" ? "AUDIO" : "IMAGE", media?.id)}
                  hideFile={block.type === "image"}
                />
              ) : null}
              {media?.kind === "AUDIO" ? (
                <Field label={copy("studio.audioBook")}>
                  <select
                    value={audioScope(doc, media.id, page.id)}
                    onChange={(event) => onApply((current) => assignAudio(current, media.id, event.target.value, page))}
                    className={fieldClass}
                  >
                    <option value="none">{copy("studio.audioNone")}</option>
                    <option value="book">{copy("studio.audioBook")}</option>
                    <option value="chapter">{copy("studio.audioChapter")}</option>
                    <option value="page">{copy("studio.audioPage")}</option>
                  </select>
                </Field>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}
    </aside>
  );
}

function MediaFields({
  kind,
  uploading,
  note,
  caption,
  transcript,
  pending,
  hasFile,
  onCaption,
  onTranscript,
  onFile,
  onUpload,
  hideFile,
}: {
  kind: MediaKind;
  uploading: boolean;
  note: string | null;
  caption: string;
  transcript: string;
  pending: boolean;
  hasFile: boolean;
  onCaption: (value: string) => void;
  onTranscript: (value: string) => void;
  onFile: (file: File) => void;
  onUpload: () => void;
  hideFile?: boolean;
}) {
  const copy = useMemorybookCopy();
  return (
    <div className="space-y-2">
      {hideFile ? null : (
        <label className={`${buttonClass} inline-flex`}>
          {uploading ? copy("studio.uploading") : copy("studio.upload")}
          <input
            type="file"
            accept={MEDIA_LIMITS[kind].accept}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onFile(file);
            }}
          />
        </label>
      )}
      {pending && hasFile ? (
        <button type="button" className={buttonClass} onClick={onUpload}>{copy("studio.upload")}</button>
      ) : null}
      {pending && !hasFile ? <p className="text-xs">{copy("studio.uploadAgain")}</p> : null}
      {note ? <p className="text-xs text-slate-600">{note}</p> : null}
      <Field label={copy("studio.caption")}>
        <input value={caption} onChange={(event) => onCaption(event.target.value)} className={fieldClass} />
      </Field>
      {kind !== "IMAGE" ? (
        <Field label={copy("studio.transcript")}>
          <textarea value={transcript} rows={3} onChange={(event) => onTranscript(event.target.value)} className={fieldClass} />
        </Field>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label}>
      <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#111111"} onChange={(event) => onChange(event.target.value)} className="h-10 w-full" />
    </Field>
  );
}

const fieldClass = "w-full border border-slate-300 bg-white px-2 py-1";
const buttonClass = "min-h-9 border border-slate-300 bg-white px-2 text-xs";
function chip(active: boolean) {
  return `${buttonClass} ${active ? "border-slate-900" : ""}`;
}

function setFormat(doc: MemoryBookDocument, format: BookFormat): MemoryBookDocument {
  if (doc.format === format) return doc;
  return { ...doc, format, widthMm: doc.heightMm, heightMm: doc.widthMm };
}

function patchTokens(doc: MemoryBookDocument, patch: Partial<MemoryBookDocument["designTokensJson"]>): MemoryBookDocument {
  return { ...doc, designTokensJson: { ...doc.designTokensJson, ...patch } };
}

function patchPage(doc: MemoryBookDocument, pageId: string, recipe: (page: MemoryPage) => MemoryPage): MemoryBookDocument {
  return { ...doc, pages: doc.pages.map((page) => (page.id === pageId ? recipe(page) : page)) };
}

function patchBlock(doc: MemoryBookDocument, pageId: string, blockId: string, patch: Partial<Block>): MemoryBookDocument {
  return patchPage(doc, pageId, (page) => ({
    ...page,
    blocksJson: page.blocksJson.map((block) => (block.id === blockId ? { ...block, ...patch } : block)),
  }));
}

function patchLayout(doc: MemoryBookDocument, pageId: string, patch: Partial<ReturnType<typeof resolveLayout>>): MemoryBookDocument {
  const page = doc.pages.find((item) => item.id === pageId);
  if (!page) return doc;
  const current = resolveLayout(page, doc.designTokensJson);
  const next = { ...current, ...patch };
  if (page.layoutJson.override) {
    return patchPage(doc, pageId, (item) => ({
      ...item,
      layoutJson: {
        ...item.layoutJson,
        override: true,
        columns: next.columns,
        marginMm: next.marginMm,
        background: next.background,
        decorations: next.decorations,
        showPageNumber: next.showPageNumber,
        align: next.align,
      },
    }));
  }
  return {
    ...doc,
    designTokensJson: {
      ...doc.designTokensJson,
      masters: doc.designTokensJson.masters.map((master) =>
        master.id === current.masterPageId
          ? {
              ...master,
              layout: {
                columns: next.columns,
                marginMm: next.marginMm,
                background: next.background,
                decorations: next.decorations,
                showPageNumber: next.showPageNumber,
                align: next.align,
              },
            }
          : master
      ),
    },
  };
}

function toggleDecor(decorations: Decoration[], kind: Decoration["kind"]): Decoration[] {
  if (decorations.some((item) => item.kind === kind)) return decorations.filter((item) => item.kind !== kind);
  if (kind === "double-frame") return [...decorations, { kind, insetMm: 6 }];
  if (kind === "letterbox") return [...decorations, { kind, thicknessPercent: 5 }];
  if (kind === "year-rule") return [...decorations, { kind, xPercent: 12 }];
  return [...decorations, { kind } as Decoration];
}

function moveBlock(doc: MemoryBookDocument, pageId: string, blockId: string, direction: -1 | 1): MemoryBookDocument {
  return patchPage(doc, pageId, (page) => {
    const blocks = [...page.blocksJson];
    const index = blocks.findIndex((block) => block.id === blockId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= blocks.length) return page;
    const [item] = blocks.splice(index, 1);
    if (!item) return page;
    blocks.splice(next, 0, item);
    return { ...page, blocksJson: blocks };
  });
}

function addGallery(doc: MemoryBookDocument, pageId: string): MemoryBookDocument {
  return patchPage(doc, pageId, (page) => ({
    ...page,
    blocksJson: [
      ...page.blocksJson,
      { id: newMemoryId("block"), type: "image" },
      { id: newMemoryId("block"), type: "image" },
      { id: newMemoryId("block"), type: "image" },
    ],
  }));
}

function addBlock(doc: MemoryBookDocument, pageId: string, block: Block): MemoryBookDocument {
  return patchPage(doc, pageId, (page) => ({ ...page, blocksJson: [...page.blocksJson, block] }));
}

function addMaster(doc: MemoryBookDocument, pageId: string): MemoryBookDocument {
  const page = doc.pages.find((item) => item.id === pageId);
  if (!page) return doc;
  const layout = resolveLayout(page, doc.designTokensJson);
  const id = newMemoryId("master");
  return patchPage(
    {
      ...doc,
      designTokensJson: {
        ...doc.designTokensJson,
        masters: [
          ...doc.designTokensJson.masters,
          { id, name: `Master ${doc.designTokensJson.masters.length + 1}`, layout: { columns: layout.columns, marginMm: layout.marginMm, background: layout.background, decorations: layout.decorations, showPageNumber: layout.showPageNumber, align: layout.align } },
        ],
      },
    },
    pageId,
    (item) => ({ ...item, layoutJson: { masterPageId: id, override: false } })
  );
}

function attachMedia(
  doc: MemoryBookDocument,
  pageId: string,
  blockId: string,
  mediaId: string,
  kind: MediaKind,
  storageKey: string | null,
  pending: boolean
): MemoryBookDocument {
  const media = doc.media.some((item) => item.id === mediaId)
    ? doc.media.map((item) => (item.id === mediaId ? { ...item, storageKey: storageKey ?? item.storageKey, pending } : item))
    : [...doc.media, { id: mediaId, kind, storageKey, posterKey: null, caption: null, transcript: null, pending }];
  return patchBlock({ ...doc, media }, pageId, blockId, { mediaId });
}

function patchMedia(doc: MemoryBookDocument, mediaId: string, patch: { caption?: string; transcript?: string }): MemoryBookDocument {
  return {
    ...doc,
    media: doc.media.map((item) =>
      item.id === mediaId
        ? { ...item, caption: patch.caption ?? item.caption, transcript: patch.transcript ?? item.transcript }
        : item
    ),
  };
}

function audioScope(doc: MemoryBookDocument, mediaId: string, pageId: string): string {
  const assignment = doc.designTokensJson.audioAssignments.find((item) => item.mediaId === mediaId);
  if (!assignment) return "none";
  if (assignment.scope === "page" && assignment.targetId !== pageId) return "page";
  return assignment.scope;
}

function assignAudio(doc: MemoryBookDocument, mediaId: string, scope: string, page: MemoryPage): MemoryBookDocument {
  let scopeValue: "book" | "chapter" | "page" | null = null;
  if (scope === "book" || scope === "chapter" || scope === "page") scopeValue = scope;
  const targetId = scopeValue === "chapter" ? page.chapterId : scopeValue === "page" ? page.id : null;
  const kept = doc.designTokensJson.audioAssignments.filter((item) => {
    if (item.mediaId === mediaId) return false;
    if (scopeValue === "book" && item.scope === "book" && item.role === "ambience") return false;
    if (scopeValue === "chapter" && item.scope === "chapter" && item.targetId === targetId) return false;
    if (scopeValue === "page" && item.scope === "page" && item.targetId === page.id) return false;
    return true;
  });
  const audioAssignments = scopeValue
    ? [...kept, { mediaId, scope: scopeValue, targetId, role: scopeValue === "book" ? ("ambience" as const) : ("narration" as const) }]
    : kept;
  return { ...doc, designTokensJson: { ...doc.designTokensJson, audioAssignments } };
}
