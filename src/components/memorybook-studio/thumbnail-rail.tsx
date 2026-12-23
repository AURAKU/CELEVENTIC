"use client";

import { useState, type ReactNode } from "react";
import { PageThumb } from "@/components/memorybook-reader/page-surface";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { duplicatePage, removePage, reorderPages, sortedPages, type MemoryBookDocument, type PageType } from "@/lib/memorybook-templates";
import { PAGE_TYPES } from "@/lib/memorybook-templates/types";
import { cn } from "@/lib/utils";

export function ThumbnailRail({
  doc,
  selectedPageId,
  onSelect,
  onApply,
  onAdd,
}: {
  doc: MemoryBookDocument;
  selectedPageId: string | null;
  onSelect: (id: string) => void;
  onApply: (recipe: (doc: MemoryBookDocument) => MemoryBookDocument) => void;
  onAdd: (pageType: PageType) => void;
}) {
  const copy = useMemorybookCopy();
  const pages = sortedPages(doc);
  const [armed, setArmed] = useState<string | null>(null);
  const selected = pages.findIndex((page) => page.id === selectedPageId);

  return (
    <aside className="flex gap-2 overflow-auto border-slate-300 bg-[#f7f4ef] p-2 lg:w-64 lg:flex-col lg:border-r" aria-label={copy("studio.pages")}>
      <label className="shrink-0 text-xs">
        <span className="sr-only">{copy("studio.addPage")}</span>
        <select
          className="min-h-10 w-full border border-slate-300 bg-white px-2"
          value=""
          onChange={(event) => {
            const pageType = event.target.value as PageType;
            if (pageType) onAdd(pageType);
          }}
        >
          <option value="">{copy("studio.addPage")}</option>
          {PAGE_TYPES.map((pageType) => (
            <option key={pageType} value={pageType}>
              {copy(`page.${pageType}`)}
            </option>
          ))}
        </select>
      </label>
      {pages.map((page, index) => (
        <div
          key={page.id}
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData("text/plain", page.id);
            event.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const dragged = event.dataTransfer.getData("text/plain");
            if (dragged) onApply((current) => reorderPages(current, dragged, page.id));
          }}
          className={cn("shrink-0 border p-1", page.id === selectedPageId ? "border-slate-900" : "border-transparent")}
        >
          <button type="button" className="block" aria-current={page.id === selectedPageId} onClick={() => onSelect(page.id)} aria-label={copy(`page.${page.pageType}`)}>
            <PageThumb doc={doc} page={page} width={84} />
          </button>
          <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">{copy(`page.${page.pageType}`)}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <RailButton
              label={copy("studio.moveUp")}
              disabled={index === 0}
              onClick={() => {
                const previous = pages[index - 1];
                if (previous) onApply((current) => reorderPages(current, page.id, previous.id));
              }}
            >
              ↑
            </RailButton>
            <RailButton
              label={copy("studio.moveDown")}
              disabled={index === pages.length - 1}
              onClick={() => {
                const next = pages[index + 1];
                if (next) onApply((current) => reorderPages(current, page.id, next.id));
              }}
            >
              ↓
            </RailButton>
            <RailButton label={copy("studio.duplicate")} onClick={() => onApply((current) => duplicatePage(current, page.id))}>
              2×
            </RailButton>
            <RailButton
              label={armed === page.id ? copy("studio.confirmDelete") : copy("studio.delete")}
              onClick={() => {
                if (armed !== page.id) {
                  setArmed(page.id);
                  return;
                }
                setArmed(null);
                onApply((current) => removePage(current, page.id));
                const neighbor = pages[index - 1] ?? pages[index + 1];
                if (neighbor && page.id === selectedPageId) onSelect(neighbor.id);
              }}
            >
              ×
            </RailButton>
          </div>
        </div>
      ))}
      <span className="sr-only">{selected >= 0 ? copy("studio.pages") : ""}</span>
    </aside>
  );
}

function RailButton({
  label,
  children,
  disabled,
  onClick,
}: {
  label: string;
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="min-h-8 min-w-8 border border-slate-300 bg-white px-1 text-xs disabled:opacity-40">
      {children}
    </button>
  );
}
