"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { EVENT_TYPES } from "@/lib/constants";
import { localizeEventTypeLabel } from "@/lib/guest-search/guest-ops-i18n";
import {
  isPublicEventOverflowType,
  publicEventOverflowTypes,
  publicEventPrimaryTypes,
} from "@/lib/discovery/public-event-type-filter";
import { useLocale } from "@/components/i18n/locale-provider";

export function discoverFilterChipClass(active: boolean) {
  return `inline-flex min-h-10 shrink-0 snap-start items-center rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83]/45 focus-visible:ring-offset-2 ${
    active
      ? "bg-[#0B8A83] text-white shadow-[0_6px_16px_rgba(11,138,131,0.28)]"
      : "border border-[#0B8A83]/20 bg-white text-[#0f2744] hover:border-[#0B8A83]/50 hover:bg-[#ecfdf9]"
  }`;
}

type PublicEventTypeFilterProps = {
  value: string;
  onChange: (type: string) => void;
};

export function PublicEventTypeFilter({ value, onChange }: PublicEventTypeFilterProps) {
  const { t } = useLocale();
  const groupId = useId();
  const moreMenuId = `${groupId}-more`;
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [fade, setFade] = useState({ left: false, right: false });

  const primaryTypes = useMemo(() => publicEventPrimaryTypes(), []);
  const overflowTypes = useMemo(() => publicEventOverflowTypes(), []);
  const overflowSelected = isPublicEventOverflowType(value);
  const selectedOverflow = overflowTypes.find((item) => item.value === value) ?? null;

  const labelFor = (typeValue: string, fallback: string) => localizeEventTypeLabel(typeValue, fallback, t);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;

    const updateFade = () => {
      const max = node.scrollWidth - node.clientWidth;
      setFade({
        left: node.scrollLeft > 4,
        right: max - node.scrollLeft > 4,
      });
    };

    updateFade();
    node.addEventListener("scroll", updateFade, { passive: true });
    const observer = new ResizeObserver(updateFade);
    observer.observe(node);
    window.addEventListener("resize", updateFade);
    return () => {
      node.removeEventListener("scroll", updateFade);
      observer.disconnect();
      window.removeEventListener("resize", updateFade);
    };
  }, [value, moreOpen]);

  useEffect(() => {
    if (!selectedOverflow) return;
    const chip = scrollerRef.current?.querySelector<HTMLElement>(`[data-type-value="${selectedOverflow.value}"]`);
    chip?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [value, selectedOverflow]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  function selectType(next: string) {
    onChange(next);
    setMoreOpen(false);
  }

  function onRadioKeyDown(event: KeyboardEvent<HTMLButtonElement>, radios: HTMLButtonElement[]) {
    const index = radios.indexOf(event.currentTarget);
    if (index < 0) return;
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % radios.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + radios.length) % radios.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = radios.length - 1;
    else return;
    event.preventDefault();
    const next = radios[nextIndex];
    next?.focus();
    const nextValue = next?.dataset.typeValue ?? "";
    selectType(nextValue);
  }

  function renderRadio(typeValue: string, label: string, radiosFrom: "compact" | "desktop" | "more") {
    const checked = value === typeValue;
    return (
      <button
        key={`${radiosFrom}-${typeValue || "all"}`}
        type="button"
        role="radio"
        aria-checked={checked}
        data-type-value={typeValue}
        tabIndex={checked ? 0 : -1}
        className={discoverFilterChipClass(checked)}
        onClick={() => selectType(typeValue)}
        onKeyDown={(event) => {
          const scope = event.currentTarget.closest("[data-type-radio-scope]");
          const radios = scope
            ? Array.from(scope.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
            : [event.currentTarget];
          onRadioKeyDown(event, radios);
        }}
      >
        {label}
      </button>
    );
  }

  const fadeMask =
    fade.left || fade.right
      ? `linear-gradient(to right, ${fade.left ? "transparent" : "#000"} 0, #000 1.1rem, #000 calc(100% - 1.1rem), ${
          fade.right ? "transparent" : "#000"
        } 100%)`
      : undefined;

  return (
    <div ref={rootRef} className="relative mb-6">
      <div
        role="radiogroup"
        aria-label={t("discover.type_filter")}
        className="md:hidden"
        data-type-radio-scope="compact"
      >
        <div className="flex items-center gap-2">
          <div
            ref={scrollerRef}
            className="flex min-w-0 flex-1 snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={fadeMask ? { maskImage: fadeMask, WebkitMaskImage: fadeMask } : undefined}
          >
            {renderRadio("", t("discover.all_events"), "compact")}
            {primaryTypes.map((type) => renderRadio(type.value, labelFor(type.value, type.label), "compact"))}
            {selectedOverflow
              ? renderRadio(selectedOverflow.value, labelFor(selectedOverflow.value, selectedOverflow.label), "compact")
              : null}
          </div>
          <button
            ref={moreButtonRef}
            type="button"
            className={`${discoverFilterChipClass(false)} gap-1 ${
              moreOpen || overflowSelected ? "border-[#0B8A83]/55 bg-[#ecfdf9]" : ""
            }`}
            aria-expanded={moreOpen}
            aria-controls={moreMenuId}
            aria-haspopup="listbox"
            aria-label={t("discover.more_types_aria")}
            onClick={() => setMoreOpen((open) => !open)}
          >
            {t("discover.more_types")}
            <ChevronDown className={`h-4 w-4 transition ${moreOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
        {moreOpen ? (
          <div
            id={moreMenuId}
            role="listbox"
            aria-label={t("discover.more_types_aria")}
            className="absolute left-0 right-0 z-20 mt-2 rounded-2xl border border-[#0B8A83]/15 bg-white p-3 shadow-[0_16px_40px_rgba(15,23,42,0.12)]"
          >
            <div className="flex flex-wrap gap-2" data-type-radio-scope="more">
              {overflowTypes.map((type) => {
                const selected = value === type.value;
                return (
                  <button
                    key={type.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={discoverFilterChipClass(selected)}
                    onClick={() => selectType(type.value)}
                  >
                    {labelFor(type.value, type.label)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div
        role="radiogroup"
        aria-label={t("discover.type_filter")}
        className="hidden flex-wrap gap-2 md:flex"
        data-type-radio-scope="desktop"
      >
        {renderRadio("", t("discover.all_events"), "desktop")}
        {EVENT_TYPES.map((type) => renderRadio(type.value, labelFor(type.value, type.label), "desktop"))}
      </div>
    </div>
  );
}
