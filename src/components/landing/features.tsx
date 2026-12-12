"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale } from "@/components/i18n/locale-provider";
import { CeleYouFeatureTile } from "@/components/landing/celeyou-feature-tile";
import {
  LANDING_DIRECTORY,
  SERVICE_GROUPS,
  serviceOpenHref,
  type LandingService,
} from "@/components/landing/service-catalog";

function serviceHint(
  item: LandingService,
  signedIn: boolean,
  t: (key: string) => string
): string {
  if (item.detailKey) return t(item.detailKey);
  if (item.availability === "public") return t("landing.svc_open_now");
  if (signedIn) return t("landing.svc_open");
  return t("landing.svc_signin");
}

export function Features() {
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const signedIn = status === "authenticated" && Boolean(session?.user);

  const groups = SERVICE_GROUPS.map((group) => ({
    ...group,
    items: LANDING_DIRECTORY.filter((item) => item.group === group.id && item.home !== false),
  })).filter((group) => group.items.length > 0);

  return (
    <section id="services" className="scroll-mt-24 bg-[#e7f3f1] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#0B6E68]">{t("landing.svc_badge")}</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            {t("landing.svc_title")}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-700">{t("landing.svc_subtitle")}</p>
        </div>

        <div className="mt-8 space-y-4">
          {groups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`service-group-${group.id}`}
              className="rounded-3xl border border-[#b7d5d0] bg-white p-4 shadow-[0_16px_40px_rgba(7,63,60,0.08)] sm:p-5"
            >
              <h3 id={`service-group-${group.id}`} className="text-base font-semibold text-slate-950">
                {t(group.titleKey)}
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-3 min-[520px]:grid-cols-2 xl:grid-cols-3">
                {group.items.map((item) => {
                  const href = serviceOpenHref(item, signedIn);
                  const className =
                    "flex h-full min-h-16 min-w-0 items-center gap-3 whitespace-normal rounded-2xl border border-[#d7e6e3] bg-[#f7fbfa] px-3.5 py-3 text-left transition hover:border-[#0B8A83] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] focus-visible:ring-offset-2";
                  const inner = (
                    <>
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0B6E68] shadow-[0_1px_2px_rgba(15,23,42,0.08)]">
                        <item.icon className={item.iconClassName ?? "h-6 w-6"} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 whitespace-normal">
                        <span className="block whitespace-normal break-words text-base font-semibold leading-tight text-slate-950">
                          {t(item.nameKey)}
                        </span>
                        <span className="mt-1 block whitespace-normal break-words text-sm leading-snug text-slate-600">
                          {serviceHint(item, signedIn, t)}
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <li key={item.id} id={`service-${item.id}`}>
                      {href ? (
                        <Link href={href} className={className}>
                          {inner}
                        </Link>
                      ) : (
                        <div className={className}>{inner}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-6">
          <CeleYouFeatureTile />
        </div>
      </div>
    </section>
  );
}
