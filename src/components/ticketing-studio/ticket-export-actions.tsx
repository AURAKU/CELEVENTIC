"use client";

import { useState } from "react";
import { toPng } from "html-to-image";
import { useLocale } from "@/components/i18n/locale-provider";
import type { TicketFormat } from "@/lib/ticketing-studio/model";

type Props = {
  targetId: string;
  templateId: string;
  title: string;
  format: TicketFormat;
  serial?: string;
  demo?: boolean;
};

async function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Capture the designed ticket face DOM and download PNG / designed PDF. */
export function TicketExportActions({
  targetId,
  templateId,
  title,
  format,
  serial,
  demo = true,
}: Props) {
  const { t, locale } = useLocale();
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function capturePng(): Promise<string> {
    const root = document.getElementById(targetId);
    if (!root) throw new Error("Ticket artwork not found");
    // Prefer the actual TemplateCanvas face over padded chrome around it.
    const node =
      (root.querySelector("[data-ticket-canvas]") as HTMLElement | null) ?? root;
    node.scrollIntoView({ block: "center", inline: "nearest" });
    const images = Array.from(node.querySelectorAll("img"));
    await Promise.all(
      images.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.addEventListener("load", () => resolve(), { once: true });
                img.addEventListener("error", () => resolve(), { once: true });
              })
      )
    );
    // Let reveal / layout settle without relying on opacity-0 capture.
    await new Promise((r) => window.setTimeout(r, 120));
    const bg =
      getComputedStyle(node).backgroundColor ||
      getComputedStyle(root).backgroundColor ||
      "#0f172a";
    return toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: bg === "rgba(0, 0, 0, 0)" || bg === "transparent" ? "#0f172a" : bg,
      style: {
        transform: "none",
        opacity: "1",
      },
    });
  }

  async function onPng() {
    setBusy("png");
    setError(null);
    try {
      const dataUrl = await capturePng();
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await downloadBlob(
        blob,
        `celeventic-${demo ? "demo" : "ticket"}-${templateId}-${format}.png`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed");
    } finally {
      setBusy(null);
    }
  }

  async function onPdf() {
    setBusy("pdf");
    setError(null);
    try {
      const dataUrl = await capturePng();
      const response = await fetch("/api/ticketing/export/designed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pngBase64: dataUrl,
          meta: {
            templateId,
            title,
            format,
            serial,
            demo,
            locale,
          },
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "PDF export failed");
      }
      const blob = await response.blob();
      const filename =
        response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ||
        `celeventic-${demo ? "demo" : "ticket"}-${templateId}-${format}.pdf`;
      await downloadBlob(blob, filename);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Export failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold disabled:opacity-50 dark:border-slate-700"
        disabled={busy !== null}
        onClick={() => void onPng()}
        data-ticket-export="png"
      >
        {busy === "png"
          ? t("ticketing.export_working") || "Exporting…"
          : t("ticketing.export_png") || "Download image"}
      </button>
      <button
        type="button"
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold disabled:opacity-50 dark:border-slate-700"
        disabled={busy !== null}
        onClick={() => void onPdf()}
        data-ticket-export="pdf"
      >
        {busy === "pdf"
          ? t("ticketing.export_working") || "Exporting…"
          : t("ticketing.export_pdf") || "Download designed PDF"}
      </button>
      {error ? <p className="w-full text-xs text-rose-600">{error}</p> : null}
    </div>
  );
}
