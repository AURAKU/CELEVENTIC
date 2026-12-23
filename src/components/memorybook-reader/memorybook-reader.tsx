"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AudioProvider, useAudioOptional } from "@/components/memorybook-reader/audio-session";
import { FittedBook, PageThumb, type ImageLoading } from "@/components/memorybook-reader/page-surface";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { customerShareOrigin } from "@/lib/app-url";
import { downloadMemoryBookPdf, saveBlobAsFile } from "@/lib/memorybook-export-client";
import { memoryBookPublicUrl } from "@/lib/memorybook-qr";
import {
  buildSpreads,
  pageNumberMap,
  positionStorageKey,
  prefersDoublePage,
  sortedPages,
  tableOfContents,
} from "@/lib/memorybook-templates";
import { clampReaderIndex, visiblePages } from "@/lib/memorybook-templates/visible-page";
import type { MemoryBookDocument, MemoryPage } from "@/lib/memorybook-templates/types";
import { cn } from "@/lib/utils";

export function MemorybookReader({
  doc,
  publicId,
  previewUrls,
  playback = true,
  accessPassword,
}: {
  doc: MemoryBookDocument;
  publicId: string;
  previewUrls?: Record<string, string>;
  playback?: boolean;
  accessPassword?: string;
}) {
  return (
    <AudioProvider doc={doc} previewUrls={playback ? previewUrls : undefined}>
      <ReaderStage
        doc={doc}
        publicId={publicId}
        previewUrls={playback ? previewUrls : undefined}
        playback={playback}
        accessPassword={accessPassword}
      />
    </AudioProvider>
  );
}

function ReaderStage({
  doc,
  publicId,
  previewUrls,
  playback,
  accessPassword,
}: {
  doc: MemoryBookDocument;
  publicId: string;
  previewUrls?: Record<string, string>;
  playback: boolean;
  accessPassword?: string;
}) {
  const copy = useMemorybookCopy();
  const audio = useAudioOptional();
  const rootRef = useRef<HTMLDivElement>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNote, setPdfNote] = useState("");
  const pages = useMemo(() => sortedPages(doc), [doc]);
  const numbers = useMemo(() => pageNumberMap(doc), [doc]);
  const toc = useMemo(() => tableOfContents(doc), [doc]);
  const [index, setIndex] = useState(0);
  const [doublePage, setDoublePage] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [thumbs, setThumbs] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [slideshow, setSlideshow] = useState(false);
  const [leaf, setLeaf] = useState<"forward" | "back" | null>(null);
  const restored = useRef(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      const width = window.innerWidth;
      const mobile = width < 900 || (coarseQuery.matches && width < 1100);
      setDoublePage(prefersDoublePage({ format: doc.format, viewportWidth: width, mobile }));
      setReduced(motionQuery.matches);
    };
    apply();
    coarseQuery.addEventListener("change", apply);
    motionQuery.addEventListener("change", apply);
    window.addEventListener("resize", apply);
    return () => {
      coarseQuery.removeEventListener("change", apply);
      motionQuery.removeEventListener("change", apply);
      window.removeEventListener("resize", apply);
    };
  }, [doc.format]);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = sessionStorage.getItem(positionStorageKey(publicId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as { index?: number };
      if (typeof parsed.index === "number") {
        setIndex(clampReaderIndex(pages.length, parsed.index));
      }
    } catch {
      /* ignore a bad session value */
    }
  }, [pages.length, publicId]);

  useEffect(() => {
    try {
      sessionStorage.setItem(positionStorageKey(publicId), JSON.stringify({ index }));
    } catch {
      /* private mode */
    }
  }, [index, publicId]);

  const turnTo = useCallback(
    (next: number, direction: "forward" | "back") => {
      const clamped = clampReaderIndex(pages.length, next);
      setIndex((current) => {
        if (current === clamped) return current;
        if (!reduced && doc.readingExperience !== "minimal-remembrance") setLeaf(direction);
        return clamped;
      });
      setSlideshow((active) => (clamped >= pages.length - 1 ? false : active));
    },
    [doc.readingExperience, pages.length, reduced]
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      if (!doublePage) {
        turnTo(index + direction, direction > 0 ? "forward" : "back");
        return;
      }
      const spreads = buildSpreads(pages);
      const current = spreads.findIndex((spread) => spread.pages.some((page) => page.id === pages[index]?.id));
      const target = spreads[current + direction];
      const first = target?.pages[0];
      if (!first) return;
      const nextIndex = pages.findIndex((page) => page.id === first.id);
      turnTo(nextIndex, direction > 0 ? "forward" : "back");
    },
    [doublePage, index, pages, turnTo]
  );

  useEffect(() => {
    if (reduced) setSlideshow(false);
  }, [reduced]);

  useEffect(() => {
    if (!slideshow || reduced) return;
    const timer = window.setTimeout(() => step(1), 7000);
    return () => window.clearTimeout(timer);
  }, [slideshow, reduced, index, step]);

  useEffect(() => {
    if (!leaf) return;
    const timer = window.setTimeout(() => setLeaf(null), 460);
    return () => window.clearTimeout(timer);
  }, [leaf]);

  useEffect(() => {
    const onFull = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onFull);
    return () => document.removeEventListener("fullscreenchange", onFull);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest("input, textarea, select, video, audio, summary")) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        turnTo(0, "back");
      } else if (event.key === "End") {
        event.preventDefault();
        turnTo(pages.length - 1, "forward");
      } else if (event.key === "+" || event.key === "=") {
        setZoom((value) => Math.min(2.4, Math.round((value + 0.25) * 100) / 100));
      } else if (event.key === "-" || event.key === "_") {
        setZoom((value) => Math.max(1, Math.round((value - 0.25) * 100) / 100));
      } else if (event.key === "f" || event.key === "F") {
        void toggleFullscreen();
      } else if (event.key === "Escape") {
        setThumbs(false);
        setChaptersOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const shareHref = shareLink(publicId);
  const visible = visiblePages(pages, index, doublePage);
  const active = pages[index];
  const announcement = active
    ? copy("reader.pageAnnouncement", {
        label: numbers[active.id] ? copy("reader.pageLabel", { n: numbers[active.id] ?? "", total: pages.length }) : copy(`page.${active.pageType}`),
        type: copy(`page.${active.pageType}`),
      })
    : "";
  const indicator =
    visible.length === 2
      ? copy("reader.spreadLabel", {
          from: pageLabel(visible[0], numbers, index + 1),
          to: pageLabel(visible[1], numbers, index + 2),
          total: pages.length,
        })
      : copy("reader.pageLabel", { n: pageLabel(active, numbers, index + 1), total: pages.length });

  const chapterNarration = audio && active?.chapterId
    ? doc.media.find((media) =>
        doc.designTokensJson.audioAssignments.some(
          (item) => item.scope === "chapter" && item.targetId === active.chapterId && item.mediaId === media.id && item.role === "narration"
        )
      )
    : undefined;

  function toggleFullscreen() {
    const node = rootRef.current;
    if (!node) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void node.requestFullscreen().catch(() => undefined);
  }

  function imageLoadingFor(pageId: string): ImageLoading {
    const position = pages.findIndex((page) => page.id === pageId);
    const near = Math.abs(position - index) <= (doublePage ? 2 : 1);
    if (!near) return "off";
    if (zoom >= 1.75 && pageId === active?.id) return "full";
    return "display";
  }

  return (
    <div ref={rootRef} className="flex h-full min-h-0 flex-col bg-[#1c1916] text-[#f4efe6]">
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0 max-w-[46%]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E8C27A]/80">Celeventic</p>
          <p className="truncate text-sm" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>
            {doc.title}
          </p>
        </div>
        <p className="text-xs tracking-[0.14em] uppercase" aria-hidden>
          {indicator}
        </p>
        <div className="flex flex-wrap items-center gap-1">
          <ChromeButton label={copy("reader.zoomOut")} onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>
            −
          </ChromeButton>
          <ChromeButton label={copy("reader.zoomIn")} onClick={() => setZoom((value) => Math.min(2.4, value + 0.25))}>
            +
          </ChromeButton>
          <ChromeButton label={fullscreen ? copy("reader.exitFullscreen") : copy("reader.fullscreen")} onClick={toggleFullscreen}>
            {fullscreen ? "▫" : "□"}
          </ChromeButton>
          <ChromeButton label={copy("reader.chapters")} pressed={chaptersOpen} onClick={() => setChaptersOpen((open) => !open)}>
            {copy("reader.chapters")}
          </ChromeButton>
          {shareHref ? (
            <ChromeButton
              label={copy("reader.share")}
              onClick={() => {
                const done = () => setShareNote(copy("reader.shareCopied"));
                if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(shareHref).then(done).catch(done);
                else done();
              }}
            >
              {shareNote || copy("reader.share")}
            </ChromeButton>
          ) : null}
          {playback ? (
            <ChromeButton
              label={pdfBusy ? copy("reader.downloadingPdf") : copy("reader.downloadPdf")}
              disabled={pdfBusy}
              onClick={() => {
                if (pdfBusy) return;
                setPdfBusy(true);
                setPdfNote("");
                void downloadMemoryBookPdf({
                  publicId,
                  profile: "DIGITAL",
                  access: accessPassword?.trim() ? { password: accessPassword.trim() } : undefined,
                }).then((result) => {
                  setPdfBusy(false);
                  if (!result.ok) {
                    setPdfNote(result.message || copy("reader.downloadPdfError"));
                    return;
                  }
                  saveBlobAsFile(result.blob, result.filename);
                  setPdfNote("");
                });
              }}
            >
              {pdfBusy ? copy("reader.downloadingPdf") : copy("reader.downloadPdf")}
            </ChromeButton>
          ) : null}
          {pdfNote ? (
            <p role="status" className="basis-full text-xs text-[#E8C27A]">
              {pdfNote}
            </p>
          ) : null}
          <ChromeButton label={thumbs ? copy("reader.hideThumbnails") : copy("reader.thumbnails")} pressed={thumbs} onClick={() => setThumbs((open) => !open)}>
            {copy("reader.thumbnails")}
          </ChromeButton>
          {doc.accessPolicyJson.slideshow ? (
            <ChromeButton
              label={slideshow ? copy("reader.slideshowStop") : copy("reader.slideshow")}
              pressed={slideshow}
              onClick={() => setSlideshow((activeSlide) => !activeSlide)}
            >
              {slideshow ? copy("reader.slideshowStop") : copy("reader.slideshow")}
            </ChromeButton>
          ) : null}
        </div>
      </header>
      {chaptersOpen ? (
        <nav aria-label={copy("reader.chapters")} className="flex gap-2 overflow-auto px-3 pb-2">
          {toc.map((entry) => (
            <button
              key={entry.chapterId}
              type="button"
              className="shrink-0 border border-white/20 px-3 py-1 text-left text-sm"
              onClick={() => {
                if (!entry.pageId) return;
                const next = pages.findIndex((page) => page.id === entry.pageId);
                if (next >= 0) turnTo(next, next > index ? "forward" : "back");
                setChaptersOpen(false);
              }}
            >
              {entry.title}
            </button>
          ))}
          {pages.map((page, pageIndex) => (
            <button
              key={page.id}
              type="button"
              className="shrink-0 border border-white/20 px-3 py-1 text-left text-sm"
              onClick={() => {
                turnTo(pageIndex, pageIndex > index ? "forward" : "back");
                setChaptersOpen(false);
              }}
            >
              {copy("reader.pageLabel", { n: pageLabel(page, numbers, pageIndex + 1), total: pages.length })}
              {" · "}
              {copy(`page.${page.pageType}`)}
            </button>
          ))}
        </nav>
      ) : null}
      <div
        className="relative min-h-0 flex-1"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button, a, input, textarea, video, audio, select")) return;
          pointer.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          const start = pointer.current;
          pointer.current = null;
          if (!start || zoom > 1) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          step(dx < 0 ? 1 : -1);
        }}
      >
        <div role="region" aria-label={copy("reader.book")} className="h-full">
          <FittedBook
            doc={doc}
            pages={visible}
            zoom={zoom}
            pageNumbers={numbers}
            toc={toc}
            imageLoadingFor={imageLoadingFor}
            mountVideoPageId={playback ? (active?.id ?? null) : null}
            previewUrls={previewUrls}
            onJump={(pageId) => {
              const next = pages.findIndex((page) => page.id === pageId);
              if (next >= 0) turnTo(next, next > index ? "forward" : "back");
            }}
          />
        </div>
        {leaf && !reduced ? <div className={cn("mb-leaf", leaf === "forward" ? "mb-leaf-forward" : "mb-leaf-back")} aria-hidden /> : null}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <ChromeButton label={copy("reader.previous")} onClick={() => step(-1)} disabled={index <= 0}>
          {copy("reader.previous")}
        </ChromeButton>
        <div className="flex flex-wrap items-center gap-3">
          {playback && audio?.music ? (
            <>
              <ChromeButton label={audio.musicPlaying ? copy("reader.musicPause") : copy("reader.musicPlay")} onClick={audio.toggleMusic}>
                {audio.musicPlaying ? copy("reader.musicPause") : copy("reader.musicPlay")}
              </ChromeButton>
              <label className="flex items-center gap-2 text-xs">
                <span>{copy("reader.volume")}</span>
                <input
                  aria-label={copy("reader.volume")}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.volume}
                  onChange={(event) => audio.setVolume(Number(event.target.value))}
                />
              </label>
            </>
          ) : null}
          {playback && chapterNarration ? (
            <ChromeButton
              label={audio?.narrationId === chapterNarration.id ? copy("reader.narrationPause") : copy("reader.narrationPlay")}
              onClick={() => audio?.playNarration(chapterNarration)}
            >
              {copy("reader.narration")}
            </ChromeButton>
          ) : null}
        </div>
        <ChromeButton label={copy("reader.next")} onClick={() => step(1)} disabled={index >= pages.length - 1}>
          {copy("reader.next")}
        </ChromeButton>
      </footer>
      {thumbs ? (
        <div className="flex gap-2 overflow-auto border-t border-white/10 px-3 py-2" aria-label={copy("reader.thumbnails")}>
          {pages.map((page, pageIndex) => (
            <button
              key={page.id}
              type="button"
              aria-current={page.id === active?.id}
              aria-label={copy("reader.pageLabel", { n: pageLabel(page, numbers, pageIndex + 1), total: pages.length })}
              className={cn("shrink-0 border", page.id === active?.id ? "border-[#f4efe6]" : "border-transparent")}
              onClick={() => turnTo(pageIndex, pageIndex > index ? "forward" : "back")}
            >
              <PageThumb doc={doc} page={page} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function shareLink(publicId: string): string {
  try {
    const origin = typeof window === "undefined" ? "https://www.celeventic.com" : customerShareOrigin(window.location.origin);
    return memoryBookPublicUrl(origin, publicId);
  } catch {
    return "";
  }
}

function pageLabel(page: MemoryPage | undefined, numbers: Record<string, string | null>, fallback: number): string {
  if (!page) return String(fallback);
  return numbers[page.id] ?? String(fallback);
}

function ChromeButton({
  label,
  children,
  pressed,
  disabled,
  onClick,
}: {
  label: string;
  children: ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 border border-white/20 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C27A]/50 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
