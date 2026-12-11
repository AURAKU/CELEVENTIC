"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import {
  CELEPOCKET_PRODUCT_NAME,
  celepocketCopy,
  celepocketSlogan,
} from "@/lib/ecosystem/celepocket-identity";

export function CelePocketProductMark({
  detail,
}: {
  /** Secondary line under the slogan. Keeps capability scope honest. */
  detail?: string;
}) {
  const { locale } = useLocale();
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">
        {CELEPOCKET_PRODUCT_NAME}
      </p>
      <p className="text-sm text-slate-600 dark:text-slate-400">{celepocketSlogan(locale)}</p>
      {detail ? <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{detail}</p> : null}
    </div>
  );
}

/** Honest empty state while `celeaiPreview` is off. Does not invent assistant activity. */
export function CelePocketGatedNotice() {
  const { locale } = useLocale();
  return (
    <div className="mx-auto max-w-lg space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
      <CelePocketProductMark />
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">
        {celepocketCopy("gatedTitle", locale)}
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {celepocketCopy("gatedBody", locale, { product: CELEPOCKET_PRODUCT_NAME })}
      </p>
    </div>
  );
}
