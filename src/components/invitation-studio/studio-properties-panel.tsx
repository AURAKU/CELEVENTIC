"use client";

import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeStudioSceneTitle } from "@/lib/invitation-studio/studio-chrome-i18n";

export type StudioPropCategory =
  | "look"
  | "experience"
  | "motion"
  | "buttons"
  | "music"
  | "template";

const CATEGORIES: { id: StudioPropCategory; labelKey: string }[] = [
  { id: "template", labelKey: "istudio.cat_template" },
  { id: "look", labelKey: "istudio.cat_look" },
  { id: "experience", labelKey: "istudio.cat_experience" },
  { id: "motion", labelKey: "istudio.cat_motion" },
  { id: "buttons", labelKey: "istudio.cat_buttons" },
  { id: "music", labelKey: "istudio.cat_music" },
];

interface StudioPropertiesPanelProps {
  category: StudioPropCategory;
  onCategoryChange: (c: StudioPropCategory) => void;
  children: React.ReactNode;
  selectedSceneLabel?: string | null;
}

export function StudioPropertiesPanel({
  category,
  onCategoryChange,
  children,
  selectedSceneLabel,
}: StudioPropertiesPanelProps) {
  const { t } = useLocale();
  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {t("istudio.properties")}
        </p>
        {selectedSceneLabel && (
          <p className="mt-0.5 truncate text-sm font-medium text-[#0F172A]">
            {localizeStudioSceneTitle(selectedSceneLabel, t)}
          </p>
        )}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-2 py-1.5 scrollbar-thin">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onCategoryChange(c.id)}
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
              category === c.id
                ? "bg-[#0B8A83] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            )}
          >
            {t(c.labelKey)}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-4">{children}</div>
    </aside>
  );
}

export function PropSection({
  title,
  icon,
  children,
  accent,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border p-4 space-y-3",
        accent
          ? "border-[#D4A63A]/40 bg-gradient-to-br from-[#D4A63A]/5 to-white"
          : "border-slate-200 bg-white"
      )}
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}
