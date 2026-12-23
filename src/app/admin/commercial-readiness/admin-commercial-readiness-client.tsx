"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

type Summary = {
  product: string;
  totalScopedFeatures: number;
  implementedFeatures: number;
  verifiedFeatures: number;
  commerciallyAvailableFeatures: number;
  blockedFeatures: number;
  externalDependencies: string[];
  securityAcceptance: string;
  complianceAcceptance: string;
  productionReadiness: string;
  releaseCandidateIdentity: string | null;
  remainingFounderDecisions: string[];
};

type Row = {
  productOwner: string;
  featureName: string;
  implementationStatus: string;
  verificationStatus: string;
  commercialAvailability: string;
  knownLimitations: string;
};

type Payload = {
  summaries: Summary[];
  page: number;
  pages: number;
  total: number;
  items: Row[];
  liveMoneyEnabled: boolean;
};

const COPY = {
  en: {
    title: "Commercial readiness",
    lead: "Counts come from the feature registry. Percentages are not shown. No product is commercially available without evidence.",
    loadFail: "Could not load commercial readiness.",
    previous: "Previous",
    next: "Next",
    liveOff: "Live financial operations stay disabled.",
    scoped: "Scoped",
    implemented: "Implemented",
    verified: "Verified",
    commercial: "Commercially available",
    blocked: "Blocked",
  },
  fr: {
    title: "Préparation commerciale",
    lead: "Les totaux viennent du registre. Aucun pourcentage n’est affiché. Aucun produit n’est disponible commercialement sans preuve.",
    loadFail: "Impossible de charger la préparation commerciale.",
    previous: "Précédent",
    next: "Suivant",
    liveOff: "Les opérations financières en production restent désactivées.",
    scoped: "Périmètre",
    implemented: "Implémenté",
    verified: "Vérifié",
    commercial: "Disponible commercialement",
    blocked: "Bloqué",
  },
  zh: {
    title: "商业就绪",
    lead: "计数来自功能登记册。不显示百分比。没有证据时，任何产品都不会标为可商用。",
    loadFail: "无法加载商业就绪信息。",
    previous: "上一页",
    next: "下一页",
    liveOff: "实时资金操作保持关闭。",
    scoped: "范围",
    implemented: "已实现",
    verified: "已验证",
    commercial: "可商用",
    blocked: "受阻",
  },
} as const;

function copyFor(locale: string) {
  const base = locale.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "fr") return COPY.fr;
  if (base === "zh") return COPY.zh;
  return COPY.en;
}

export function AdminCommercialReadinessClient() {
  const { locale } = useLocale();
  const copy = copyFor(locale);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/admin/commercial-readiness?page=${page}&limit=20`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(copy.loadFail);
        setData(json.data as Payload);
        setError(null);
      })
      .catch(() => setError(copy.loadFail));
  }, [page, copy.loadFail]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">{copy.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{copy.lead}</p>
        <p className="mt-1 text-sm text-amber-800">{copy.liveOff}</p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-3 md:grid-cols-3">
        {(data?.summaries ?? []).map((summary) => (
          <div key={summary.product} className="rounded-xl border border-slate-200 p-4">
            <p className="font-semibold">{summary.product}</p>
            <p className="mt-2 text-xs text-slate-600">
              {copy.scoped}: {summary.totalScopedFeatures}
            </p>
            <p className="text-xs text-slate-600">
              {copy.implemented}: {summary.implementedFeatures}
            </p>
            <p className="text-xs text-slate-600">
              {copy.verified}: {summary.verifiedFeatures}
            </p>
            <p className="text-xs text-slate-600">
              {copy.commercial}: {summary.commerciallyAvailableFeatures}
            </p>
            <p className="text-xs text-slate-600">
              {copy.blocked}: {summary.blockedFeatures}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">{summary.productionReadiness}</p>
          </div>
        ))}
      </div>
      <ul className="space-y-2">
        {(data?.items ?? []).map((row) => (
          <li key={`${row.productOwner}-${row.featureName}`} className="rounded-xl border border-slate-200 px-3 py-2">
            <p className="text-sm font-medium">
              {row.productOwner} · {row.featureName}
            </p>
            <p className="text-xs text-slate-600">
              {row.implementationStatus} · {row.verificationStatus} · {row.commercialAvailability}
            </p>
            <p className="text-xs text-slate-500">{row.knownLimitations}</p>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button
          type="button"
          className="min-h-[44px] rounded-xl border px-3 text-sm"
          disabled={page <= 1}
          onClick={() => setPage((value) => Math.max(1, value - 1))}
        >
          {copy.previous}
        </button>
        <button
          type="button"
          className="min-h-[44px] rounded-xl border px-3 text-sm"
          disabled={!data || page >= data.pages}
          onClick={() => setPage((value) => value + 1)}
        >
          {copy.next}
        </button>
      </div>
    </div>
  );
}
