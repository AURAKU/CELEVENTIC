"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import { CelePalmCameraPreview } from "@/components/celepalm/celepalm-camera-preview";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCopy } from "@/lib/celepalm/copy";

export function PalmRecognizeClient() {
  const { locale } = useLocale();
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [alts, setAlts] = useState<{ qrHint: string; nfcHint: string; profileHint: string } | null>(
    null
  );

  async function attempt() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v2/celepalm/recognize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ captureAttempted: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: {
          matched?: boolean;
          reason?: string;
          redirectUrl?: string | null;
          alternatives?: { qrHint: string; nfcHint: string; profileHint: string };
        };
        error?: string;
        code?: string;
      };
      if (res.status === 429 || json.code === "RATE_LIMITED") {
        setMessage(celepalmCopy("rateLimited", locale));
        return;
      }
      if (!res.ok) {
        setMessage(json.error || celepalmCopy("scanFailed", locale));
        return;
      }
      if (json.data?.matched && json.data.redirectUrl) {
        window.location.assign(json.data.redirectUrl);
        return;
      }
      setAlts(json.data?.alternatives ?? null);
      setMessage(
        json.data?.reason === "MATCHER_NOT_CONFIGURED" ||
          json.data?.reason === "IDENTIFICATION_GATED" ||
          json.data?.reason === "CLIENT_MATCH_BOOLEAN_REJECTED"
          ? celepalmCopy("matcherOff", locale)
          : json.data?.reason || celepalmCopy("noMatch", locale)
      );
    } catch {
      setMessage(celepalmCopy("scanFailed", locale));
    } finally {
      setBusy(false);
    }
  }

  if (cameraOpen) {
    return (
      <CelePalmCameraPreview
        recognizePath="/api/v2/celepalm/discover"
        onCancel={() => setCameraOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-teal-50 text-[#0F766E] dark:bg-teal-950/50">
        <CeleventicIcon id="celepalm" size={40} title="CelePalm" motion />
      </div>
      <p className="text-center text-xs text-slate-500">{celepalmCopy("rgbNotVein", locale)}</p>
      <p className="text-center text-xs text-slate-500">{celepalmCopy("oneToNOff", locale)}</p>
      <Button
        type="button"
        className="min-h-12 w-full bg-[#0F766E] hover:bg-[#0d5f59]"
        onClick={() => setCameraOpen(true)}
      >
        {celepalmCopy("cameraEnable", locale)}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-12 w-full"
        disabled={busy}
        onClick={() => void attempt()}
      >
        {busy ? celepalmCopy("scanning", locale) : celepalmCopy("presentPalm", locale)}
      </Button>
      {message ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" role="status">
          {message}
        </p>
      ) : null}
      {alts ? (
        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <li>{alts.qrHint}</li>
          <li>{alts.nfcHint}</li>
          <li>{alts.profileHint}</li>
        </ul>
      ) : (
        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <li>{celepalmCopy("qrHint", locale)}</li>
          <li>{celepalmCopy("nfcHint", locale)}</li>
          <li>{celepalmCopy("profileHint", locale)}</li>
        </ul>
      )}
      <p className="text-center text-[11px] text-slate-500">
        {celepalmCopy("hostsManage", locale)}{" "}
        <Link href="/dashboard/celeid/celepalm" className="font-semibold text-[#0F766E]">
          {celepalmCopy("channelLink", locale)}
        </Link>
        .
      </p>
    </div>
  );
}
