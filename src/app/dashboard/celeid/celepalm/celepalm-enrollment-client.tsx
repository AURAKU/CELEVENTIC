"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CELEPALM_CONSENT_POLICY_VERSION } from "@/lib/celepalm/consent-policy";
import { honestEnrollmentStatus } from "@/lib/celepalm/synthetic-capture";

async function postJson(
  url: string,
  body: unknown
): Promise<{ ok: boolean; data: Record<string, unknown> | null }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: res.ok, data };
}

/**
 * PALM-2: consent + enrollment controls UI.
 * Consent may be recorded. Real biometric enrollment is refused.
 */
export function CelePalmEnrollmentClient() {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function syncConsent(next: boolean): Promise<boolean> {
    setBusy(true);
    try {
      const url = next
        ? "/api/v2/celepalm/consent/accept"
        : "/api/v2/celepalm/consent/withdraw";
      const result = await postJson(url, { policyVersion: CELEPALM_CONSENT_POLICY_VERSION });
      if (!result.ok || !result.data) {
        setConsent(false);
        setStatus(
          typeof result.data?.error === "string"
            ? result.data.error
            : "Consent was not saved. No palm was stored."
        );
        return false;
      }
      setConsent(result.data.active === true);
      setStatus(
        result.data.active === true
          ? "Consent recorded for this policy. No palm image, template, embedding, or camera frame was stored."
          : "Palm sharing disabled. Active consent was cleared. No biometric rows were stored."
      );
      return true;
    } catch {
      setConsent(false);
      setStatus("Consent was not saved. No palm was stored.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function attemptEnroll(side: "LEFT" | "RIGHT") {
    if (!consent) {
      setStatus("Accept the biometric consent notice first.");
      return;
    }
    setBusy(true);
    try {
      const result = await postJson("/api/v2/celepalm/capture", { side });
      const reason =
        typeof result.data?.reason === "string"
          ? result.data.reason
          : "Biometric matching is gated.";
      setStatus(honestEnrollmentStatus(side, reason));
    } catch {
      setStatus(honestEnrollmentStatus(side, "Biometric matching is gated."));
    } finally {
      setBusy(false);
    }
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
          <li>Policy version: {CELEPALM_CONSENT_POLICY_VERSION}</li>
        </ul>
        <label className="mt-3 flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(e) => {
              void syncConsent(e.target.checked);
            }}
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
            variant="outline"
            disabled={busy}
            onClick={() => {
              void attemptEnroll("LEFT");
            }}
          >
            Enroll left
          </Button>
          <Button
            className="min-h-[44px]"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void attemptEnroll("RIGHT");
            }}
          >
            Enroll right
          </Button>
        </div>
        <Button
          className="min-h-[44px] w-full"
          variant="outline"
          disabled={busy}
          onClick={() => {
            void syncConsent(false);
          }}
        >
          Disable palm sharing
        </Button>
        <Button
          className="min-h-[44px] w-full"
          variant="destructive"
          disabled={busy}
          onClick={() => {
            void (async () => {
              const cleared = await syncConsent(false);
              if (!cleared) return;
              setStatus(
                "Delete-all requested: no biometric rows exist to delete in this phase. Active consent was cleared."
              );
            })();
          }}
        >
          Delete all biometric enrollment
        </Button>
      </section>

      {status ? <p className="text-sm text-slate-600 dark:text-slate-300">{status}</p> : null}
    </div>
  );
}
