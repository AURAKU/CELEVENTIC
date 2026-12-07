"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const POLICY_VERSION = "celepalm-consent-2026-12-07-draft";

/**
 * PALM-2: consent + enrollment controls UI.
 * Intentionally refuses to persist biometric material.
 */
export function CelePalmEnrollmentClient() {
  const [consent, setConsent] = useState(false);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  function attemptEnroll(side: "LEFT" | "RIGHT") {
    if (!consent) {
      setStatus("Accept the biometric consent notice first.");
      return;
    }
    // Hard gate — no template write path in this foundation
    setStatus(
      `${side} enrollment refused: biometric template persistence is gated until privacy/security acceptance (PALM-4).`
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-950">
        <h2 className="font-semibold">Biometric consent (draft)</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
          <li>What: palm images for optional identity sharing research.</li>
          <li>Why: authorize revealing your existing CeleYou public profile.</li>
          <li>Retention: raw images not stored by default; templates TBD under KMS isolation.</li>
          <li>Access: restricted services only — never public APIs or logs.</li>
          <li>Withdraw: disable palm sharing or delete enrollments anytime.</li>
          <li>Alternatives: NFC, QR, public URL, CeleID search.</li>
          <li>Policy version: {POLICY_VERSION}</li>
        </ul>
        <label className="mt-3 flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="h-5 w-5"
          />
          I understand this is a research UI and does not enroll real biometrics yet.
        </label>
      </section>

      <section className="space-y-2 rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold">Palms</h2>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="min-h-[44px]"
            variant={left ? "default" : "outline"}
            onClick={() => {
              attemptEnroll("LEFT");
              setLeft(false);
            }}
          >
            Enroll left
          </Button>
          <Button
            className="min-h-[44px]"
            variant={right ? "default" : "outline"}
            onClick={() => {
              attemptEnroll("RIGHT");
              setRight(false);
            }}
          >
            Enroll right
          </Button>
        </div>
        <Button
          className="min-h-[44px] w-full"
          variant="outline"
          onClick={() => {
            setLeft(false);
            setRight(false);
            setStatus("Palm sharing disabled locally in UI state only — no server biometric rows.");
          }}
        >
          Disable palm sharing
        </Button>
        <Button
          className="min-h-[44px] w-full"
          variant="destructive"
          onClick={() => {
            setLeft(false);
            setRight(false);
            setStatus("Delete-all requested: no biometric rows exist to delete in this phase.");
          }}
        >
          Delete all biometric enrollment
        </Button>
      </section>

      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </div>
  );
}
