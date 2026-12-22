"use client";

import { useState } from "react";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import {
  downloadMemoryBookPdf,
  saveBlobAsFile,
  type MemoryBookExportProfile,
} from "@/lib/memorybook-export-client";

/**
 * Organizer PDF controls for MemoryBook Studio.
 * Reuses /api/funeral-memorybook-export; does not invent a second export path.
 */
export function StudioExportBar({
  publicId,
  draft,
  password,
}: {
  publicId: string;
  draft: boolean;
  password?: string;
}) {
  const copy = useMemorybookCopy();
  const [busy, setBusy] = useState<MemoryBookExportProfile | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (draft || !publicId || publicId.startsWith("draft-")) {
    return (
      <section
        className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 bg-[#f7f4ef] px-3 py-2"
        aria-label={copy("studio.export")}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">Celeventic</p>
        <p className="text-xs text-slate-600">{copy("studio.exportNeedsPublish")}</p>
      </section>
    );
  }

  async function run(profile: MemoryBookExportProfile) {
    setBusy(profile);
    setError(null);
    setNote(null);
    const result = await downloadMemoryBookPdf({
      publicId,
      profile,
      access: password?.trim() ? { password: password.trim() } : undefined,
    });
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    saveBlobAsFile(result.blob, result.filename);
    setNote(copy("studio.exportReady", { profile: profile === "PRINT" ? copy("studio.exportPrint") : copy("studio.exportDigital") }));
  }

  return (
    <section className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2" aria-label={copy("studio.export")}>
      <h2 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">{copy("studio.export")}</h2>
      <button
        type="button"
        className="inline-flex min-h-11 items-center rounded-xl bg-[#0B8A83] px-3 text-xs font-semibold text-white hover:bg-[#097068] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/40 disabled:opacity-60"
        disabled={busy !== null}
        onClick={() => void run("DIGITAL")}
      >
        {busy === "DIGITAL" ? copy("studio.exporting") : copy("studio.exportDigital")}
      </button>
      <button
        type="button"
        className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-[#0B8A83]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/35 disabled:opacity-60"
        disabled={busy !== null}
        onClick={() => void run("PRINT")}
      >
        {busy === "PRINT" ? copy("studio.exporting") : copy("studio.exportPrint")}
      </button>
      <p className="text-xs text-slate-500">{copy("studio.exportHint")}</p>
      {note ? <p className="text-xs text-emerald-800">{note}</p> : null}
      {error ? (
        <p className="text-xs text-red-800" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
