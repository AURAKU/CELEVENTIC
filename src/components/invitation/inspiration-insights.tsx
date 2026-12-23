"use client";

import { Sparkles, Palette, Type, Lightbulb } from "lucide-react";
import type { UploadAnalysisResult } from "@/services/invitations/invitation-inspiration.service";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeInspirationSeed } from "@/lib/dashboard/organizer-chrome-i18n";

interface InspirationInsightsProps {
  analysis: UploadAnalysisResult | null;
}

export function InspirationInsights({ analysis }: InspirationInsightsProps) {
  const { t } = useLocale();
  if (!analysis) return null;

  const { concept, suggestedLayout, confidence } = analysis;

  return (
    <div className="rounded-xl border border-brand-200 bg-gradient-to-br from-teal-50 to-white p-4 space-y-3 text-sm">
      <div className="flex items-center gap-2 font-semibold text-brand-800">
        <Sparkles className="h-4 w-4" />
        {t("dashboard.studio_insights", { pct: Math.round(confidence * 100) })}
      </div>
      <div className="grid gap-2 text-xs text-slate-700">
        <p><span className="font-medium">{t("dashboard.studio_style")}</span> {localizeInspirationSeed(concept.style, t)}, {localizeInspirationSeed(concept.mood, t)}</p>
        <p className="flex items-start gap-1.5">
          <Palette className="h-3.5 w-3.5 shrink-0 mt-0.5 text-brand-600" />
          {localizeInspirationSeed(concept.colorStory, t)}
        </p>
        <p className="flex items-start gap-1.5">
          <Type className="h-3.5 w-3.5 shrink-0 mt-0.5 text-brand-600" />
          {localizeInspirationSeed(concept.typography, t)}
        </p>
        <p><span className="font-medium">{t("dashboard.studio_layout")}</span> {localizeInspirationSeed(suggestedLayout, t).replace(/-/g, " ")}, {localizeInspirationSeed(concept.layoutReason, t)}</p>
      </div>
      <div>
        <p className="text-xs font-medium text-slate-600 flex items-center gap-1 mb-1.5">
          <Lightbulb className="h-3.5 w-3.5" /> {t("dashboard.studio_ideas")}
        </p>
        <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
          {concept.ideas.map((idea, i) => (
            <li key={i}>{localizeInspirationSeed(idea, t)}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
