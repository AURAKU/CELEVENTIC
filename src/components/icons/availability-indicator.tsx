"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export type AvailabilityKind =
  | "available"
  | "foundation"
  | "sandbox"
  | "coming_soon"
  | "hardware"
  | "restricted"
  | "preview"
  | "maintenance";

const COPY: Record<
  AvailabilityKind,
  { key: string; en: string; fr: string; explainKey: string; explainEn: string; explainFr: string }
> = {
  available: {
    key: "ecosystem.availability_available",
    en: "Available",
    fr: "Disponible",
    explainKey: "ecosystem.availability_available_hint",
    explainEn: "Open this service",
    explainFr: "Ouvrir ce service",
  },
  foundation: {
    key: "ecosystem.availability_early",
    en: "Early access",
    fr: "Accès anticipé",
    explainKey: "ecosystem.availability_early_hint",
    explainEn: "Early access. The service is still being completed.",
    explainFr: "Accès anticipé. Le service est encore en cours.",
  },
  sandbox: {
    key: "ecosystem.availability_sandbox",
    en: "Sandbox",
    fr: "Bac à sable",
    explainKey: "ecosystem.availability_sandbox_hint",
    explainEn: "Sandbox only. This is not live settlement.",
    explainFr: "Bac à sable seulement. Pas de règlement réel.",
  },
  coming_soon: {
    key: "ecosystem.availability_soon",
    en: "Coming soon",
    fr: "Bientôt",
    explainKey: "ecosystem.availability_soon_hint",
    explainEn: "Coming soon. This service is not operational yet.",
    explainFr: "Bientôt disponible. Ce service n'est pas encore opérationnel.",
  },
  hardware: {
    key: "ecosystem.availability_hardware",
    en: "Hardware required",
    fr: "Matériel requis",
    explainKey: "ecosystem.availability_hardware_hint",
    explainEn: "Needs approved hardware. Opening shows status only.",
    explainFr: "Nécessite un matériel approuvé. L'ouverture montre seulement l'état.",
  },
  restricted: {
    key: "ecosystem.availability_restricted",
    en: "Restricted",
    fr: "Limité",
    explainKey: "ecosystem.availability_restricted_hint",
    explainEn: "Restricted. Opening shows status, not a live action.",
    explainFr: "Accès limité. L'ouverture montre l'état, pas une action réelle.",
  },
  preview: {
    key: "ecosystem.availability_preview",
    en: "Preview",
    fr: "Aperçu",
    explainKey: "ecosystem.availability_preview_hint",
    explainEn: "Preview. The full service is not switched on.",
    explainFr: "Aperçu. Le service complet n'est pas activé.",
  },
  maintenance: {
    key: "ecosystem.availability_maintenance",
    en: "Temporarily unavailable",
    fr: "Indisponible",
    explainKey: "ecosystem.availability_maintenance_hint",
    explainEn: "Temporarily unavailable.",
    explainFr: "Temporairement indisponible.",
  },
};

function text(locale: string, en: string, fr: string, translated: string, key: string) {
  if (translated && translated !== key) return translated;
  if (locale.startsWith("fr")) return fr;
  return en;
}

export function availabilityNeedsBadge(kind: AvailabilityKind, label?: string): boolean {
  if (kind === "available") return false;
  if (label && /^available$/i.test(label.trim())) return false;
  return true;
}

export function AvailabilityIndicator({
  kind,
  label,
  className,
}: {
  kind: AvailabilityKind;
  /** Honest product label. Shown when it adds detail beyond the short state. */
  label?: string;
  className?: string;
}) {
  const { t, locale } = useLocale();
  if (!availabilityNeedsBadge(kind, label)) return null;
  const copy = COPY[kind];
  const short = text(locale, copy.en, copy.fr, t(copy.key), copy.key);
  const explanation = text(locale, copy.explainEn, copy.explainFr, t(copy.explainKey), copy.explainKey);
  const visible = label && label.trim().toLowerCase() !== short.toLowerCase() ? label : short;

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-tight",
        kind === "coming_soon" || kind === "maintenance"
          ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          : kind === "sandbox" || kind === "preview" || kind === "foundation"
            ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
            : "border-slate-400 bg-white text-slate-800 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100",
        className
      )}
      title={explanation}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-80" />
      <span className="truncate">{visible}</span>
      <span className="sr-only">. {explanation}</span>
    </span>
  );
}

export function AvailabilityNote({ children }: { children: ReactNode }) {
  return <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">{children}</p>;
}
