"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink, Lock, QrCode, ShieldAlert } from "lucide-react";
import {
  resolveSafeQrNavigationTarget,
  type SafeQrResolution,
} from "@/lib/ecosystem/universal-search";
import {
  EcosystemStatusBadge,
  EcosystemTouchButton,
} from "@/components/ecosystem/ecosystem-primitives";
import { useLocale } from "@/components/i18n/locale-provider";

const SAMPLE_PAYLOADS = [
  { labelKey: "ecosystem.scan_sample_profile", value: "cele://v1/profile/demo-card" },
  { labelKey: "ecosystem.scan_sample_ticket", value: "cele://v1/ticket/pass-demo-2026" },
  { labelKey: "ecosystem.scan_sample_pay", value: "cele://v1/pay-receive/demo-user" },
  { labelKey: "ecosystem.scan_sample_external", value: "https://untrusted.example/phish" },
] as const;

export function UniversalScannerClient() {
  const { t } = useLocale();
  const [rawInput, setRawInput] = useState("");
  const [resolution, setResolution] = useState<SafeQrResolution | null>(null);

  function handleInspect(e: React.FormEvent) {
    e.preventDefault();
    setResolution(resolveSafeQrNavigationTarget(rawInput));
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 pb-28 pt-5 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/dashboard/ecosystem"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("ecosystem.scan_back")}
        </Link>
        <EcosystemStatusBadge tone="info">{t("ecosystem.scan_safe")}</EcosystemStatusBadge>
      </div>

      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-[#0B8A83] dark:bg-teal-950/60 dark:text-[#2DD4BF]">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {t("ecosystem.scan_title")}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t("ecosystem.scan_inspect")} {t("ecosystem.scan_intro")}
            </p>
          </div>
        </div>

        <form onSubmit={handleInspect} className="space-y-3">
          <label
            htmlFor="universal-qr-payload"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
          >
            {t("ecosystem.scan_payload")}
          </label>
          <input
            id="universal-qr-payload"
            type="text"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={t("ecosystem.scan_placeholder")}
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-[#0B8A83] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B8A83]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="flex flex-wrap gap-2">
            <EcosystemTouchButton type="submit" fullWidth className="sm:w-auto">
              {t("ecosystem.scan_classify")}
            </EcosystemTouchButton>
            {SAMPLE_PAYLOADS.map((sample) => (
              <button
                key={sample.labelKey}
                type="button"
                onClick={() => {
                  setRawInput(sample.value);
                  setResolution(resolveSafeQrNavigationTarget(sample.value));
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {t(sample.labelKey)}
              </button>
            ))}
          </div>
        </form>

        {resolution ? (
          <div
            role="status"
            aria-live="polite"
            className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {resolution.status === "SUPPORTED_ROUTE" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                ) : resolution.status === "GATED_FEATURE" ? (
                  <Lock className="h-5 w-5 text-amber-600" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {resolution.label}
                </span>
              </div>
              <EcosystemStatusBadge
                tone={
                  resolution.status === "SUPPORTED_ROUTE"
                    ? "success"
                    : resolution.status === "GATED_FEATURE"
                      ? "warning"
                      : "danger"
                }
              >
                {resolution.namespace}
              </EcosystemStatusBadge>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">{resolution.summary}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{resolution.safetyNote}</p>

            {resolution.status === "SUPPORTED_ROUTE" && resolution.destinationHref ? (
              <Link
                href={resolution.destinationHref}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0B8A83] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#097068] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2"
              >
                Open Verified Destination
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  );
}
