"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useAudioOptional } from "@/components/memorybook-reader/audio-session";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { memoryMediaSrc, type MediaVariant } from "@/lib/memorybook-templates/media";
import { fontStack } from "@/lib/memorybook-templates/types";
import { coverRoleBlock } from "@/lib/memorybook-templates/cover-role";
import { numberSideFor, resolveLayout } from "@/lib/memorybook-templates/document";
import type {
  Block,
  BlockRole,
  Decoration,
  MemoryBookDocument,
  MemoryMedia,
  MemoryPage,
  TocEntry,
} from "@/lib/memorybook-templates/types";
import { cn } from "@/lib/utils";
import "./memorybook.css";

const MM_TO_PX = 96 / 25.4;

export type ImageLoading = "off" | "thumb" | "poster" | "display" | "full";

interface PageSurfaceProps {
  doc: MemoryBookDocument;
  page: MemoryPage;
  pageNumber: string | null;
  numberSide: "left" | "center" | "right";
  toc: TocEntry[];
  imageLoading: ImageLoading;
  mountVideo?: boolean;
  authoring?: boolean;
  selectedBlockId?: string | null;
  previewUrls?: Record<string, string>;
  onSelectBlock?: (id: string | null) => void;
  onJump?: (pageId: string) => void;
  onMeasureOverflow?: (pageId: string, overflow: boolean) => void;
}

export function PageSurface(props: PageSurfaceProps) {
  const { doc, page } = props;
  const tokens = doc.designTokensJson;
  const layout = resolveLayout(page, tokens);
  const onCover = page.pageType === "COVER" || page.pageType === "BACK_COVER";
  const paper = onCover ? tokens.coverPaper : layout.background.color;
  const ink = readableInk(paper, onCover ? tokens.coverInk : tokens.ink, onCover ? tokens.ink : tokens.coverInk);
  const chapter = doc.chapters.find((item) => item.id === page.chapterId) ?? null;
  const measureRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!props.onMeasureOverflow) return;
    const node = measureRef.current;
    if (!node || onCover) {
      props.onMeasureOverflow(page.id, false);
      return;
    }
    props.onMeasureOverflow(page.id, node.scrollHeight > node.clientHeight + 2);
  }, [doc, page, props, onCover]);

  return (
    <article
      className={cn("mb-page", `mb-texture-host`)}
      style={{ ["--mb-ink" as string]: ink, ["--mb-paper" as string]: paper, background: paper, color: ink }}
      data-reading-experience={doc.readingExperience}
      data-page-type={page.pageType}
      data-cover-structure={onCover ? tokens.coverStructure : undefined}
      onClick={props.authoring ? () => props.onSelectBlock?.(null) : undefined}
    >
      <div className={cn("mb-texture", `mb-texture-${onCover ? tokens.texture : layout.background.texture}`)} />
      {onCover ? (
        <CoverFace {...props} ink={ink} />
      ) : (
        <>
          <Decorations decorations={layout.decorations} accent={tokens.accent} />
          {chapter ? (
            <p
              className="absolute left-[8%] right-[8%] top-[4mm] truncate text-[8pt] uppercase"
              style={kickerStyle(doc)}
            >
              {chapter.title}
            </p>
          ) : null}
          <div
            ref={measureRef}
            className="absolute overflow-hidden"
            style={{
              top: `${layout.marginMm.top}mm`,
              right: `${layout.marginMm.right}mm`,
              bottom: `${layout.marginMm.bottom}mm`,
              left: `${layout.marginMm.left}mm`,
              textAlign: layout.align,
            }}
          >
            <Interior {...props} align={layout.align} columns={layout.columns} />
          </div>
        </>
      )}
      {props.pageNumber ? (
        <span
          className="absolute bottom-[5mm] text-[9pt]"
          style={{
            fontFamily: fontStack(tokens.bodyFont),
            color: tokens.muted,
            left: props.numberSide === "right" ? "auto" : props.numberSide === "center" ? "50%" : "8mm",
            right: props.numberSide === "right" ? "8mm" : "auto",
            transform: props.numberSide === "center" ? "translateX(-50%)" : undefined,
          }}
        >
          {props.pageNumber}
        </span>
      ) : null}
    </article>
  );
}

export function FittedBook({
  doc,
  pages,
  zoom = 1,
  pageNumbers,
  toc,
  imageLoadingFor,
  mountVideoPageId,
  authoring,
  selectedBlockId,
  previewUrls,
  onSelectBlock,
  onSelectPage,
  onJump,
  onMeasureOverflow,
}: {
  doc: MemoryBookDocument;
  pages: MemoryPage[];
  zoom?: number;
  pageNumbers: Record<string, string | null>;
  toc: TocEntry[];
  imageLoadingFor: (pageId: string) => ImageLoading;
  mountVideoPageId?: string | null;
  authoring?: boolean;
  selectedBlockId?: string | null;
  previewUrls?: Record<string, string>;
  onSelectBlock?: (pageId: string, blockId: string | null) => void;
  onSelectPage?: (pageId: string) => void;
  onJump?: (pageId: string) => void;
  onMeasureOverflow?: (pageId: string, overflow: boolean) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef(0.45);
  const boxRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const box = boxRef.current;
    if (!frame || !box) return;
    const measure = () => {
      const rect = frame.getBoundingClientRect();
      const pageW = doc.widthMm * MM_TO_PX;
      const pageH = doc.heightMm * MM_TO_PX;
      const spreadW = pages.length > 1 ? pageW * 2 + 18 : pageW;
      const scale = Math.min((rect.width - 28) / spreadW, (rect.height - 28) / pageH);
      const fit = Number.isFinite(scale) && scale > 0 ? scale : 0.4;
      fitRef.current = fit;
      const visual = fit * zoom;
      box.style.width = `${spreadW * visual}px`;
      box.style.height = `${pageH * visual}px`;
      const inner = box.firstElementChild as HTMLElement | null;
      if (inner) {
        inner.style.width = `${spreadW}px`;
        inner.style.height = `${pageH}px`;
        inner.style.transform = `scale(${visual})`;
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [doc.widthMm, doc.heightMm, pages.length, zoom]);

  const pageW = doc.widthMm * MM_TO_PX;
  const pageH = doc.heightMm * MM_TO_PX;

  return (
    <div ref={frameRef} className="flex h-full w-full items-center justify-center overflow-auto">
      <div ref={boxRef}>
        <div className="flex items-stretch" style={{ gap: pages.length > 1 ? 18 : 0, transformOrigin: "top left" }}>
          {pages.map((page) => (
            <div
              key={page.id}
              className="relative shrink-0 shadow-[0_18px_50px_rgba(30,24,18,0.18)]"
              style={{ width: pageW, height: pageH }}
              onClick={() => onSelectPage?.(page.id)}
            >
              <PageSurface
                doc={doc}
                page={page}
                pageNumber={pageNumbers[page.id] ?? null}
                numberSide={numberSideFor(doc, page.id, pages.length > 1)}
                toc={toc}
                imageLoading={imageLoadingFor(page.id)}
                mountVideo={mountVideoPageId === page.id}
                authoring={authoring}
                selectedBlockId={selectedBlockId}
                previewUrls={previewUrls}
                onSelectBlock={(id) => onSelectBlock?.(page.id, id)}
                onJump={onJump}
                onMeasureOverflow={onMeasureOverflow}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PageThumb({
  doc,
  page,
  width = 76,
}: {
  doc: MemoryBookDocument;
  page: MemoryPage;
  width?: number;
}) {
  const pageW = doc.widthMm * MM_TO_PX;
  const pageH = doc.heightMm * MM_TO_PX;
  const scale = width / pageW;
  return (
    <div className="pointer-events-none relative overflow-hidden" style={{ width, height: pageH * scale }}>
      <div style={{ width: pageW, height: pageH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <PageSurface
          doc={doc}
          page={page}
          pageNumber={null}
          numberSide="center"
          toc={[]}
          imageLoading="thumb"
        />
      </div>
    </div>
  );
}

function CoverFace(props: PageSurfaceProps & { ink: string }) {
  const tokens = props.doc.designTokensJson;
  const back = props.page.pageType === "BACK_COVER";
  const shared = { ...props, back };
  switch (tokens.coverStructure) {
    case "cloth-spine-block":
      return <ClothCover {...shared} />;
    case "asymmetric-folio":
      return <FolioCover {...shared} />;
    case "letterbox-card":
      return <LetterboxCover {...shared} />;
    case "double-rule-register":
      return <RegisterCover {...shared} />;
    case "caption-band-plate":
      return <PlateCover {...shared} />;
    case "vertical-year-spine":
      return <YearCover {...shared} />;
    case "stacked-quiet":
      return <QuietCover {...shared} />;
    case "single-hairline":
      return <HairlineCover {...shared} />;
    case "arched-window":
      return <ArchCover {...shared} />;
    default:
      return <MedallionCover {...shared} />;
  }
}

type CoverProps = PageSurfaceProps & { ink: string; back: boolean };

function MedallionCover(props: CoverProps) {
  const accent = props.doc.designTokensJson.accent;
  return (
    <div className="absolute inset-0">
      <CornerMarks color={accent} />
      <svg viewBox="0 0 200 250" className="absolute left-1/2 top-[16%] h-[42%] w-[58%] -translate-x-1/2" aria-hidden>
        <ellipse cx="100" cy="125" rx="72" ry="98" fill="none" stroke={accent} strokeWidth="1.4" />
        <ellipse cx="100" cy="125" rx="64" ry="90" fill="none" stroke={accent} strokeWidth="0.45" />
      </svg>
      <CoverImage {...props} className="absolute left-1/2 top-[18%] h-[38%] w-[42%] -translate-x-1/2" clip="ellipse(46% 48% at 50% 50%)" />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[12%] top-[70%] text-center" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute inset-x-[10%] top-[10%] text-center" kicker />
          <RoleLine {...props} role="title" className="absolute inset-x-[8%] top-[62%] text-center" title />
          <RoleLine {...props} role="subtitle" className="absolute inset-x-[12%] top-[76%] text-center" />
          <RoleLine {...props} role="dates" className="absolute inset-x-[12%] top-[84%] text-center" muted />
        </>
      )}
    </div>
  );
}

function ClothCover(props: CoverProps) {
  const tokens = props.doc.designTokensJson;
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-y-0 left-0" style={{ width: "12%", background: tokens.coverPaper, filter: "brightness(0.78)" }} />
      <div className="absolute right-[8%] top-[8%] h-[9%] w-[9%] border" style={{ borderColor: tokens.accent }} />
      <div className="absolute left-[20%] right-[10%] top-[64%] h-px" style={{ background: tokens.accent }} />
      <div className="absolute left-[20%] right-[28%] top-[80%] h-px" style={{ background: tokens.accent }} />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute left-[20%] right-[8%] top-[70%]" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute left-[20%] right-[8%] top-[58%]" kicker />
          <RoleLine {...props} role="title" className="absolute left-[20%] right-[8%] top-[66%] text-left" title />
          <RoleLine {...props} role="subtitle" className="absolute left-[20%] right-[8%] top-[84%]" muted />
          <RoleLine {...props} role="dates" className="absolute left-[20%] right-[8%] top-[90%]" muted />
        </>
      )}
    </div>
  );
}

function FolioCover(props: CoverProps) {
  const ink = props.ink;
  return (
    <div className="absolute inset-0">
      <div className="absolute bottom-[12%] top-[12%] w-px" style={{ left: "64%", background: ink }} />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute left-[8%] top-[42%] w-[48%]" title />
      ) : (
        <>
          <RoleLine {...props} role="title" className="absolute left-[6%] top-[22%] w-[54%] text-left" title />
          <RoleLine {...props} role="kicker" className="absolute left-[70%] right-[6%] top-[16%]" kicker />
          <RoleLine {...props} role="dates" className="absolute left-[70%] right-[6%] top-[28%]" muted />
          <RoleLine {...props} role="subtitle" className="absolute left-[70%] right-[6%] top-[40%]" />
        </>
      )}
    </div>
  );
}

function LetterboxCover(props: CoverProps) {
  const tokens = props.doc.designTokensJson;
  return (
    <div className="absolute inset-0" style={{ background: tokens.coverPaper, color: tokens.coverInk }}>
      <div className="absolute inset-x-0 top-0 h-[10%]" style={{ background: "#050506" }} />
      <div className="absolute inset-x-0 bottom-0 h-[10%]" style={{ background: "#050506" }} />
      <div className="absolute left-[18%] right-[18%] top-[46%] h-px" style={{ background: tokens.accent }} />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[12%] top-[40%] text-center" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute inset-x-[10%] top-[30%] text-center" kicker />
          <RoleLine {...props} role="title" className="absolute inset-x-[8%] top-[50%] text-center" title />
          <RoleLine {...props} role="subtitle" className="absolute inset-x-[12%] top-[66%] text-center" />
          <RoleLine {...props} role="dates" className="absolute inset-x-[12%] top-[76%] text-center" muted />
        </>
      )}
    </div>
  );
}

function RegisterCover(props: CoverProps) {
  const accent = props.doc.designTokensJson.accent;
  return (
    <div className="absolute inset-0">
      <div className="absolute border" style={{ inset: "6mm", borderColor: accent }} />
      <div className="absolute border" style={{ inset: "8.5mm", borderColor: accent }} />
      <Diamond color={accent} className="absolute left-1/2 top-[28%] -translate-x-1/2" />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[14%] top-[46%] text-center" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute inset-x-[12%] top-[18%] text-center" kicker />
          <RoleLine {...props} role="title" className="absolute inset-x-[10%] top-[40%] text-center" title italic />
          <RoleLine {...props} role="subtitle" className="absolute inset-x-[12%] top-[62%] text-center" />
          <RoleLine {...props} role="dates" className="absolute inset-x-[12%] top-[74%] text-center" muted />
        </>
      )}
    </div>
  );
}

function PlateCover(props: CoverProps) {
  const image = props.page.blocksJson.find((block) => block.type === "image");
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-x-0 top-0 h-[74%] overflow-hidden">
        <PlateArt />
        {image ? <CoverImage {...props} block={image} className="absolute inset-0" /> : null}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[26%]" style={{ background: props.doc.designTokensJson.coverPaper }} />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[6%] bottom-[8%]" />
      ) : (
        <>
          <RoleLine {...props} role="title" className="absolute bottom-[12%] left-[6%] right-[36%]" title />
          <RoleLine {...props} role="subtitle" className="absolute bottom-[6%] left-[6%] right-[6%]" muted />
          <RoleLine {...props} role="dates" className="absolute bottom-[13%] right-[6%] text-right" muted />
        </>
      )}
    </div>
  );
}

function YearCover(props: CoverProps) {
  const accent = props.doc.designTokensJson.accent;
  return (
    <div className="absolute inset-0">
      <div className="absolute bottom-[8%] top-[8%] w-px" style={{ left: "18%", background: accent }} />
      {[16, 32, 50, 68, 84].map((top) => (
        <div key={top} className="absolute h-px w-[4%]" style={{ left: "18%", top: `${top}%`, background: accent }} />
      ))}
      <RoleLine {...props} role="year-start" className="absolute left-[22%] top-[8%]" muted />
      <RoleLine {...props} role="year-end" className="absolute left-[22%] bottom-[8%]" muted />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute left-[28%] right-[8%] top-[46%]" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute left-[28%] right-[8%] top-[36%]" kicker />
          <RoleLine {...props} role="title" className="absolute left-[12%] right-[8%] top-[44%]" title />
          <RoleLine {...props} role="dates" className="absolute left-[28%] right-[8%] top-[60%]" muted />
        </>
      )}
    </div>
  );
}

function QuietCover(props: CoverProps) {
  const accent = props.doc.designTokensJson.accent;
  return (
    <div className="absolute inset-0">
      <Diamond color={accent} className="absolute left-1/2 top-[38%] -translate-x-1/2" />
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[14%] top-[52%] text-center" />
      ) : (
        <>
          <RoleLine {...props} role="title" className="absolute inset-x-[12%] top-[48%] text-center" title />
          <RoleLine {...props} role="subtitle" className="absolute inset-x-[16%] top-[64%] text-center" />
          <RoleLine {...props} role="dates" className="absolute inset-x-[16%] top-[74%] text-center" muted />
        </>
      )}
    </div>
  );
}

function HairlineCover(props: CoverProps) {
  const ink = props.ink;
  return (
    <div className="absolute inset-0">
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute left-[12%] top-[46%] right-[20%]" title />
      ) : (
        <>
          <RoleLine {...props} role="title" className="absolute left-[12%] right-[16%] top-[42%]" title />
          <div className="absolute left-[12%] top-[56%] h-px w-[28%]" style={{ background: ink }} />
          <RoleLine {...props} role="dates" className="absolute left-[12%] top-[62%]" muted />
        </>
      )}
    </div>
  );
}

function ArchCover(props: CoverProps) {
  const tokens = props.doc.designTokensJson;
  return (
    <div className="absolute inset-0">
      <svg viewBox="0 0 200 220" className="absolute left-1/2 top-[8%] h-[48%] w-[62%] -translate-x-1/2" aria-hidden>
        <path d="M36 190 V96 A64 64 0 0 1 164 96 V190" fill={tokens.paper} stroke={tokens.ink} strokeWidth="2" />
        <path d="M36 190 H164" fill="none" stroke={tokens.ink} strokeWidth="2" />
        <path d="M94 168 C94 150 100 140 100 124 C100 140 106 150 106 168 Z" fill={tokens.accent} />
      </svg>
      {props.back ? (
        <RoleLine {...props} role="colophon" className="absolute inset-x-[12%] top-[68%] text-center" />
      ) : (
        <>
          <RoleLine {...props} role="kicker" className="absolute inset-x-[10%] top-[60%] text-center" kicker />
          <RoleLine {...props} role="title" className="absolute inset-x-[8%] top-[68%] text-center" title />
          <RoleLine {...props} role="subtitle" className="absolute inset-x-[12%] top-[82%] text-center" />
          <RoleLine {...props} role="dates" className="absolute inset-x-[12%] top-[90%] text-center" muted />
        </>
      )}
    </div>
  );
}

function Interior(props: PageSurfaceProps & { align: "left" | "center"; columns: number }) {
  if (props.page.pageType === "GALLERY") return <GalleryPage {...props} />;
  if (props.page.pageType === "TIMELINE") return <TimelinePage {...props} />;
  if (props.page.pageType === "PROGRAMME") return <ProgrammePage {...props} />;
  if (props.page.pageType === "VIDEO") return <VideoPage {...props} />;
  const spanning = props.page.blocksJson.filter((block) => block.type === "heading" && block.column == null);
  const rest = props.page.blocksJson.filter((block) => !(block.type === "heading" && block.column == null));
  return (
    <div className="flex h-full flex-col gap-[1.2em]">
      {spanning.map((block) => (
        <BlockView key={block.id} {...props} block={block} />
      ))}
      <div
        className="grid min-h-0 flex-1"
        style={{ gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))`, gap: props.columns > 1 ? "5%" : 0 }}
      >
        {Array.from({ length: props.columns }, (_, column) => (
          <div key={column} className="mb-column flex flex-col gap-[0.8em]" style={{ textAlign: props.align }}>
            {rest
              .filter((block) => (block.column ?? 0) === column)
              .map((block) => (
                <BlockView key={block.id} {...props} block={block} />
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function GalleryPage(props: PageSurfaceProps) {
  const images = props.page.blocksJson.filter((block) => block.type === "image");
  const captions = props.page.blocksJson.filter((block) => block.type !== "image");
  return (
    <div className="flex h-full flex-col gap-[4%]">
      <div className="grid min-h-0 flex-1 gap-[3%]" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, images.length))}, minmax(0, 1fr))` }}>
        {images.map((block) => (
          <BlockView key={block.id} {...props} block={block} />
        ))}
      </div>
      {captions.map((block) => (
        <BlockView key={block.id} {...props} block={block} />
      ))}
    </div>
  );
}

function TimelinePage(props: PageSurfaceProps) {
  const headings = props.page.blocksJson.filter((block) => block.type === "heading");
  const items: Array<{ marker: Block; texts: Block[] }> = [];
  for (const block of props.page.blocksJson) {
    if (block.type === "heading") continue;
    if (block.type === "marker" || items.length === 0) {
      items.push({ marker: block.type === "marker" ? block : block, texts: block.type === "marker" ? [] : [block] });
      continue;
    }
    items[items.length - 1]?.texts.push(block);
  }
  return (
    <div className="flex h-full flex-col gap-[0.8em]">
      {headings.map((block) => (
        <BlockView key={block.id} {...props} block={block} />
      ))}
      <div className="flex flex-col gap-[0.9em]">
        {items.map((item) => (
          <div key={item.marker.id} className="grid grid-cols-[18%_1fr] gap-[4%]">
            <BlockView {...props} block={item.marker} />
            <div>
              {item.texts.map((block) => (
                <BlockView key={block.id} {...props} block={block} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProgrammePage(props: PageSurfaceProps) {
  return (
    <div className="flex h-full flex-col gap-[0.7em]">
      {props.page.blocksJson.map((block) => (
        <BlockView key={block.id} {...props} block={block} />
      ))}
    </div>
  );
}

function VideoPage(props: PageSurfaceProps) {
  return (
    <div className="flex h-full flex-col justify-center gap-[4%]">
      {props.page.blocksJson.map((block) => (
        <BlockView key={block.id} {...props} block={block} />
      ))}
    </div>
  );
}

function BlockView(props: PageSurfaceProps & { block: Block }) {
  const { block } = props;
  const tokens = props.doc.designTokensJson;
  const selected = props.selectedBlockId === block.id;
  if (block.type === "spacer") return <div className="h-[1em]" />;
  if (block.type === "toc") return <TocList {...props} />;
  if (block.type === "image") return <ImageFrame {...props} block={block} selected={selected} />;
  if (block.type === "video") return <VideoFrame {...props} block={block} selected={selected} />;
  if (block.type === "audio") return <AudioFrame {...props} block={block} selected={selected} />;
  if (block.type === "row") {
    return (
      <Selectable {...props} block={block} selected={selected} className="flex items-baseline justify-between gap-4">
        <span style={bodyStyle(props.doc)}>{block.time}</span>
        <span className="flex-1 border-b border-dotted" style={{ borderColor: tokens.muted }} />
        <span style={bodyStyle(props.doc)}>{block.content}</span>
      </Selectable>
    );
  }
  if (block.type === "marker") {
    return (
      <Selectable {...props} block={block} selected={selected}>
        <span style={{ ...displayStyle(props.doc), color: tokens.accent, fontSize: "12pt" }}>{block.content}</span>
      </Selectable>
    );
  }
  if (block.type === "quote") {
    return (
      <Selectable {...props} block={block} selected={selected} className="border-l-2 pl-[0.8em]" style={{ borderColor: tokens.accent }}>
        <p style={{ ...displayStyle(props.doc), fontSize: `${Math.max(13, tokens.headingSizePt * 0.45)}pt`, fontStyle: "italic" }}>
          {block.content}
        </p>
      </Selectable>
    );
  }
  const heading = block.type === "heading";
  return (
    <Selectable {...props} block={block} selected={selected}>
      <p
        className="whitespace-pre-wrap"
        style={
          heading
            ? { ...displayStyle(props.doc), fontSize: `${tokens.headingSizePt}pt`, lineHeight: 1.05 }
            : { ...bodyStyle(props.doc), color: block.type === "caption" ? tokens.muted : undefined }
        }
      >
        {block.content}
      </p>
    </Selectable>
  );
}

function TocList(props: PageSurfaceProps) {
  const tokens = props.doc.designTokensJson;
  return (
    <ol className="flex flex-col gap-[0.55em]">
      {props.toc.map((entry) => {
        const inner = (
          <>
            <span style={bodyStyle(props.doc)}>{entry.title}</span>
            <span style={{ ...bodyStyle(props.doc), color: tokens.muted }}>{entry.label}</span>
          </>
        );
        if (props.onJump && entry.pageId) {
          return (
            <li key={entry.chapterId}>
              <button type="button" className="flex w-full items-baseline justify-between gap-3 text-left" onClick={() => props.onJump?.(entry.pageId!)}>
                {inner}
              </button>
            </li>
          );
        }
        return (
          <li key={entry.chapterId} className="flex items-baseline justify-between gap-3">
            {inner}
          </li>
        );
      })}
    </ol>
  );
}

function ImageFrame({ block, selected, ...props }: PageSurfaceProps & { block: Block; selected: boolean }) {
  const copy = useMemorybookCopy();
  const media = mediaFor(props.doc, block.mediaId);
  const preview = media ? props.previewUrls?.[media.id] : undefined;
  const variant: MediaVariant = props.imageLoading === "full" ? "full" : props.imageLoading === "thumb" ? "thumb" : "display";
  const src =
    props.imageLoading === "off" || props.imageLoading === "poster"
      ? null
      : preview || memoryMediaSrc(media?.storageKey, variant);
  return (
    <Selectable {...props} block={block} selected={selected} className="block h-full min-h-[18%]">
      <figure className="h-full">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={media?.caption || copy("reader.photograph")} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full min-h-[4.5rem] w-full items-center justify-center border" style={{ borderColor: props.doc.designTokensJson.accent }}>
            <span className="text-[8pt] uppercase tracking-[0.14em]" style={{ color: props.doc.designTokensJson.muted }}>
              {props.authoring ? copy("reader.photograph") : ""}
            </span>
          </div>
        )}
        {media?.caption ? (
          <figcaption className="mt-[0.4em]" style={{ ...bodyStyle(props.doc), color: props.doc.designTokensJson.muted }}>
            {media.caption}
          </figcaption>
        ) : null}
      </figure>
    </Selectable>
  );
}

function VideoFrame({ block, selected, ...props }: PageSurfaceProps & { block: Block; selected: boolean }) {
  const copy = useMemorybookCopy();
  const audio = useAudioOptional();
  const ref = useRef<HTMLVideoElement>(null);
  const media = mediaFor(props.doc, block.mediaId);
  const poster = memoryMediaSrc(media?.posterKey, "poster");
  const src = props.mountVideo ? props.previewUrls?.[media?.id ?? ""] || memoryMediaSrc(media?.storageKey, "display") : null;

  useLayoutEffect(() => {
    audio?.registerVideo(block.id, ref.current);
    return () => audio?.registerVideo(block.id, null);
  }, [audio, block.id, props.mountVideo, src]);

  return (
    <Selectable {...props} block={block} selected={selected}>
      <figure>
        {props.mountVideo && src ? (
          <video
            ref={ref}
            className="aspect-video w-full bg-black"
            controls
            playsInline
            preload="none"
            poster={poster ?? undefined}
            aria-label={media?.caption || copy("reader.video")}
            onPlay={() => audio?.claimVideo(block.id)}
            onPause={() => audio?.releaseVideo(block.id)}
          >
            <source src={src} />
          </video>
        ) : poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt={media?.caption || copy("reader.video")} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center bg-[#111]" style={{ color: "#f3eee6" }}>
            <span className="text-[9pt] uppercase tracking-[0.18em]">{copy("reader.video")}</span>
          </div>
        )}
        {media?.caption ? <figcaption style={{ ...bodyStyle(props.doc), marginTop: "0.4em" }}>{media.caption}</figcaption> : null}
        {media?.transcript ? (
          <details className="mt-[0.4em]">
            <summary style={bodyStyle(props.doc)}>{copy("reader.transcript")}</summary>
            <p className="whitespace-pre-wrap" style={bodyStyle(props.doc)}>{media.transcript}</p>
          </details>
        ) : null}
      </figure>
    </Selectable>
  );
}

function AudioFrame({ block, selected, ...props }: PageSurfaceProps & { block: Block; selected: boolean }) {
  const copy = useMemorybookCopy();
  const audio = useAudioOptional();
  const media = mediaFor(props.doc, block.mediaId);
  if (!media && !props.authoring) return null;
  const source = media ? props.previewUrls?.[media.id] || memoryMediaSrc(media.storageKey, "full") : null;
  const playing = Boolean(media && source && audio?.narrationId === media.id);
  return (
    <Selectable {...props} block={block} selected={selected}>
      <div className="flex flex-col gap-2">
        {media && source ? (
          <button
            type="button"
            className="w-fit border px-3 py-1 text-[10pt]"
            style={{ borderColor: props.doc.designTokensJson.accent }}
            aria-label={playing ? copy("reader.narrationPause") : copy("reader.narrationPlay")}
            onClick={(event) => {
              event.stopPropagation();
              audio?.playNarration(media);
            }}
          >
            {playing ? copy("reader.narrationPause") : copy("reader.narrationPlay")}
          </button>
        ) : props.authoring ? (
          <p style={{ ...bodyStyle(props.doc), color: props.doc.designTokensJson.muted }}>{copy("studio.noMedia")}</p>
        ) : null}
        {media?.caption ? <p style={bodyStyle(props.doc)}>{media.caption}</p> : null}
        {media?.transcript ? (
          <details>
            <summary style={bodyStyle(props.doc)}>{copy("reader.transcript")}</summary>
            <p className="whitespace-pre-wrap" style={bodyStyle(props.doc)}>{media.transcript}</p>
          </details>
        ) : null}
      </div>
    </Selectable>
  );
}

function CoverImage({
  className,
  clip,
  block,
  ...props
}: CoverProps & { className?: string; clip?: string; block?: Block }) {
  const copy = useMemorybookCopy();
  const image = block ?? props.page.blocksJson.find((item) => item.type === "image");
  if (!image) return null;
  const media = mediaFor(props.doc, image.mediaId);
  const src =
    props.imageLoading === "off"
      ? null
      : props.previewUrls?.[media?.id ?? ""] || memoryMediaSrc(media?.storageKey, props.imageLoading === "thumb" ? "thumb" : "display");
  if (!src && !props.authoring) return null;
  const selected = props.selectedBlockId === image.id;
  return (
    <Selectable {...props} block={image} selected={selected} className={className}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={media?.caption || copy("reader.photograph")} loading="lazy" decoding="async" className="h-full w-full object-cover" style={{ clipPath: clip }} />
      ) : (
        <span className="block h-full w-full" />
      )}
    </Selectable>
  );
}

function RoleLine({
  role,
  className,
  kicker,
  title,
  muted,
  italic,
  ...props
}: CoverProps & { role: BlockRole; className?: string; kicker?: boolean; title?: boolean; muted?: boolean; italic?: boolean }) {
  const block = coverRoleBlock(props.page.blocksJson, role);
  if (!block?.content) return null;
  const tokens = props.doc.designTokensJson;
  return (
    <Selectable {...props} block={block} selected={props.selectedBlockId === block.id} className={className}>
      <p
        className="whitespace-pre-wrap"
        style={{
          ...(title || kicker ? displayStyle(props.doc) : bodyStyle(props.doc)),
          fontSize: title ? `${tokens.headingSizePt}pt` : kicker ? "9pt" : undefined,
          textTransform: kicker ? "uppercase" : undefined,
          fontStyle: italic ? "italic" : undefined,
          lineHeight: title ? 0.95 : 1.3,
          color: muted ? tokens.muted : undefined,
        }}
      >
        {block.content}
      </p>
    </Selectable>
  );
}

function Selectable({
  block,
  selected,
  authoring,
  onSelectBlock,
  className,
  style,
  children,
}: PageSurfaceProps & { block: Block; selected: boolean; className?: string; style?: CSSProperties; children: ReactNode }) {
  const accent = undefined;
  void accent;
  const styleWithSelection: CSSProperties = {
    ...style,
    outline: selected ? "1.5px solid currentColor" : undefined,
    outlineOffset: 3,
  };
  if (!authoring) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  if (block.type === "audio" || block.type === "video") {
    return (
      <div
        className={className}
        style={styleWithSelection}
        onClick={(event) => {
          event.stopPropagation();
          onSelectBlock?.(block.id);
        }}
      >
        {children}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={cn("max-w-full text-left", className)}
      style={styleWithSelection}
      onClick={(event) => {
        event.stopPropagation();
        onSelectBlock?.(block.id);
      }}
    >
      {children}
    </button>
  );
}

function Decorations({ decorations, accent }: { decorations: Decoration[]; accent: string }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {decorations.map((item, index) => {
        const key = `${item.kind}-${index}`;
        if (item.kind === "corner-marks") return <CornerMarks key={key} color={accent} />;
        if (item.kind === "double-frame") {
          return (
            <div key={key}>
              <div className="absolute border" style={{ inset: `${item.insetMm}mm`, borderColor: accent }} />
              <div className="absolute border" style={{ inset: `${item.insetMm + 2.2}mm`, borderColor: accent }} />
            </div>
          );
        }
        if (item.kind === "letterbox") {
          return (
            <div key={key}>
              <div className="absolute inset-x-0 top-0 bg-[#111]" style={{ height: `${item.thicknessPercent}%` }} />
              <div className="absolute inset-x-0 bottom-0 bg-[#111]" style={{ height: `${item.thicknessPercent}%` }} />
            </div>
          );
        }
        if (item.kind === "gutter-rule") {
          return <div key={key} className="absolute bottom-[8%] top-[8%] w-px" style={{ left: "7%", background: accent }} />;
        }
        if (item.kind === "year-rule") {
          return <div key={key} className="absolute bottom-[8%] top-[8%] w-px" style={{ left: `${item.xPercent}%`, background: accent }} />;
        }
        if (item.kind === "diamond") return <Diamond key={key} color={accent} className="absolute left-1/2 top-[7%] -translate-x-1/2" />;
        if (item.kind === "arch") {
          return (
            <svg key={key} viewBox="0 0 120 36" className="absolute left-1/2 top-[6%] w-[28%] -translate-x-1/2">
              <path d="M8 34 V18 A52 52 0 0 1 112 18 V34" fill="none" stroke={accent} strokeWidth="1.4" />
            </svg>
          );
        }
        if (item.kind === "hairline") {
          return <div key={key} className="absolute left-1/2 top-[8%] h-px w-[18%] -translate-x-1/2" style={{ background: accent }} />;
        }
        return <div key={key} className="absolute left-[8%] right-[8%] top-[7%] h-px" style={{ background: accent }} />;
      })}
    </div>
  );
}

function CornerMarks({ color }: { color: string }) {
  const corners = [
    { className: "left-[6%] top-[5%]", d: "M0 16 V0 H16" },
    { className: "right-[6%] top-[5%]", d: "M0 0 H16 V16" },
    { className: "left-[6%] bottom-[5%]", d: "M0 0 V16 H16" },
    { className: "right-[6%] bottom-[5%]", d: "M16 0 V16 H0" },
  ];
  return (
    <>
      {corners.map((corner) => (
        <svg key={corner.className} viewBox="0 0 16 16" className={cn("absolute h-[7%] w-[7%]", corner.className)} aria-hidden>
          <path d={corner.d} fill="none" stroke={color} strokeWidth="1" />
        </svg>
      ))}
    </>
  );
}

function Diamond({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("h-[10px] w-[10px]", className)} aria-hidden>
      <path d="M10 1 L19 10 L10 19 L1 10 Z" fill="none" stroke={color} strokeWidth="1" />
    </svg>
  );
}

function PlateArt() {
  return (
    <svg viewBox="0 0 400 260" className="h-full w-full" aria-hidden>
      <rect width="400" height="260" fill="#c5c9ce" />
      <rect x="28" y="24" width="180" height="190" fill="#8e979f" />
      <rect x="150" y="58" width="210" height="150" fill="#e7e9eb" />
      <circle cx="292" cy="118" r="36" fill="none" stroke="#1f2428" strokeWidth="2" />
    </svg>
  );
}

function displayStyle(doc: MemoryBookDocument): CSSProperties {
  return {
    fontFamily: fontStack(doc.designTokensJson.displayFont),
    letterSpacing: `${doc.designTokensJson.trackingEm}em`,
  };
}

function bodyStyle(doc: MemoryBookDocument): CSSProperties {
  return {
    fontFamily: fontStack(doc.designTokensJson.bodyFont),
    fontSize: `${doc.designTokensJson.bodySizePt}pt`,
    lineHeight: doc.designTokensJson.lineHeight,
  };
}

function kickerStyle(doc: MemoryBookDocument): CSSProperties {
  return {
    fontFamily: fontStack(doc.designTokensJson.bodyFont),
    letterSpacing: "0.16em",
    color: doc.designTokensJson.muted,
  };
}

function mediaFor(doc: MemoryBookDocument, id?: string): MemoryMedia | undefined {
  if (!id) return undefined;
  return doc.media.find((item) => item.id === id);
}

function readableInk(background: string, preferred: string, alternate: string): string {
  const gap = Math.abs(luminance(background) - luminance(preferred));
  return gap < 0.28 ? alternate : preferred;
}

function luminance(hex: string): number {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return 0;
  const channel = (pair: string) => {
    const value = parseInt(pair, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(raw.slice(0, 2)) + 0.7152 * channel(raw.slice(2, 4)) + 0.0722 * channel(raw.slice(4, 6));
}
