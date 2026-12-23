"use client";

import type { TemplateBlock, TemplateCanvas as CanvasConfig, TemplateRenderContext } from "@/types/template-engine";
import { personalizeText } from "@/lib/template-variables";
import { QrBlock } from "./qr-block";

interface TemplateCanvasProps {
  canvas: CanvasConfig;
  blocks: TemplateBlock[];
  context?: TemplateRenderContext;
  scale?: number;
  interactive?: boolean;
  onSelectBlock?: (blockId: string) => void;
  selectedBlockId?: string;
  onDragBlock?: (blockId: string, x: number, y: number) => void;
  onResizeBlock?: (blockId: string, width: number, height: number) => void;
  /** Fires once when a drag or resize gesture ends, so callers can commit a single undo step. */
  onGestureEnd?: () => void;
  qrSrc?: string;
  emptyImageLabel?: string;
  emptyLogoLabel?: string;
}

export function TemplateCanvas({
  canvas,
  blocks,
  context = {},
  scale = 0.35,
  interactive,
  onSelectBlock,
  selectedBlockId,
  onDragBlock,
  onResizeBlock,
  onGestureEnd,
  qrSrc,
  emptyImageLabel = "IMAGE",
  emptyLogoLabel = "LOGO",
}: TemplateCanvasProps) {
  const sorted = [...blocks].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  function resolveText(block: TemplateBlock) {
    if (block.content) return personalizeText(block.content, context);
    if (block.variable) return personalizeText(block.variable, context);
    return "";
  }

  function handlePointerDown(e: React.PointerEvent, block: TemplateBlock) {
    if (!interactive || !onDragBlock) return;
    if ((e.target as HTMLElement).closest("[data-ticket-resize]")) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = block.x;
    const origY = block.y;

    function onMove(ev: PointerEvent) {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      onDragBlock?.(block.id, Math.round(origX + dx), Math.round(origY + dy));
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      onGestureEnd?.();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function beginResize(e: React.PointerEvent, block: TemplateBlock) {
    if (!interactive || !onResizeBlock) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = block.type === "qr" ? (block.size ?? 120) : (block.width ?? 120);
    const origH = block.type === "qr" ? (block.size ?? 120) : (block.height ?? 120);

    function onMove(ev: PointerEvent) {
      const width = origW + (ev.clientX - startX) / scale;
      const height = origH + (ev.clientY - startY) / scale;
      onResizeBlock?.(block.id, Math.round(width), Math.round(height));
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      onGestureEnd?.();
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function blockA11y(block: TemplateBlock, isSelected: boolean) {
    const label = block.type === "qr" ? "Protected preview QR" : `${block.key} block`;
    return {
      "data-ticket-block": block.id,
      "data-ticket-block-type": block.type,
      "data-ticket-block-key": block.key,
      "data-ticket-x": String(Math.round(block.x)),
      "data-ticket-y": String(Math.round(block.y)),
      "data-ticket-size": block.type === "qr" ? String(block.size ?? "") : undefined,
      "data-ticket-z": String(block.zIndex ?? 0),
      ...(interactive
        ? {
            role: "button" as const,
            tabIndex: 0,
            "aria-pressed": isSelected,
            "aria-label": label,
          }
        : {}),
    };
  }

  function resizeHandle(block: TemplateBlock) {
    if (!interactive || !onResizeBlock || selectedBlockId !== block.id) return null;
    if (!["qr", "image", "logo", "frame", "text", "divider", "pattern_overlay"].includes(block.type)) return null;
    return (
      <button
        type="button"
        data-ticket-resize="se"
        aria-label="Resize block"
        onPointerDown={(e) => beginResize(e, block)}
        style={{ position: "absolute", right: -6, bottom: -6, width: 14, height: 14, borderRadius: 99, background: "#f5c16c", border: "2px solid #0b1220" }}
      />
    );
  }

  return (
    <div
      data-ticket-canvas=""
      data-ticket-canvas-width={canvas.width}
      data-ticket-canvas-height={canvas.height}
      className="relative mx-auto shadow-2xl overflow-hidden rounded-lg"
      style={{
        width: canvas.width * scale,
        height: canvas.height * scale,
        background: canvas.background,
        backgroundImage: canvas.backgroundImage ? `url(${canvas.backgroundImage})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        touchAction: interactive ? "none" : undefined,
      }}
    >
      {sorted.filter((b) => b.visible !== false).map((block) => {
        const text = resolveText(block);
        const isSelected = selectedBlockId === block.id;
        const baseStyle: React.CSSProperties = {
          position: "absolute",
          left: block.x * scale,
          top: block.y * scale,
          zIndex: block.zIndex ?? 1,
          outline: isSelected ? "2px solid #6366F1" : undefined,
          cursor: interactive ? (onDragBlock ? "grab" : "pointer") : undefined, touchAction: interactive ? "none" : undefined,
        };

        if (block.type === "text") {
          const align = block.align ?? "left";
          const rotate = block.rotate ? `rotate(${block.rotate}deg)` : "";
          const translate =
            align === "right" ? "translateX(-100%)" : align === "center" ? "translateX(-50%)" : "";
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              onClick={() => interactive && onSelectBlock?.(block.id)}
              style={{
                ...baseStyle,
                transform: [translate, rotate].filter(Boolean).join(" ") || undefined,
                transformOrigin: align === "center" ? "center top" : align === "right" ? "right top" : "left top",
                fontFamily: block.font,
                fontSize: (block.fontSize ?? 24) * scale,
                fontWeight: block.fontWeight ?? (block.key === "title" || block.key === "display" || block.key === "display2" ? 700 : 500),
                letterSpacing: block.letterSpacing,
                color: block.color ?? "#fff",
                textAlign: align,
                whiteSpace: block.width ? "normal" : "nowrap",
                width: block.width ? block.width * scale : undefined,
                maxWidth: block.width ? block.width * scale : canvas.width * scale * 0.9,
                lineHeight: block.lineHeight ?? 1.12,
                textShadow: block.key === "title" || block.key === "display" || block.key === "display2"
                  ? "0 1px 0 rgba(0,0,0,0.18)"
                  : undefined,
              }}
            >
              {text}
            </div>
          );
        }

        if (block.type === "qr") {
          const size = (block.size ?? 120) * scale;
          const protectedTicketQr = block.variable === "{{qr_credential}}";
          const qrValue = context.qr_code || context.rsvp_link || "https://www.celeventic.com";
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              style={{ ...baseStyle, width: size, height: size }}
            >
              {protectedTicketQr ? (
                <img
                  src="/api/ticketing/studio/qr"
                  alt="Protected ticket design preview QR. This code cannot admit anyone."
                  data-ticket-qr="preview"
                  draggable={false}
                  decoding="async"
                  style={{ width: size, height: size, display: "block", background: "#ffffff", objectFit: "contain" }}
                />
              ) : (
                <QrBlock value={qrValue} size={size} src={qrSrc} />
              )}
              {resizeHandle(block)}
            </div>
          );
        }

        if (block.type === "rsvp_button") {
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              style={{
                ...baseStyle,
                transform: "translateX(-50%)",
                width: (block.width ?? 200) * scale,
                height: (block.height ?? 48) * scale,
                background: "linear-gradient(135deg, #6366F1, #4F46E5)",
                color: "#fff",
                borderRadius: 8,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12 * scale,
                fontWeight: 600,
                boxShadow: "0 4px 14px rgba(11,138,131,0.35)",
              }}
            >
              RSVP
            </div>
          );
        }

        if (block.type === "divider") {
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              style={{ ...baseStyle, width: (block.width ?? 200) * scale, height: (block.height ?? 2) * scale, background: block.color ?? "#FBBF24" }}
            />
          );
        }

        if (block.type === "pattern_overlay") {
          const shaped = block.variant === "circle" || block.variant === "pill";
          const diagonal = block.variant === "diagonal";
          const layers: string[] = [];
          if (block.background) layers.push(block.background);
          else if (block.variant === "gradient" && block.color) {
            layers.push(`linear-gradient(145deg, ${block.color}, transparent)`);
          }
          if (block.texture) layers.push(`url(${block.texture})`);
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              data-ticket-motion={block.motion}
              style={{
                ...baseStyle,
                width: (block.width ?? 100) * scale,
                height: (block.height ?? 100) * scale,
                backgroundColor: layers.length ? undefined : (block.color ?? "#FBBF24"),
                backgroundImage: layers.length ? layers.join(",") : undefined,
                backgroundSize: block.texture ? "auto, cover" : undefined,
                borderRadius: shaped ? 9999 : (block.radius ?? 0) * scale,
                opacity: block.opacity ?? 0.95,
                transform: [
                  block.rotate ? `rotate(${block.rotate}deg)` : "",
                  diagonal ? "skewY(-8deg)" : "",
                ]
                  .filter(Boolean)
                  .join(" ") || undefined,
                transformOrigin: "center center",
                pointerEvents: interactive ? "auto" : "none",
                boxShadow: block.key === "plate" ? "0 2px 8px rgba(0,0,0,0.18)" : undefined,
              }}
            >
              {resizeHandle(block)}
            </div>
          );
        }

        if (block.type === "frame") {
          const color = block.color ?? "#FBBF24";
          const borderWidth = (block.borderWidth ?? 2) * scale;
          const radius = block.variant === "circle" ? 9999 : block.radius != null ? block.radius * scale : 8;
          let frameStyle: React.CSSProperties = {
            border: `2px solid ${color}`,
            borderRadius: 8,
          };
          if (block.variant === "double") {
            frameStyle = {
              border: `${Math.max(1, borderWidth)}px solid ${color}`,
              outline: `${Math.max(1, borderWidth)}px solid ${color}`,
              outlineOffset: -Math.max(4, borderWidth * 3),
              borderRadius: radius,
            };
          } else if (block.variant === "corners") {
            const arm = Math.max(8, 18 * scale);
            const thick = Math.max(1, borderWidth);
            const edge = `${thick}px`;
            const span = `${arm}px`;
            frameStyle = {
              border: "none",
              background: [
                `linear-gradient(${color}, ${color}) left top / ${span} ${edge} no-repeat`,
                `linear-gradient(${color}, ${color}) left top / ${edge} ${span} no-repeat`,
                `linear-gradient(${color}, ${color}) right top / ${span} ${edge} no-repeat`,
                `linear-gradient(${color}, ${color}) right top / ${edge} ${span} no-repeat`,
                `linear-gradient(${color}, ${color}) left bottom / ${span} ${edge} no-repeat`,
                `linear-gradient(${color}, ${color}) left bottom / ${edge} ${span} no-repeat`,
                `linear-gradient(${color}, ${color}) right bottom / ${span} ${edge} no-repeat`,
                `linear-gradient(${color}, ${color}) right bottom / ${edge} ${span} no-repeat`,
              ].join(","),
            };
          } else if (block.variant || block.radius != null || block.borderWidth != null) {
            frameStyle = {
              border: `${Math.max(1, borderWidth)}px solid ${color}`,
              borderRadius: radius,
            };
          }
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              style={{
                ...baseStyle,
                width: (block.width ?? 100) * scale,
                height: (block.height ?? 100) * scale,
                boxSizing: "border-box",
                pointerEvents: interactive ? "auto" : "none",
                ...frameStyle,
              }}
            >
              {resizeHandle(block)}
            </div>
          );
        }

        if (block.type === "image" || block.type === "logo") {
          const w = (block.width ?? 120) * scale;
          const h = (block.height ?? 120) * scale;
          const src = block.content;
          const circular = block.variant === "circle";
          const radius = circular ? 9999 : block.radius != null ? block.radius * scale : block.type === "logo" ? 4 : 2;
          return (
            <div
              key={block.id}
              {...blockA11y(block, isSelected)}
              onPointerDown={(e) => { onSelectBlock?.(block.id); handlePointerDown(e, block); }}
              style={{
                ...baseStyle,
                width: w,
                height: h,
                borderRadius: radius,
                overflow: "hidden",
                transform: block.rotate ? `rotate(${block.rotate}deg)` : undefined,
                boxShadow: circular ? "0 8px 24px rgba(0,0,0,0.28)" : undefined,
              }}
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={block.key}
                  referrerPolicy="no-referrer"
                  crossOrigin="anonymous"
                  decoding="async"
                  loading="eager"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: block.type === "logo" ? "contain" : "cover",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center border border-dashed border-white/25 bg-white/5 text-white/45"
                  style={{ fontSize: Math.max(9, 11 * scale), letterSpacing: "0.08em", textTransform: "uppercase" }}
                >
                  {block.type === "logo" ? emptyLogoLabel : emptyImageLabel}
                </div>
              )}
              {resizeHandle(block)}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
