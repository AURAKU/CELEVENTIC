"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";
import styles from "./shower-moments.module.css";

type Tone = "light" | "dark";

/** Anticipation ribbon — unique to shower family (not chip-row controls). */
export function Experience3AnticipationRibbon({
  tone,
  line,
}: {
  tone: Tone;
  line: string;
}) {
  const { t } = useLocale();
  return (
    <p className={[styles.ribbon, tone === "dark" ? styles.ribbonDark : ""].join(" ")}>{localizeIx3Default(line, t)}</p>
  );
}

/** Soft story panel for emotional shower storytelling. */
export function Experience3ShowerStory({
  tone,
  eyebrow,
  title,
  body,
}: {
  tone: Tone;
  eyebrow: string;
  title: string;
  body: string;
}) {
  const { t } = useLocale();
  const resolvedTitle = localizeIx3Default(title, t);
  return (
    <section
      className={[styles.story, tone === "dark" ? styles.storyDark : ""].join(" ")}
      aria-label={resolvedTitle}
    >
      <p className={styles.storyEyebrow}>{localizeIx3Default(eyebrow, t)}</p>
      <h2 className={styles.storyTitle}>{resolvedTitle}</h2>
      <p className={styles.storyBody}>{localizeIx3Default(body, t)}</p>
    </section>
  );
}

/** Gift guidance — only rendered when host configures gift details. */
export function Experience3GiftWhisper({
  tone,
  detail,
}: {
  tone: Tone;
  detail: string;
}) {
  const { t } = useLocale();
  return (
    <aside
      className={[styles.gift, tone === "dark" ? styles.giftDark : ""].join(" ")}
      aria-label={t("invite.ix3_gift_aria")}
    >
      <p className={styles.giftLabel}>{t("invite.ix3_gift_note")}</p>
      <p className={styles.giftBody}>{localizeIx3Default(detail, t)}</p>
    </aside>
  );
}
