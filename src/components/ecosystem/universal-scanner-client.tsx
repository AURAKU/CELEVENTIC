"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, QrCode, RotateCcw, ShieldAlert } from "lucide-react";
import { QrCameraScanner } from "@/components/qr/qr-camera-scanner";
import { canUseCamera } from "@/lib/qr/device-utils";
import {
  parseScanResolveResponse,
  type ScanClientResult,
} from "@/lib/scan/parse-scan-resolve-response";

const CAMERA_SECURE_NOTE =
  "The camera needs a secure connection. Paste a Celeventic link below.";

export function UniversalScannerClient() {
  const router = useRouter();
  const [payload, setPayload] = useState("");
  const [result, setResult] = useState<ScanClientResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const [scannerKey, setScannerKey] = useState(0);
  const lastOpened = useRef<string | null>(null);

  useEffect(() => {
    if (canUseCamera()) setCameraOn(true);
    else setCameraNote(CAMERA_SECURE_NOTE);
  }, []);

  function retryCamera() {
    setCameraNote(null);
    if (!canUseCamera()) {
      setCameraOn(false);
      setCameraNote(CAMERA_SECURE_NOTE);
      return;
    }
    // Remount the scanner so startCamera re-runs without a full page reload.
    setCameraOn(false);
    setScannerKey((key) => key + 1);
    queuePromise.resolve().then(() => setCameraOn(true));
  }

  async function resolve(raw: string) {
    const value = raw.trim();
    if (!value || busy) return;
    setBusy(true);
    setPayload(value);
    try {
      const response = await fetch("/api/scan/resolve", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: value }),
      });
      const next = parseScanResolveResponse(await response.json());
      setResult(next);
      if (next.outcome === "open" && next.href && lastOpened.current !== next.href) {
        lastOpened.current = next.href;
        router.push(next.href);
      }
    } catch {
      setResult({
        outcome: "refused",
        label: "Unknown code",
        message: "This code could not be checked. Nothing was opened.",
        href: null,
      });
    } finally {
      setBusy(false);
    }
  }

  const opened = result?.outcome === "open" && result.href;

  return (
    <main className="mx-auto max-w-lg space-y-5 px-4 pb-28 pt-5 sm:px-6">
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-[#0B8A83] dark:bg-teal-950/60 dark:text-[#2DD4BF]">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Scan</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Point the camera at a Celeventic code, or paste the link. Scan opens only what this account is allowed to open.
            </p>
          </div>
        </div>

        {cameraOn ? (
          <QrCameraScanner
            key={scannerKey}
            active
            showScreenScanToggle={false}
            viewfinderId="dashboard-scan-viewfinder"
            onScan={(text) => void resolve(text)}
            onError={(message) => setCameraNote(message)}
          />
        ) : null}
        {cameraNote ? (
          <div className="flex flex-wrap items-center gap-3" role="status">
            <p className="min-w-0 flex-1 text-sm text-slate-600 dark:text-slate-300">{cameraNote}</p>
            <button
              type="button"
              data-scan-camera-retry
              onClick={retryCamera}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void resolve(payload);
          }}
          className="space-y-3"
        >
          <label htmlFor="scan-payload" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Celeventic link or code
          </label>
          <input
            id="scan-payload"
            name="payload"
            type="text"
            value={payload}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setPayload(event.target.value)}
            placeholder="Paste a Celeventic link or code"
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0B8A83] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A83]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={busy || !payload.trim()}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white hover:bg-[#097068] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {busy ? "Checking…" : "Resolve"}
          </button>
        </form>

        {result ? (
          <div
            role="status"
            aria-live="polite"
            data-scan-outcome={result.outcome}
            data-scan-kind={result.kind ?? ""}
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="flex items-center gap-2">
              {opened ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {result.label || "Scan"}
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">{result.message}</p>
            {opened ? (
              <Link
                href={result.href!}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white hover:bg-[#097068]"
              >
                Open {result.label}
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
