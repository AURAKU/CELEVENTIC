"use client";

import { useState } from "react";
import { CELEVENTIC_ICON_IDS, CELEVENTIC_ICONS, ICON_SIZES } from "@/lib/icons/registry";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import { ServiceTile } from "@/components/icons/service-tile";
import { CeleventicIconButton } from "@/components/icons/nav-controls";
import { EcosystemEmptyState, EcosystemErrorState, EcosystemSkeleton } from "@/components/ecosystem/ecosystem-primitives";

const NAV = [
  { id: "nav-home" as const, href: "/dashboard" },
  { id: "nav-discover" as const, href: "/dashboard/discover" },
  { id: "scan-qr" as const, href: "/dashboard/scan" },
  { id: "celeme-bubble" as const, href: "/dashboard/messages" },
  { id: "nav-you" as const, href: "/dashboard/ecosystem" },
];

export function IconShowcase() {
  const [french, setFrench] = useState(false);
  const [pressed, setPressed] = useState(false);

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 pb-36">
      <header className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0B8A83]">Development only</p>
        <h1 className="text-3xl font-bold text-slate-950 dark:text-white">Celeventic icon system</h1>
        <p className="max-w-2xl text-sm text-slate-700 dark:text-slate-200">
          Recognizability on this sheet is a heuristic review of silhouettes, not user research.
          Production builds do not serve this page.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-950 dark:border-slate-500 dark:text-white"
            aria-pressed={!french}
            onClick={() => setFrench(false)}
          >
            English
          </button>
          <button
            type="button"
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-950 dark:border-slate-500 dark:text-white"
            aria-pressed={french}
            onClick={() => setFrench(true)}
          >
            Français
          </button>
        </div>
      </header>

      <section aria-label="Named contact sheet" className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Contact sheet</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {CELEVENTIC_ICON_IDS.map((id) => {
            const icon = CELEVENTIC_ICONS[id];
            const label = french ? icon.fr : icon.en;
            return (
              <li key={id} className="flex min-h-11 flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50" style={{ color: icon.accent }}>
                  <CeleventicIcon id={id} size={32} title={label} />
                </span>
                <span className="text-xs font-semibold text-slate-900">{label}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Silhouette review without names" className="space-y-3" data-sheet="silhouettes">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Silhouettes without names or color</h2>
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {CELEVENTIC_ICON_IDS.map((id) => (
            <li key={id} className="flex h-16 items-center justify-center rounded-xl bg-white text-slate-950">
              <CeleventicIcon id={id} size={32} tone="mono" />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Size ramp" className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Sizes</h2>
        <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-[#0B8A83]">
          {ICON_SIZES.map((size) => (
            <div key={size} className="flex flex-col items-center gap-1">
              <CeleventicIcon id="ticketing-ticket" size={size} title={`Ticketing ${size}`} />
              <span className="text-[11px] font-semibold text-slate-600">{size}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Service states" className="grid gap-3 sm:grid-cols-2">
        <ServiceTile iconId="ticketing-ticket" href="/dashboard/tickets" label="Ticketing" description="Template catalogue · Studio · admissions" featured />
        <ServiceTile iconId="celeme-bubble" href="/dashboard/messages" label="CeleMe" description="Messages" availability="available" />
        <ServiceTile iconId="wallet" href="/dashboard/celepay" label="CelePay wallet" description="Inside CelePay. Live money stays off." availability="restricted" availabilityLabel="Restricted" />
        <ServiceTile iconId="storefront" href="/dashboard/vendor-portal" label="CeleBusiness" description="Business operating system. Payroll stays gated." availability="foundation" availabilityLabel="Early access" />
        <ServiceTile iconId="reward-star" label="CeleRewards" description="No funded balance" availability="restricted" availabilityLabel="No funded balance" navigable={false} />
        <ServiceTile iconId="celepalm" href="/dashboard/celeid/celepalm" label="CelePalm" description="CeleYou premium palm channel" availability="foundation" availabilityLabel="Premium add-on" />
        <div className="rounded-2xl border border-slate-200 p-3">
          <p className="mb-2 text-sm font-semibold">Quick actions</p>
          <div className="grid grid-cols-2 gap-2">
            <CeleventicIconButton iconId="scan-qr" label={french ? "Scanner" : "Scan"} href="/dashboard/scan" />
            <CeleventicIconButton iconId="action-pay" label={french ? "Payer" : "Pay"} disabled />
            <CeleventicIconButton iconId="action-receive" label={french ? "Recevoir" : "Receive"} disabled />
            <CeleventicIconButton
              iconId="wallet"
              label="Wallet"
              pressed={pressed}
              onClick={() => setPressed((value) => !value)}
            />
          </div>
        </div>
      </section>

      <section aria-label="Navigation preview" className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{french ? "Navigation" : "Navigation"}</h2>
        <div className="mx-auto flex max-w-md items-end justify-around rounded-full border border-slate-200 bg-white px-1 pb-1 pt-2">
          {NAV.map((item) => {
            const icon = CELEVENTIC_ICONS[item.id];
            const label = french ? icon.fr : icon.en;
            const prominent = item.id === "scan-qr";
            return (
              <a
                key={item.id}
                href={item.href}
                aria-label={label}
                className="flex min-h-[48px] min-w-[48px] flex-1 flex-col items-center justify-center px-0.5 text-center text-[10px] font-semibold leading-tight text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]"
              >
                <span className={prominent ? "flex h-12 w-12 items-center justify-center rounded-full bg-[#0B6E68] text-white" : "text-[#0B6E68]"}>
                  <CeleventicIcon id={item.id} size={prominent ? 26 : 24} tone={prominent ? "inherit" : "duotone"} motion={prominent} />
                </span>
                <span className="max-w-[4.4rem] whitespace-normal">{label}</span>
              </a>
            );
          })}
        </div>
      </section>

      <section aria-label="Empty loading and error" className="grid gap-3">
        <EcosystemSkeleton className="h-16 w-full" label={french ? "Chargement" : "Loading services"} />
        <EcosystemEmptyState
          title={french ? "Aucun résultat" : "No matching results"}
          description={french ? "Essayez un autre mot." : "Try another word."}
        />
        <EcosystemErrorState
          title={french ? "Une erreur s'est produite" : "Something went wrong"}
          message={french ? "Le chargement a échoué." : "The services could not be loaded."}
          retryLabel={french ? "Réessayer" : "Retry"}
          onRetry={() => undefined}
        />
      </section>
    </main>
  );
}
