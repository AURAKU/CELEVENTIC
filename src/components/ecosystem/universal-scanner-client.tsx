"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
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
    Promise.resolve().then(() => setCameraOn(true));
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
    <main className="relative isolate min-h-[calc(100dvh-4.5rem)] overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_-10%,#1a6f6a_0%,#0b1f2a_42%,#071018_100%)]"
      />
      <div
        aria-hidden="true"
        className="scan-glow pointer-events-none absolute -left-24 top-24 -z-10 h-64 w-64 rounded-full bg-[#0B8A83]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="scan-glow-slow pointer-events-none absolute -right-16 bottom-32 -z-10 h-72 w-72 rounded-full bg-[#E8C27A]/12 blur-3xl"
      />

      <div className="mx-auto flex max-w-lg flex-col gap-6 px-4 pb-28 pt-6 sm:px-6 sm:pt-8">
        <header className="scan-rise space-y-2 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E8C27A]/90">
            Celeventic
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">Scan</h1>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-white/70">
            Point the camera at a Celeventic code, or paste the link. Opens only what this account may open.
          </p>
        </header>

        <section
          aria-label="Camera viewfinder"
          className="scan-rise-delay overflow-hidden rounded-[1.5rem] border border-white/15 bg-black/35 shadow-[0_28px_60px_rgba(0,0,0,0.35)] backdrop-blur-sm"
        >
          {cameraOn ? (
            <QrCameraScanner
              key={scannerKey}
              active
              showScreenScanToggle={false}
              viewfinderId="dashboard-scan-viewfinder"
              onScan={(text) => void resolve(text)}
              onError={(message) => setCameraNote(message)}
            />
          ) : (
            <div className="flex min-h-[220px] items-center justify-center px-6 py-16 text-center">
              <p className="max-w-xs text-sm text-white/65">
                Camera is off. Use Retry when ready, or paste a Celeventic link below.
              </p>
            </div>
          )}
        </section>

        {cameraNote ? (
          <div
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3"
            role="status"
          >
            <p className="min-w-0 flex-1 text-sm text-white/75">{cameraNote}</p>
            <button
              type="button"
              data-scan-camera-retry
              onClick={retryCamera}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C27A]/50"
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
          className="scan-rise-late space-y-3"
        >
          <label htmlFor="scan-payload" className="block text-sm font-medium text-white/80">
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
            className="min-h-[48px] w-full rounded-xl border border-white/15 bg-white/10 px-4 text-sm text-white placeholder:text-white/40 focus:border-[#0B8A83] focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-[#0B8A83]/35"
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
            className="space-y-3 border-t border-white/15 pt-5"
          >
            <div className="flex items-center gap-2">
              {opened ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-rose-300" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold text-white">{result.label || "Scan"}</span>
            </div>
            <p className="text-sm text-white/75">{result.message}</p>
            {opened ? (
              <Link
                href={result.href!}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-white px-4 text-sm font-semibold text-[#0f172a] hover:bg-[#f6efe2]"
              >
                Open {result.label}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

    </main>
  );
}
