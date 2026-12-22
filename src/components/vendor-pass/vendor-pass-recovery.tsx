"use client";

import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";

export function VendorPassUnavailable({
  titleKey = "dashboard.vp_not_found",
  detailKey = "dashboard.vp_not_found_detail",
  title,
  detail,
  statusLabel,
}: {
  titleKey?: string;
  detailKey?: string;
  title?: string;
  detail?: string;
  statusLabel?: string | null;
}) {
  const { t } = useLocale();
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">
        {t("dashboard.vp_public_label")}
      </p>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">{title ?? t(titleKey)}</h1>
      {statusLabel ? (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          {statusLabel}
        </p>
      ) : null}
      <p className="mt-4 text-slate-600">{detail ?? t(detailKey)}</p>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
      >
        {t("dashboard.vp_go_home")}
      </Link>
    </main>
  );
}

export function VendorPassIndexRecovery() {
  const { t } = useLocale();
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">
        Celeventic
      </p>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">{t("dashboard.vp_incomplete")}</h1>
      <p className="mt-3 text-slate-600">{t("dashboard.vp_index_detail")}</p>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
      >
        {t("dashboard.vp_go_home")}
      </Link>
    </main>
  );
}
