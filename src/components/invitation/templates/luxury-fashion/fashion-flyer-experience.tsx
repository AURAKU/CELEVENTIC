"use client";

import { useEffect } from "react";
import { forceUnlockRevealScroll, lockRevealScroll } from "@/lib/experience-engine/reveal-runtime";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./luxury-fashion-flagship.module.css";

export function FashionFlyerExperience({
  houseName,
  flyerUrl,
  open,
  onClose,
}: {
  houseName: string;
  flyerUrl: string;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLocale();
  useEffect(() => {
    if (!open) return;
    const unlock = lockRevealScroll();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
      forceUnlockRevealScroll();
    };
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className={styles.flyerExperience}
      role="dialog"
      aria-modal="true"
      aria-label={t("invite.fashion_flyer_label", { house: houseName })}
      data-testid="fashion-flyer-experience"
    >
      <button
        type="button"
        className={styles.flyerClose}
        onClick={onClose}
        data-testid="fashion-flyer-close"
      >
        {t("common.close")}
      </button>
      <div className={styles.flyerSilk} aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.flyerPhoto} src={flyerUrl} alt={t("invite.fashion_flyer_alt", { house: houseName })} />
    </div>
  );
}
