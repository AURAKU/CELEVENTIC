"use client";

import { useEffect, useState } from "react";
import type { FashionLookbookItem } from "@/lib/experience/luxury-fashion";
import { localizeFashionLookCaption } from "@/lib/experience/luxury-fashion/fashion-house-i18n";
import { lockRevealScroll } from "@/lib/experience-engine/reveal-runtime";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./luxury-fashion-flagship.module.css";

export function FashionStoreBrowse({
  items,
  onOpen,
}: {
  items: FashionLookbookItem[];
  onOpen?: () => void;
}) {
  const { t } = useLocale();
  const [focus, setFocus] = useState<FashionLookbookItem | null>(null);

  useEffect(() => {
    if (!focus) return;
    const unlock = lockRevealScroll();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setFocus(null);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [focus]);

  if (!items.length) {
    return (
      <div className={styles.placeholder} data-testid="fashion-store-browse-empty">
        <p>{t("invite.fashion_store_stills_empty")}</p>
      </div>
    );
  }

  return (
    <div data-testid="fashion-store-browse">
      <div className={styles.storeStrip}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.storeStill}
            onClick={() => {
              setFocus(item);
              onOpen?.();
            }}
          >
            {item.type === "video" ? (
              <video src={item.url} poster={item.posterUrl ?? undefined} muted playsInline preload="metadata" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt={item.caption ? localizeFashionLookCaption(item.caption, t) : t("invite.fashion_store_still")} loading="lazy" />
            )}
            <span>{item.caption}</span>
          </button>
        ))}
      </div>
      {focus ? (
        <div className={styles.focus} role="dialog" aria-modal="true" aria-label={focus.caption ? localizeFashionLookCaption(focus.caption, t) : t("invite.fashion_store_preview")}>
          <button type="button" className={styles.focusClose} onClick={() => setFocus(null)}>
            {t("common.close")}
          </button>
          {focus.type === "video" ? (
            <video src={focus.url} poster={focus.posterUrl ?? undefined} controls playsInline />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={focus.url} alt={focus.caption ? localizeFashionLookCaption(focus.caption, t) : t("invite.fashion_store_still")} />
          )}
        </div>
      ) : null}
    </div>
  );
}
