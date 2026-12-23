"use client";

import { useState } from "react";
import {
  Eye,
  EyeOff,
  Layers,
  Images,
  Plus,
  Copy,
  GripVertical,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HUB_TAB_LABELS } from "@/components/experience/event-experience-hub";
import type { HubTabId } from "@/lib/experience/experience-types";
import type { StudioSceneConfig } from "@/lib/experience/experience-types";
import {
  addCustomScene,
  duplicateScene,
  reorderScenes,
  toggleSceneVisibility,
} from "@/lib/invitation-studio/studio-scenes";
import { cn } from "@/lib/utils";
import { hubTabsForEventType } from "@/lib/invitation/wedding-experience-filters";
import { hubTabLabelsForEventType } from "@/lib/invitation-studio/hub-tab-labels";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeHubTabLabel,
  localizeStudioSceneTitle,
} from "@/lib/invitation-studio/studio-chrome-i18n";

interface StudioScenesPanelProps {
  scenes: StudioSceneConfig[];
  selectedSceneId: string | null;
  onSelectScene: (id: string) => void;
  onScenesChange: (scenes: StudioSceneConfig[]) => void;
  leftTab: "scenes" | "assets";
  onLeftTabChange: (tab: "scenes" | "assets") => void;
  assetsSlot: React.ReactNode;
  blocksHref?: string | null;
  /** When wedding/engagement, hide funeral/corporate-adjacent hub tabs */
  eventType?: string | null;
}

export function StudioScenesPanel({
  scenes,
  selectedSceneId,
  onSelectScene,
  onScenesChange,
  leftTab,
  onLeftTabChange,
  assetsSlot,
  blocksHref,
  eventType,
}: StudioScenesPanelProps) {
  const { t } = useLocale();
  const customSeed = t("istudio.custom_section");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState("Custom section");

  const allowedTabs = hubTabsForEventType(eventType);
  const tabLabels = hubTabLabelsForEventType(eventType);
  const usedTabs = new Set(
    scenes.filter((s) => s.tabId !== "custom").map((s) => s.tabId as HubTabId)
  );
  const addable = allowedTabs.filter((tab) => !usedTabs.has(tab));

  function addHubSection(tab: HubTabId) {
    onScenesChange([
      ...scenes,
      {
        id: `scene-${tab}-${Date.now().toString(36)}`,
        tabId: tab,
        title: tabLabels[tab] ?? HUB_TAB_LABELS[tab] ?? tab,
        visible: true,
      },
    ]);
  }

  function onDragStart(index: number) {
    setDragIndex(index);
  }

  function onDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    onScenesChange(reorderScenes(scenes, dragIndex, index));
    setDragIndex(index);
  }

  function onDragEnd() {
    setDragIndex(null);
  }

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-r border-slate-200/80 bg-white">
      <div className="flex border-b border-slate-100">
        <button
          type="button"
          onClick={() => onLeftTabChange("scenes")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-semibold",
            leftTab === "scenes"
              ? "border-b-2 border-[#0B8A83] text-[#0B8A83]"
              : "text-slate-500 hover:text-slate-800"
          )}
        >
          <Layers className="h-3.5 w-3.5" />
          {t("istudio.scenes")}
        </button>
        <button
          type="button"
          onClick={() => onLeftTabChange("assets")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-semibold",
            leftTab === "assets"
              ? "border-b-2 border-[#0B8A83] text-[#0B8A83]"
              : "text-slate-500 hover:text-slate-800"
          )}
        >
          <Images className="h-3.5 w-3.5" />
          {t("istudio.assets")}
        </button>
      </div>

      {leftTab === "scenes" ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <p className="mb-2 text-[11px] leading-relaxed text-slate-500">{t("istudio.scenes_lede")}</p>
          <ul className="space-y-1">
            {scenes.map((scene, index) => {
              const active = selectedSceneId === scene.id;
              const isHero = scene.tabId === "invitation";
              return (
                <li key={scene.id}>
                  <div
                    draggable
                    onDragStart={() => onDragStart(index)}
                    onDragOver={(e) => onDragOver(e, index)}
                    onDragEnd={onDragEnd}
                    className={cn(
                      "group flex items-center gap-1 rounded-lg border px-1.5 py-1.5 transition-colors",
                      active
                        ? "border-[#0B8A83]/40 bg-[#0B8A83]/5"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50",
                      !scene.visible && "opacity-55",
                      dragIndex === index && "border-[#D4A63A]/50 bg-[#D4A63A]/10"
                    )}
                  >
                    <span
                      className="cursor-grab touch-none p-1 text-slate-300 active:cursor-grabbing group-hover:text-slate-500"
                      aria-hidden
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left text-sm font-medium text-slate-800"
                      onClick={() => onSelectScene(scene.id)}
                    >
                      {renameId === scene.id ? (
                        <Input
                          autoFocus
                          className="h-7 text-sm"
                          value={scene.title}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            onScenesChange(
                              scenes.map((s) =>
                                s.id === scene.id ? { ...s, title: e.target.value } : s
                              )
                            );
                          }}
                          onBlur={() => setRenameId(null)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") setRenameId(null);
                          }}
                        />
                      ) : (
                        <span className="block truncate">
                          {localizeStudioSceneTitle(scene.title, t)}
                          {scene.tabId === "custom" && (
                            <span className="ml-1 text-[10px] font-normal text-slate-400">
                              {t("istudio.custom_badge")}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        onClick={() => setRenameId(scene.id)}
                        aria-label={t("istudio.rename_scene")}
                        title={t("istudio.rename")}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        onClick={() => onScenesChange(duplicateScene(scenes, scene.id))}
                        aria-label={t("istudio.duplicate_scene")}
                        title={t("istudio.duplicate")}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                        onClick={() =>
                          onScenesChange(toggleSceneVisibility(scenes, scene.id))
                        }
                        aria-label={scene.visible ? t("istudio.hide_section") : t("istudio.show_section")}
                        disabled={isHero}
                        title={isHero ? t("istudio.hero_stays") : scene.visible ? t("istudio.hide") : t("istudio.show")}
                      >
                        {scene.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {addable.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t("istudio.add_section")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {addable.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => addHubSection(tab)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#0B8A83] hover:text-[#0B8A83]"
                  >
                    <Plus className="h-3 w-3" />
                    {localizeHubTabLabel(tabLabels[tab] ?? HUB_TAB_LABELS[tab], t)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t("istudio.custom_section")}
            </p>
            <Input
              value={customTitle === "Custom section" ? customSeed : customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={t("istudio.section_title_ph")}
              className="h-8 text-sm"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => {
                const stored =
                  customTitle.trim() && customTitle !== "Custom section" && customTitle !== customSeed
                    ? customTitle.trim()
                    : "Custom section";
                onScenesChange(addCustomScene(scenes, stored));
                setCustomTitle("Custom section");
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("istudio.add_custom")}
            </Button>
          </div>

          {blocksHref && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-medium text-slate-700">{t("istudio.section_content")}</p>
              <p className="mt-1 text-[11px] text-slate-500">{t("istudio.section_content_lede")}</p>
              <Button asChild size="sm" variant="outline" className="mt-2 w-full">
                <a href={blocksHref}>{t("istudio.open_sections")}</a>
              </Button>
            </div>
          )}

          <div className="mt-auto pt-4">
            <p className="text-[10px] text-slate-400">{t("istudio.canvas_phase")}</p>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">{assetsSlot}</div>
      )}
    </aside>
  );
}
