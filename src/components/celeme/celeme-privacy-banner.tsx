"use client";

/**
 * Honest transport disclosure. Do not claim end-to-end encryption.
 */
export function CeleMePrivacyBanner() {
  return (
    <p
      role="note"
      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
    >
      Messages travel over HTTPS. End-to-end encryption is not enabled. CelePocket never uploads a
      conversation unless you type what to remember.
    </p>
  );
}
