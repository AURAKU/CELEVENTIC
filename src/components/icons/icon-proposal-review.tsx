"use client";

import { useState } from "react";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import { ProposalIcon } from "@/components/icons/proposal-icon";
import { ServiceTile } from "@/components/icons/service-tile";
import {
  CELEVENTIC_ICON_IDS,
  CELEVENTIC_ICONS,
  ICON_SIZES,
  type CeleventicIconId,
} from "@/lib/icons/registry";
import {
  CELEPOCKET_VARIANT_IDS,
  CELEMARKET_PROPOSAL_IDS,
  CORRECTION_PROPOSAL_IDS,
  FOUNDATION_PROPOSAL_IDS,
  ICON_PROPOSALS,
  PROPOSAL_PREVIEW_SIZES,
  getIconProposal,
  type IconProposalId,
} from "@/lib/icons/proposals";
import { CELEYOU_MARK_PATH } from "@/lib/digital-business-card/brand-lock";
import { cn } from "@/lib/utils";

const LAUNCHER_PREVIEW: Array<{
  proposalId: IconProposalId;
  currentId: CeleventicIconId | null;
  label: string;
}> = [
  { proposalId: "memorybook", currentId: "action-book", label: "MemoryBook" },
  { proposalId: "find-radar", currentId: "find-radar", label: "CeleFind" },
  { proposalId: "celepalm", currentId: "celepalm", label: "CelePalm" },
  { proposalId: "scan-qr", currentId: "scan-qr", label: "Scanner" },
  { proposalId: "celepocket-outline", currentId: "ai-spark", label: "CelePocket" },
];

function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{title}</h2>
      {children}
    </section>
  );
}

function IconWell({
  accent,
  children,
  className,
}: {
  accent?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-900",
        className
      )}
      style={accent ? { color: accent } : undefined}
    >
      {children}
    </span>
  );
}

export function IconProposalReview() {
  const [showLabels, setShowLabels] = useState(true);
  const [activeNav, setActiveNav] = useState<IconProposalId>("scan-qr");

  return (
    <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 pb-36">
      <header className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0B8A83]">
          Development only · Founder approval checkpoint
        </p>
        <h1 className="text-3xl font-bold text-slate-950 dark:text-white">
          Premium icon proposals
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-200">
          CeleYou’s official orb is locked and is not a proposal. CelePay, CeleMe, and CelePocket each
          have three new concepts for review. Production icons stay unchanged until you approve.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-950 dark:border-slate-500 dark:text-white"
            aria-pressed={showLabels}
            onClick={() => setShowLabels(true)}
          >
            With labels
          </button>
          <button
            type="button"
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-950 dark:border-slate-500 dark:text-white"
            aria-pressed={!showLabels}
            onClick={() => setShowLabels(false)}
          >
            Icons only
          </button>
        </div>
      </header>

      <Panel title="0. CeleYou official mark — locked">
        <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-[#0B8A83]/20 bg-white p-4 dark:border-teal-800 dark:bg-slate-900">
          <CeleventicIcon id="contact-card" size={64} title="CeleYou" />
          <CeleventicIcon id="contact-card" size={32} title="CeleYou" />
          <CeleventicIcon id="contact-card" size={24} title="CeleYou" />
          <CeleventicIcon id="contact-card" size={16} title="CeleYou" />
          <p className="max-w-lg text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            Official production asset at <code>{CELEYOU_MARK_PATH}</code>. Do not redesign, recolor,
            distort, or regenerate. Other product icons should match this craftsmanship.
          </p>
        </div>
      </Panel>

      <Panel title="Founder corrections — CelePay, CeleMe, CelePocket">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Three distinct concepts each. Review-only. Not wired into production.
        </p>
        <ul className="grid gap-4 lg:grid-cols-3">
          {CORRECTION_PROPOSAL_IDS.map((id) => {
            const proposal = getIconProposal(id);
            return (
              <li
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70"
              >
                <p className="text-sm font-semibold text-slate-950 dark:text-white">{proposal.en}</p>
                <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
                  {proposal.brief}
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  {PROPOSAL_PREVIEW_SIZES.map((size) => (
                    <span key={size} className="grid justify-items-center gap-1">
                      <ProposalIcon id={id} size={size} title={proposal.en} />
                      {showLabels ? <span className="text-[10px] text-slate-500">{size}</span> : null}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-4">
                  <span className="grid justify-items-center gap-1 text-slate-800">
                    <ProposalIcon id={id} size={32} tone="mono" title={`${proposal.en} mono`} />
                    {showLabels ? <span className="text-[10px] text-slate-500">Mono</span> : null}
                  </span>
                  <span
                    className="grid h-[72px] w-[72px] place-items-center rounded-[16px] bg-[#F4F7F7]"
                    style={{ color: proposal.accent }}
                  >
                    <ProposalIcon id={id} size={40} title={`${proposal.en} adaptive`} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="CeleMarket — review only">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Three original concepts for commerce, opportunity, and connectivity. Not exclusively a shopping bag.
          Not wired into production.
        </p>
        <ul className="grid gap-4 lg:grid-cols-3">
          {CELEMARKET_PROPOSAL_IDS.map((id) => {
            const proposal = getIconProposal(id);
            return (
              <li
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70"
              >
                <p className="text-sm font-semibold text-slate-950 dark:text-white">{proposal.en}</p>
                <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
                  {proposal.brief}
                </p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  {PROPOSAL_PREVIEW_SIZES.map((size) => (
                    <span key={size} className="grid justify-items-center gap-1">
                      <ProposalIcon id={id} size={size} title={proposal.en} />
                      {showLabels ? <span className="text-[10px] text-slate-500">{size}</span> : null}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-4">
                  <span className="grid justify-items-center gap-1 text-slate-800">
                    <ProposalIcon id={id} size={32} tone="mono" title={`${proposal.en} mono`} />
                    {showLabels ? <span className="text-[10px] text-slate-500">Mono</span> : null}
                  </span>
                  <span
                    className="grid h-[72px] w-[72px] place-items-center rounded-[16px] bg-[#F4F7F7]"
                    style={{ color: proposal.accent }}
                  >
                    <ProposalIcon id={id} size={40} title={`${proposal.en} adaptive`} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="1. Before → after (five concepts)">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FOUNDATION_PROPOSAL_IDS.map((id) => {
            const proposal = getIconProposal(id);
            const current = proposal.currentIconId
              ? CELEVENTIC_ICONS[proposal.currentIconId]
              : null;
            return (
              <li
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70"
              >
                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                  {proposal.en}
                </p>
                <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-300">
                  {proposal.brief}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="space-y-2 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Current
                    </p>
                    <IconWell
                      accent={current?.accent}
                      className="mx-auto h-16 w-16"
                    >
                      {proposal.currentIconId ? (
                        <CeleventicIcon
                          id={proposal.currentIconId}
                          size={36}
                          title={current?.en}
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">New</span>
                      )}
                    </IconWell>
                    {showLabels ? (
                      <p className="text-xs text-slate-500">
                        {proposal.currentIconId ?? "—"}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-2 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0B8A83]">
                      Proposed
                    </p>
                    <IconWell
                      accent={proposal.accent}
                      className="mx-auto h-16 w-16 ring-2 ring-[#0B8A83]/25"
                    >
                      <ProposalIcon id={id} size={36} title={proposal.en} motion />
                    </IconWell>
                    {showLabels ? (
                      <p className="text-xs text-slate-500">{proposal.id}</p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="2. CelePocket variants (choose one direction)">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Outline for launcher · Colored for assistant / onboarding / voice · Glass for premium companion surfaces.
        </p>
        <ul className="mt-3 grid gap-4 sm:grid-cols-3">
          {CELEPOCKET_VARIANT_IDS.map((id) => {
            const proposal = getIconProposal(id);
            return (
              <li
                key={id}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-700 dark:bg-slate-900/70"
              >
                <IconWell accent={proposal.accent} className="mx-auto h-20 w-20">
                  <ProposalIcon id={id} size={48} title={proposal.en} />
                </IconWell>
                <p className="mt-3 text-sm font-semibold text-slate-950 dark:text-white">
                  {proposal.en}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {proposal.brief}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  {ICON_SIZES.map((size) => (
                    <ProposalIcon key={size} id={id} size={size} />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="3. Size ramp (16 → 64)">
        <ul className="space-y-4">
          {FOUNDATION_PROPOSAL_IDS.map((id) => {
            const proposal = getIconProposal(id);
            return (
              <li
                key={id}
                className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900/70"
              >
                {showLabels ? (
                  <span className="w-36 shrink-0 text-sm font-semibold text-slate-900 dark:text-white">
                    {proposal.en}
                  </span>
                ) : null}
                <span className="flex flex-wrap items-end gap-3" style={{ color: proposal.accent }}>
                  {ICON_SIZES.map((size) => (
                    <span key={size} className="flex flex-col items-center gap-1">
                      <ProposalIcon id={id} size={size} motion={id === "celepalm" || id === "scan-qr"} />
                      <span className="text-[10px] text-slate-400">{size}</span>
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel title="4. Light and dark wells">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-[#FAF8F4] p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Light
            </p>
            <div className="flex flex-wrap gap-3">
              {FOUNDATION_PROPOSAL_IDS.map((id) => {
                const proposal = getIconProposal(id);
                return (
                  <IconWell key={id} accent={proposal.accent} className="h-14 w-14">
                    <ProposalIcon id={id} size={32} title={proposal.en} />
                  </IconWell>
                );
              })}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-700 bg-[#0b1220] p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Dark
            </p>
            <div className="flex flex-wrap gap-3">
              {FOUNDATION_PROPOSAL_IDS.map((id) => {
                const proposal = getIconProposal(id);
                return (
                  <span
                    key={id}
                    className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-600 bg-slate-900"
                    style={{ color: proposal.accent }}
                  >
                    <ProposalIcon id={id} size={32} title={proposal.en} />
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="5. Mobile service launcher preview">
        <div className="mx-auto max-w-sm rounded-[2rem] border border-slate-300 bg-slate-100 p-3 dark:border-slate-600 dark:bg-slate-950">
          <div className="rounded-[1.5rem] bg-white p-3 dark:bg-slate-900">
            <p className="mb-3 text-center text-xs font-semibold text-slate-500">Services</p>
            <ul className="grid grid-cols-3 gap-2">
              {LAUNCHER_PREVIEW.map((item) => (
                <li key={item.proposalId}>
                  <button
                    type="button"
                    className="flex min-h-[4.75rem] w-full flex-col items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-1 py-2 text-center transition hover:border-[#0B8A83]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-700 dark:bg-slate-800"
                    style={{ color: getIconProposal(item.proposalId).accent }}
                  >
                    <ProposalIcon id={item.proposalId} size={28} />
                    {showLabels ? (
                      <span className="text-[10px] font-semibold leading-tight text-slate-900 dark:text-slate-100">
                        {item.label}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>

      <Panel title="6. Desktop launcher / tile preview">
        <div className="grid gap-3 sm:grid-cols-2">
          {LAUNCHER_PREVIEW.map((item) => {
            const proposal = getIconProposal(item.proposalId);
            return (
              <div
                key={item.proposalId}
                className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/90"
              >
                <IconWell accent={proposal.accent} className="h-14 w-14">
                  <ProposalIcon id={item.proposalId} size={32} />
                </IconWell>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {proposal.brief.slice(0, 72)}…
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="7. Navigation active / inactive / focus">
        <nav
          aria-label="Proposed bottom navigation preview"
          className="mx-auto flex max-w-md items-stretch justify-around rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900"
        >
          {LAUNCHER_PREVIEW.map((item) => {
            const active = activeNav === item.proposalId;
            return (
              <button
                key={item.proposalId}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveNav(item.proposalId)}
                className={cn(
                  "flex min-h-14 min-w-[3.5rem] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-semibold transition",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]",
                  active
                    ? "bg-[#0B8A83]/12 text-[#0B8A83]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:hover:bg-slate-800"
                )}
              >
                <ProposalIcon
                  id={item.proposalId}
                  size={22}
                  tone={active ? "duotone" : "mono"}
                />
                {showLabels ? <span>{item.label}</span> : null}
              </button>
            );
          })}
        </nav>
      </Panel>

      <Panel title="8. Consistency board — proposals beside existing icons">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Existing family unchanged. Proposed marks sit first so weight and rounding can be compared.
        </p>
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {ICON_PROPOSALS.filter((p) => p.renderMode === "marks").map((proposal) => (
            <li
              key={`prop-${proposal.id}`}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[#0B8A83]/35 bg-[#0B8A83]/5 p-3 text-center"
            >
              <IconWell accent={proposal.accent} className="h-12 w-12">
                <ProposalIcon id={proposal.id} size={28} title={proposal.en} />
              </IconWell>
              {showLabels ? (
                <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                  {proposal.en} ★
                </span>
              ) : null}
            </li>
          ))}
          {CELEVENTIC_ICON_IDS.filter(
            (id) =>
              ![
                "find-radar",
                "celepalm",
                "scan-qr",
                "ai-spark",
                "action-book",
              ].includes(id)
          )
            .slice(0, 30)
            .map((id) => {
              const icon = CELEVENTIC_ICONS[id];
              return (
                <li
                  key={id}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-900"
                >
                  <IconWell accent={icon.accent} className="h-12 w-12">
                    <CeleventicIcon id={id} size={28} title={icon.en} />
                  </IconWell>
                  {showLabels ? (
                    <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                      {icon.en}
                    </span>
                  ) : null}
                </li>
              );
            })}
        </ul>
      </Panel>

      <Panel title="9. Service tile control (existing component, current icons)">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Control tiles still use production icons. After approval, proposals map into the registry.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ServiceTile
            iconId="find-radar"
            label="CeleFind"
            description="Current production icon"
            href="/dev/icon-proposals"
          />
          <ServiceTile
            iconId="celepalm"
            label="CelePalm"
            description="Current production icon"
            href="/dev/icon-proposals"
          />
          <ServiceTile
            iconId="scan-qr"
            label="Universal Scanner"
            description="Current production icon"
            href="/dev/icon-proposals"
          />
          <ServiceTile
            iconId="ai-spark"
            label="CelePocket"
            description="Current production icon"
            href="/dev/icon-proposals"
          />
        </div>
      </Panel>

      <Panel title="Approval checkpoint">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-semibold">Stopped for founder visual approval.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Production registry and navigation are unchanged.</li>
            <li>Approve or request revisions on each of the five concepts.</li>
            <li>Select one CelePocket variant for launcher vs assistant surfaces.</li>
            <li>After approval, proposals will be merged into CELEVENTIC_ICONS and design/icons SVG exports.</li>
          </ul>
        </div>
      </Panel>
    </main>
  );
}
