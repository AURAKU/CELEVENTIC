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
      <section className="border-b border-slate-200 bg-[#f7f4ef] px-3 py-2 text-xs text-slate-600" aria-label={copy("studio.export")}>
        {copy("studio.exportNeedsPublish")}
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
      <h2 className="text-xs uppercase tracking-[0.14em] text-slate-500">{copy("studio.export")}</h2>
      <button
        type="button"
        className="min-h-10 border border-slate-300 bg-white px-3 text-xs disabled:opacity-60"
        disabled={busy !== null}
        onClick={() => void run("DIGITAL")}
      >
        {busy === "DIGITAL" ? copy("studio.exporting") : copy("studio.exportDigital")}
      </button>
      <button
        type="button"
        className="min-h-10 border border-slate-300 bg-white px-3 text-xs disabled:opacity-60"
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
