"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

/**
 * Visible recovery for a guest whose introduction or opening did not finish.
 * The ceremony stays on screen. This control does not auto-skip it.
 * It sits above envelope, scratch, swipe and glass layers so a failed
 * gesture, a blocked video, or a covered hit target cannot trap the guest.
 */
export function OpeningContinue({
  onComplete,
  label,
}: {
  onComplete: () => void;
  label?: string;
}) {
  const { t } = useLocale();
  const resolvedLabel = label ?? t("invite.opening_continue");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[240] flex justify-center px-4"
      style={{ bottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}
      data-invitation-lifecycle="opening"
    >
      <button
        type="button"
        onClick={onComplete}
        data-testid="invitation-opening-continue"
        className="pointer-events-auto min-h-11 rounded-full border border-white/50 bg-black/75 px-5 py-2.5 text-sm font-semibold tracking-wide text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {resolvedLabel}
      </button>
    </div>
  );
}
