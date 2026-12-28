"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "@/components/i18n/locale-provider";
import { celemarketCopy } from "@/lib/ecosystem/celemarket-identity";
import { CeleMarketChrome } from "./celemarket-chrome";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

type WorkspacePayload = {
  account: { roles: string[]; activeMode: string };
  businesses: Array<{ id: string; displayName: string; businessType: string; verificationStatus: string }>;
  active: { id: string; displayName: string; businessType: string; verificationStatus: string } | null;
  sections: string[];
  products: Array<{ id: string; title: string; status: string }>;
  productCount: number;
  bookings: Array<{ id: string; status: string }>;
  lowStock: Array<{ title: string; sku: string; availableQty: number }>;
  vendor: { slug: string; businessName: string } | null;
};

export function CeleMarketWorkspaceClient() {
  const { locale } = useLocale();
  const [data, setData] = useState<WorkspacePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/celemarket/workspace")
      .then((res) => res.json())
      .then((json) => {
        if (!json.success) throw new Error(json.error || "failed");
        setData(json.data);
      })
      .catch(() => setError(celemarketCopy("error", locale)));
  }, [locale]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <CeleMarketChrome mode="workspace" />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5 pb-24">
        <AppFamilyNav family="commerce" />
        <header className="cele-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
            {celemarketCopy("product", locale)}
          </p>
          <h1 className="mt-1 text-2xl font-bold">{celemarketCopy("workspace", locale)}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("honesty", locale)}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{celemarketCopy("payrollOff", locale)}</p>
        </header>

        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {!data ? <p className="text-sm text-slate-500">{celemarketCopy("loading", locale)}</p> : null}

        {data && !data.active ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm">{celemarketCopy("noBusiness", locale)}</p>
            <Link
              href="/dashboard/celemarket/onboarding"
              className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-amber-800 px-4 text-sm font-semibold text-white"
            >
              {celemarketCopy("setupBusiness", locale)}
            </Link>
          </section>
        ) : null}

        {data?.active ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold">{data.active.displayName}</h2>
            <p className="text-sm text-slate-600">
              {data.active.businessType} · verification {data.active.verificationStatus}
            </p>
            <p className="mt-2 text-xs text-slate-500">{celemarketCopy("verifiedNotQuality", locale)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {data.sections.map((section) => (
                <span key={section} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                  {section}
                </span>
              ))}
            </div>
          </section>
        ) : null}

        <section className="grid gap-3 sm:grid-cols-2">
          {[
            ["/dashboard/commerce/store", celemarketCopy("storefront", locale)],
            ["/dashboard/commerce/catalog", celemarketCopy("catalogInventory", locale)],
            ["/dashboard/vendor-portal", celemarketCopy("vendorOps", locale)],
            ["/dashboard/vendor-portal?section=bookings", celemarketCopy("bookings", locale)],
            ["/dashboard/vendor-portal?section=quotes", celemarketCopy("quotes", locale)],
            ["/dashboard/vendor-portal?section=availability", celemarketCopy("availability", locale)],
            ["/dashboard/celepay", celemarketCopy("celepayReporting", locale)],
            ["/dashboard/messages", celemarketCopy("celemeSupport", locale)],
            ["/vendor/onboarding", celemarketCopy("vendorOnboarding", locale)],
          ].map(([href, label]) => (
            <Link
              key={href + label}
              href={href}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-sm font-semibold dark:border-slate-800 dark:bg-slate-900"
            >
              {label}
            </Link>
          ))}
        </section>

        {data ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">{celemarketCopy("snapshot", locale)}</h2>
            <p className="mt-2 text-sm">
              {celemarketCopy("catalogueRows", locale)}: {data.productCount}
            </p>
            <p className="text-sm">
              {celemarketCopy("recentBookings", locale)}: {data.bookings.length}
            </p>
            <h3 className="mt-3 text-sm font-semibold">{celemarketCopy("lowStock", locale)}</h3>
            {data.lowStock.length === 0 ? (
              <p className="text-sm text-slate-500">{celemarketCopy("noLowStock", locale)}</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {data.lowStock.map((row) => (
                  <li key={row.sku}>
                    {row.title} · {row.sku} · {row.availableQty}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}
