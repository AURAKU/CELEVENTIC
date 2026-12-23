"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  buildInviteSharePayload,
  copyInviteShareLink,
  tryNativeInviteShare,
} from "@/lib/invitation/invite-share";
import type { InvitationEventData } from "@/types/invitation-design";
import styles from "./luxury-fashion-flagship.module.css";

export function FashionShareScene({
  event,
  uniqueLink,
  onShare,
}: {
  event: InvitationEventData;
  uniqueLink?: string;
  onShare?: () => void;
}) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);
  const payload = buildInviteSharePayload({
    category: "wedding",
    event,
    uniqueLink,
  });

  async function share() {
    onShare?.();
    const result = await tryNativeInviteShare(payload);
    if (result === "unavailable") {
      const ok = await copyInviteShareLink(payload);
      setCopied(ok);
    }
  }

  return (
    <div data-testid="fashion-share">
      <p className={styles.kicker}>{t("invite.action_share")}</p>
      <h2 className={styles.heading}>{t("invite.fashion_share_heading")}</h2>
      <div className={styles.ctaRow}>
        <button
          type="button"
          className={`${styles.cta} ${styles.ctaSolid}`}
          onClick={() => void share()}
          data-testid="fashion-copy-link"
        >
          {copied ? t("invite.copied") : t("invite.action_share")}
        </button>
      </div>
    </div>
  );
}
