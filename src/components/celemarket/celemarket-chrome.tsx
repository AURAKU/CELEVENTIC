"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  CELEMARKET_CART_PATH,
  CELEMARKET_CUSTOMER_PATH,
  CELEMARKET_GROUP_BUY_PATH,
  CELEMARKET_WHOLESALE_PATH,
  CELEMARKET_WORKSPACE_PATH,
  celemarketCopy,
} from "@/lib/ecosystem/celemarket-identity";

export function CeleMarketChrome({
  mode,
}: {
  mode: "shopping" | "workspace";
}) {
  const { locale } = useLocale();
  return (
    <div className="sticky top-0 z-20 border-b border-amber-200/70 bg-[#fffaf3]/95 backdrop-blur dark:border-amber-900/50 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-800 dark:text-amber-300">
            {celemarketCopy("product", locale)}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("tagline", locale)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "shopping" ? (
            <>
              <Link
                href={CELEMARKET_CART_PATH}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-3 text-sm font-semibold dark:border-slate-700"
              >
                {celemarketCopy("cart", locale)}
              </Link>
              <Link
                href={CELEMARKET_WORKSPACE_PATH}
                className="inline-flex min-h-11 items-center rounded-xl bg-amber-800 px-3 text-sm font-semibold text-white"
              >
                {celemarketCopy("switchToWorkspace", locale)}
              </Link>
            </>
          ) : (
            <Link
              href={CELEMARKET_CUSTOMER_PATH}
              className="inline-flex min-h-11 items-center rounded-xl bg-amber-800 px-3 text-sm font-semibold text-white"
            >
              {celemarketCopy("switchToShop", locale)}
            </Link>
          )}
          <Link href={CELEMARKET_WHOLESALE_PATH} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            {celemarketCopy("wholesale", locale)}
          </Link>
          <Link href={CELEMARKET_GROUP_BUY_PATH} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            {celemarketCopy("groupBuy", locale)}
          </Link>
        </div>
      </div>
    </div>
  );
}
