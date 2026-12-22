"use client";

import { useEffect, useMemo, useState } from "react";
import type { FashionLookbookItem } from "@/lib/experience/luxury-fashion";
import { localizeFashionLookCaption } from "@/lib/experience/luxury-fashion/fashion-house-i18n";
import { lockRevealScroll } from "@/lib/experience-engine/reveal-runtime";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./luxury-fashion-flagship.module.css";

const PAGE_SIZE = 6;

export function EditorialLookbook({
  title,
  items,
  active = true,
  onOpen,
}: {
  title: string;
  items: FashionLookbookItem[];
  active?: boolean;
  onOpen?: () => void;
}) {
  const { t } = useLocale();
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [focus, setFocus] = useState<FashionLookbookItem | null>(null);
  const slice = useMemo(() => items.slice(0, visible), [items, visible]);

  useEffect(() => {
    if (active) return;
    setFocus(null);
  }, [active]);

  useEffect(() => {
    if (!focus) return;
    const unlock = lockRevealScroll();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setFocus(null);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [focus]);

  if (!items.length) {
    return (
      <div className={styles.placeholder} data-testid="fashion-lookbook-empty">
        <p>{t("invite.fashion_lookbook_empty")}</p>
      </div>
    );
  }

  return (
    <div data-testid="fashion-lookbook">
      <div className={styles.lookbook} data-testid="fashion-collection-shop">
        {slice.map((item) => {
          const name = localizeFashionLookCaption(item.caption, t);
          const line = item.collectionName || title;
          return (
            <button
              key={item.id}
              type="button"
              className={styles.look}
              data-testid={`fashion-look-${item.id}`}
              aria-label={t("invite.fashion_view_look", { name })}
              onClick={() => {
                setFocus(item);
                onOpen?.();
              }}
            >
              <figure>
                <span className={styles.lookFrame}>
                  {item.type === "video" ? (
                    <video
                      src={item.url}
                      poster={item.posterUrl ?? undefined}
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.url} alt={name} loading="lazy" />
                  )}
                </span>
                <figcaption>
                  <span className={styles.lookEyebrow}>{line}</span>
                  <strong className={styles.lookName}>{name}</strong>
                </figcaption>
              </figure>
            </button>
          );
        })}
      </div>
      {visible < items.length ? (
        <button
          type="button"
          className={styles.cta}
          style={{ marginTop: "1rem" }}
          onClick={() => setVisible((n) => n + PAGE_SIZE)}
        >
          {t("invite.fashion_view_more")}
        </button>
      ) : null}
      {focus ? (
        <div
          className={styles.focus}
          role="dialog"
          aria-modal="true"
          aria-label={localizeFashionLookCaption(focus.caption, t) || title}
          data-testid="fashion-look-lightbox"
          onClick={() => setFocus(null)}
        >
          <button type="button" className={styles.focusClose} onClick={() => setFocus(null)}>
            {t("common.close")}
          </button>
          {focus.type === "video" ? (
            <video
              src={focus.url}
              poster={focus.posterUrl ?? undefined}
              controls
              autoPlay
              playsInline
              onClick={(event) => event.stopPropagation()}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={focus.url} alt={localizeFashionLookCaption(focus.caption, t) || title} onClick={(event) => event.stopPropagation()} />
          )}
        </div>
      ) : null}
    </div>
  );
}
