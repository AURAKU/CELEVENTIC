"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  LANDING_DIRECTORY,
  SERVICE_GROUPS,
  serviceOpenHref,
} from "@/components/landing/service-catalog";

export function Features() {
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated" && Boolean(session?.user);
  const [soonId, setSoonId] = useState<string | null>(null);

  return (
    <section id="services" className="relative bg-mesh py-12 sm:py-16">
      <div className="absolute inset-0 grid-pattern opacity-40" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <span className="badge-pill border border-brand-200 bg-brand-100 text-brand-700">
            {t("landing.svc_badge")}
          </span>
          <h2 className="section-heading mt-3">{t("landing.svc_title")}</h2>
          <p className="section-subheading mx-auto mt-2">{t("landing.svc_subtitle")}</p>
        </div>

        <div className="space-y-6">
          {SERVICE_GROUPS.map((group) => {
            const items = LANDING_DIRECTORY.filter((item) => item.group === group.id);
            return (
              <div key={group.id}>
                {group.id === "later" ? null : (
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {t(group.titleKey)}
                  </h3>
                )}
                <ul className="grid grid-cols-3 gap-1.5 min-[520px]:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
                  {items.map((item) => {
                    const href = serviceOpenHref(item, signedIn);
                    const inner = (
                      <>
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-[#0B8A83] shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                          <item.icon className={item.iconClassName ?? "h-5 w-5"} aria-hidden />
                        </span>
                        <span className="mt-1.5 max-w-full text-balance text-center text-[11px] font-semibold leading-snug tracking-tight text-slate-800 min-[380px]:text-xs min-[380px]:tracking-normal">
                          {t(item.nameKey)}
                        </span>
                        {item.detailKey ? (
                          <span className="mt-0.5 line-clamp-2 text-center text-[11px] leading-snug text-slate-600 [overflow-wrap:normal]">
                            {t(item.detailKey)}
                          </span>
                        ) : null}
                        {item.availability === "soon" ? (
                          <span className="mt-0.5 text-[11px] font-medium leading-none text-slate-500">
                            {t("landing.eco_soon")}
                          </span>
                        ) : null}
                      </>
                    );
                    const className =
                      "flex min-h-11 w-full flex-col items-center rounded-2xl px-1 py-2 hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]";
                    if (!href) {
                      return (
                        <li key={item.id} id={`service-${item.id}`}>
                          <button
                            type="button"
                            className={className}
                            aria-expanded={soonId === item.id}
                            onClick={() => setSoonId((current) => (current === item.id ? null : item.id))}
                          >
                            {inner}
                          </button>
                        </li>
                      );
                    }
                    return (
                      <li key={item.id} id={`service-${item.id}`}>
                        <Link href={href} className={className}>
                          {inner}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {items.some((item) => item.id === soonId) ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-600" role="status">
                    {t("landing.eco_soon_note")}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
