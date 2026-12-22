"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, MapPin, Store } from "lucide-react";
import { lockRevealScroll } from "@/lib/experience-engine/reveal-runtime";
import {
  fashionHouseLogoSrc,
  resolveFashionFlyerCard,
  resolveFashionVisionStore,
  type FashionLookbookItem,
  type FashionNavDestination,
  type LuxuryFashionHouseConfig,
} from "@/lib/experience/luxury-fashion";
import { FashionDressIcon } from "./fashion-dress-icon";
import { FashionVisionStore } from "./fashion-vision-store";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./luxury-fashion-flagship.module.css";

const PORTALS: Array<{
  id: FashionNavDestination;
  labelKey: string;
  Icon: typeof Store;
}> = [
  { id: "store-preview", labelKey: "invite.fashion_portal_store", Icon: Store },
  { id: "collection", labelKey: "invite.fashion_portal_collection", Icon: FashionDressIcon },
  { id: "event-details", labelKey: "invite.fashion_portal_details", Icon: CalendarDays },
  { id: "location", labelKey: "invite.fashion_portal_location", Icon: MapPin },
];

export function FashionBoutiqueExperience({
  house,
  looks,
  open,
  available,
  onClose,
  onSelect,
}: {
  house: LuxuryFashionHouseConfig;
  looks?: FashionLookbookItem[];
  open: boolean;
  available?: FashionNavDestination[];
  onClose: () => void;
  onSelect: (id: FashionNavDestination) => void;
}) {
  const { t } = useLocale();
  const [mounted, setMounted] = useState(false);
  const cardSrc = useMemo(() => resolveFashionFlyerCard(house), [house]);
  const visionOpen = resolveFashionVisionStore(house);
  const logoSrc = useMemo(() => fashionHouseLogoSrc(house), [house]);
  const visionLooks = useMemo(() => {
    const clothing = (house.lookbookItems ?? []).filter(
      (item) => item.type === "image" && Boolean(item.url) && !/\.(mp4|webm|mov)(\?|$)/i.test(item.url)
    );
    const source = clothing.length ? clothing : looks ?? [];
    return source.filter(
      (item) => item.type === "image" && Boolean(item.url) && !/\.(mp4|webm|mov)(\?|$)/i.test(item.url)
    );
  }, [house.lookbookItems, looks]);

  useEffect(() => {
    setMounted(true);
  }, []);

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
    };
  }, [onClose, open]);

  if (!open || !mounted) return null;

  const node = (
    <div
      className={styles.boutique}
      role="dialog"
      aria-modal="true"
      aria-label={t("invite.fashion_boutique_label", { house: house.houseName })}
      data-testid="fashion-boutique-experience"
      data-vision={visionOpen ? "true" : "false"}
    >
      <button type="button" className={styles.boutiqueClose} onClick={onClose} data-testid="fashion-boutique-close">
        {t("common.close")}
      </button>
      <div className={styles.boutiqueCorridor} aria-hidden>
        <span className={styles.boutiqueRail} />
        <span className={styles.boutiqueDepth} />
      </div>
      <div className={styles.boutiqueInner}>
        <p className={styles.kicker}>{house.houseName}</p>
        <h2 className={styles.heading}>{house.portalWelcome || t("invite.fashion_step_inside")}</h2>
        <div className={styles.boutiqueStage}>
          {visionOpen ? (
            <FashionVisionStore
              houseName={house.houseName}
              logoSrc={logoSrc}
              kicker={house.visionStoreKicker || t("invite.fashion_vision_kicker")}
              title={house.visionStoreTitle || t("invite.fashion_vision_title")}
              line={house.visionStoreLine || t("invite.fashion_vision_line")}
              deliveryLine={house.visionStoreDeliveryLine || t("invite.fashion_nationwide")}
              soonLabel={house.visionStoreSoonLabel || t("invite.fashion_opening_soon")}
              looks={visionLooks}
            />
          ) : null}
          {cardSrc ? (
            <figure className={styles.boutiqueCard} data-testid="fashion-boutique-invitation">
              <div className={styles.boutiqueCardStage}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cardSrc} alt={t("invite.fashion_invitation_card")} />
                <span className={styles.boutiqueCardSheen} aria-hidden />
              </div>
            </figure>
          ) : null}
        </div>
        {visionOpen ? null : <p className={styles.lede}>{t("invite.fashion_corridor")}</p>}
        <div className={styles.boutiqueGrid}>
          {PORTALS.filter((portal) => !available || available.includes(portal.id)).map(({ id, labelKey, Icon }) => (
            <button
              key={id}
              type="button"
              className={styles.boutiqueDoor}
              onClick={() => {
                onSelect(id);
                onClose();
              }}
            >
              <Icon size={18} strokeWidth={1.25} aria-hidden />
              {t(labelKey)}
            </button>
          ))}
        </div>
        <button type="button" className={styles.cta} onClick={onClose}>
          {t("invite.fashion_return")}
        </button>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
