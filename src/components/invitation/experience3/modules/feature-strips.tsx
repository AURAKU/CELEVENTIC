"use client";

import type { CSSProperties, ReactNode } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { localizeIx3Heading } from "@/lib/invitation/ix3-heading-i18n";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";

type Tone = "light" | "dark" | "solemn";

const toneColors = (tone: Tone) =>
  tone === "dark"
    ? { fg: "#f5f5f4", muted: "#a8a29e", line: "rgba(245,245,244,0.18)", chip: "rgba(245,245,244,0.08)" }
    : tone === "solemn"
      ? { fg: "#292524", muted: "#6b645e", line: "rgba(87,83,78,0.22)", chip: "rgba(87,83,78,0.06)" }
      : { fg: "#1c1917", muted: "#6b645e", line: "rgba(28,25,23,0.12)", chip: "rgba(28,25,23,0.04)" };

export function Experience3OrnamentRule({
  tone = "light",
  mark = "✦",
}: {
  tone?: Tone;
  mark?: string;
}) {
  const c = toneColors(tone);
  return (
    <div
      aria-hidden
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.75rem",
        color: c.muted,
      }}
    >
      <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${c.line})` }} />
      <span style={{ fontSize: "0.7rem", letterSpacing: "0.35em" }}>{mark}</span>
      <span style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${c.line}, transparent)` }} />
    </div>
  );
}

export function Experience3ChipRow({
  chips,
  tone = "light",
}: {
  chips: string[];
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  if (!chips.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }} aria-label={localizeIx3Default("Highlights", t)}>
      {chips.map((chip) => (
        <span
          key={chip}
          style={{
            border: `1px solid ${c.line}`,
            background: c.chip,
            color: c.fg,
            borderRadius: 999,
            padding: "0.4rem 0.85rem",
            fontSize: "0.68rem",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          {localizeIx3Default(chip, t)}
        </span>
      ))}
    </div>
  );
}

export function Experience3TicketStub({
  title,
  subtitle,
  meta,
  tone = "dark",
}: {
  title: string;
  subtitle: string;
  meta: string;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  return (
    <div
      style={{
        border: `1px dashed ${c.line}`,
        borderRadius: "1rem",
        padding: "1.2rem 1.2rem",
        background: `linear-gradient(135deg, ${c.chip}, transparent)`,
        display: "grid",
        gap: "0.55rem",
      }}
      aria-label={localizeIx3Default("Admission stub", t)}
    >
      <p style={{ margin: 0, fontSize: "0.65rem", letterSpacing: "0.28em", textTransform: "uppercase", color: c.muted }}>
        {localizeIx3Default("Admit one", t)}
      </p>
      <p style={{ margin: 0, fontSize: "1.2rem", color: c.fg, letterSpacing: "0.04em", fontWeight: 600 }}>{title}</p>
      <p style={{ margin: 0, fontSize: "0.85rem", color: c.muted }}>{localizeIx3Default(subtitle, t)}</p>
      <p style={{ margin: 0, fontSize: "0.75rem", color: c.fg }}>{meta}</p>
    </div>
  );
}

export function Experience3AgendaTable({
  rows,
  tone = "dark",
  heading = "Programme",
}: {
  rows: Array<{ time: string; item: string }>;
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Heading(heading, "invite.ix3_programme", t);
  const c = toneColors(tone);
  if (!rows.length) return null;
  return (
    <section aria-label={resolvedHeading}>
      <p
        style={{
          margin: "0 0 0.85rem",
          fontSize: "0.65rem",
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {resolvedHeading}
      </p>
      <div style={{ display: "grid", gap: "0.65rem" }}>
        {rows.map((row) => (
          <div
            key={`${row.time}-${row.item}`}
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(5.5rem, 6.5rem) 1fr",
              gap: "0.75rem",
              borderTop: `1px solid ${c.line}`,
              paddingTop: "0.7rem",
            }}
          >
            <span style={{ color: c.muted, fontSize: "0.78rem", letterSpacing: "0.08em" }}>{localizeIx3Default(row.time, t)}</span>
            <span style={{ color: c.fg, fontSize: "0.95rem" }}>{localizeIx3Default(row.item, t)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Experience3SoftCard({
  title,
  children,
  tone = "light",
}: {
  title: string;
  children: ReactNode;
  tone?: Tone;
}) {
  const c = toneColors(tone);
  return (
    <section
      style={{
        borderRadius: "1.5rem",
        border: `1px solid ${c.line}`,
        background: c.chip,
        padding: "1.2rem 1.25rem",
      }}
      aria-label={title}
    >
      <p
        style={{
          margin: "0 0 0.55rem",
          fontSize: "0.65rem",
          letterSpacing: "0.24em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {title}
      </p>
      <div style={{ color: c.fg, fontSize: "1.02rem", lineHeight: 1.7 }}>{children}</div>
    </section>
  );
}

export function Experience3DiplomaFrame({
  title,
  lede,
  tone = "light",
}: {
  title: string;
  lede: string;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  const frame: CSSProperties = {
    border: `2px solid ${c.line}`,
    boxShadow: `inset 0 0 0 1px ${c.line}`,
    borderRadius: "0.35rem",
    padding: "1.55rem 1.25rem",
    textAlign: "center",
    background: c.chip,
  };
  return (
    <section style={frame} aria-label={localizeIx3Default("Commencement citation", t)}>
      <p style={{ margin: 0, fontSize: "0.62rem", letterSpacing: "0.32em", textTransform: "uppercase", color: c.muted }}>
        {localizeIx3Default("With academic distinction", t)}
      </p>
      <p style={{ margin: "0.75rem 0 0.4rem", fontSize: "1.45rem", color: c.fg, fontFamily: "Georgia, serif" }}>
        {title}
      </p>
      <p style={{ margin: 0, fontSize: "0.95rem", color: c.muted, lineHeight: 1.65 }}>{localizeIx3Default(lede, t)}</p>
    </section>
  );
}

export function Experience3CoupleCard({
  name1,
  name2,
  tone = "light",
}: {
  name1: string;
  name2?: string | null;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  return (
    <section
      aria-label={localizeIx3Default("Couple", t)}
      style={{
        textAlign: "center",
        display: "grid",
        gap: "0.55rem",
        padding: "0.35rem 0 0.15rem",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.65rem", letterSpacing: "0.32em", textTransform: "uppercase", color: c.muted }}>
        {localizeIx3Default("The couple", t)}
      </p>
      <p style={{ margin: 0, fontSize: "1.55rem", color: c.fg, fontFamily: "Georgia, serif", fontStyle: "italic" }}>
        {name2 ? `${name1} & ${name2}` : name1}
      </p>
    </section>
  );
}

export function Experience3VenuePanel({
  venue,
  landmark,
  dressCode,
  tone = "light",
  heading,
}: {
  venue?: string | null;
  landmark?: string | null;
  dressCode?: string | null;
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Heading(heading, "invite.ix3_where", t);
  const c = toneColors(tone);
  const place = [venue, landmark].filter(Boolean).join(" · ");
  if (!place && !dressCode) return null;
  return (
    <section
      aria-label={resolvedHeading}
      style={{
        display: "grid",
        gap: "0.85rem",
        borderTop: `1px solid ${c.line}`,
        borderBottom: `1px solid ${c.line}`,
        padding: "1.1rem 0",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.65rem", letterSpacing: "0.28em", textTransform: "uppercase", color: c.muted }}>
        {resolvedHeading}
      </p>
      {place ? <p style={{ margin: 0, color: c.fg, fontSize: "1.05rem", lineHeight: 1.5 }}>{place}</p> : null}
      {dressCode ? (
        <p style={{ margin: 0, color: c.muted, fontSize: "0.92rem" }}>
          {t("invite.dress_code")} · {dressCode}
        </p>
      ) : null}
    </section>
  );
}

export function Experience3LineupList({
  items,
  tone = "dark",
  heading = "Line-up",
}: {
  items: string[];
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Heading(heading, "invite.ix3_lineup", t);
  const c = toneColors(tone);
  if (!items.length) return null;
  return (
    <section aria-label={resolvedHeading}>
      <p
        style={{
          margin: "0 0 0.85rem",
          fontSize: "0.65rem",
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {resolvedHeading}
      </p>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.55rem" }}>
        {items.map((item, index) => (
          <li
            key={item}
            style={{
              display: "grid",
              gridTemplateColumns: "2.2rem 1fr",
              gap: "0.65rem",
              alignItems: "baseline",
              borderTop: index === 0 ? "none" : `1px solid ${c.line}`,
              paddingTop: index === 0 ? 0 : "0.55rem",
            }}
          >
            <span style={{ color: c.muted, fontSize: "0.72rem", letterSpacing: "0.12em" }}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <span style={{ color: c.fg, fontSize: "1.05rem", letterSpacing: "0.04em" }}>{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Heritage — ceremonial seal before RSVP storytelling. */
export function Experience3BlessingSeal({
  mark = "AK",
  lede = "Two families · one ceremony",
  tone = "light",
}: {
  mark?: string;
  lede?: string;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const resolvedLede =
    lede === "Two families · one ceremony" ? t("invite.ix3_families_lede") : localizeIx3Default(lede, t);
  const c = toneColors(tone);
  return (
    <section
      aria-label={t("invite.ix3_blessing_aria")}
      data-testid="ix3-blessing-seal"
      style={{
        display: "grid",
        justifyItems: "center",
        gap: "0.65rem",
        textAlign: "center",
        padding: "1.15rem 0.75rem",
        border: `1px solid ${c.line}`,
        boxShadow: `inset 0 0 0 6px ${c.chip}`,
      }}
    >
      <p
        style={{
          margin: 0,
          width: "3.4rem",
          height: "3.4rem",
          borderRadius: "999px",
          display: "grid",
          placeItems: "center",
          border: `1px solid ${c.line}`,
          letterSpacing: "0.12em",
          fontFamily: "Georgia, 'Times New Roman', serif",
          color: c.fg,
        }}
      >
        {mark}
      </p>
      <p style={{ margin: 0, color: c.muted, fontSize: "0.78rem", letterSpacing: "0.18em", textTransform: "uppercase" }}>
        {resolvedLede}
      </p>
    </section>
  );
}

/** Birthday — expressive toast beats. */
export function Experience3ToastList({
  items,
  tone = "dark",
  heading = "Tonight's toasts",
}: {
  items: string[];
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Heading(heading, "invite.ix3_toasts", t);
  const c = toneColors(tone);
  if (!items.length) return null;
  return (
    <section aria-label={resolvedHeading} data-testid="ix3-toast-list">
      <p
        style={{
          margin: "0 0 0.75rem",
          fontSize: "0.65rem",
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {resolvedHeading}
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.55rem" }}>
        {items.map((item) => (
          <li
            key={item}
            style={{
              display: "grid",
              gridTemplateColumns: "1.1rem 1fr",
              gap: "0.55rem",
              color: c.fg,
              fontSize: "0.98rem",
              lineHeight: 1.45,
            }}
          >
            <span aria-hidden style={{ color: c.muted }}>
              ✦
            </span>
            <span>{localizeIx3Default(item, t)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Corporate gala — formal place-card identity. */
export function Experience3PlaceCard({
  guestLabel = "Guest of honour",
  eventLabel,
  tone = "dark",
}: {
  guestLabel?: string;
  eventLabel: string;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  return (
    <section
      aria-label={localizeIx3Default("Place card", t)}
      data-testid="ix3-place-card"
      style={{
        display: "grid",
        gap: "0.55rem",
        justifyItems: "center",
        textAlign: "center",
        padding: "1.25rem 1rem",
        borderTop: `1px solid ${c.line}`,
        borderBottom: `1px solid ${c.line}`,
      }}
    >
      <p style={{ margin: 0, fontSize: "0.62rem", letterSpacing: "0.36em", textTransform: "uppercase", color: c.muted }}>
        {localizeIx3Default(guestLabel, t)}
      </p>
      <p
        style={{
          margin: 0,
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: "1.15rem",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: c.fg,
          maxWidth: "22ch",
        }}
      >
        {eventLabel}
      </p>
    </section>
  );
}

/** Heritage — ceremonial chapter beats (libation → blessing → feast). */
export function Experience3CeremonyChapters({
  chapters,
  tone = "light",
  heading = "Ceremony chapters",
}: {
  chapters: Array<{ title: string; detail: string }>;
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Default(heading, t);
  const c = toneColors(tone);
  if (!chapters.length) return null;
  return (
    <section aria-label={resolvedHeading} data-testid="ix3-ceremony-chapters">
      <p
        style={{
          margin: "0 0 0.85rem",
          fontSize: "0.65rem",
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {resolvedHeading}
      </p>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.85rem" }}>
        {chapters.map((chapter, index) => (
          <li
            key={chapter.title}
            style={{
              display: "grid",
              gridTemplateColumns: "2rem 1fr",
              gap: "0.75rem",
              borderTop: index === 0 ? "none" : `1px solid ${c.line}`,
              paddingTop: index === 0 ? 0 : "0.85rem",
            }}
          >
            <span style={{ color: c.muted, fontSize: "0.72rem", letterSpacing: "0.08em" }}>
              {String(index + 1).padStart(2, "0")}
            </span>
            <span>
              <span
                style={{
                  display: "block",
                  color: c.fg,
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontSize: "1.05rem",
                  marginBottom: "0.25rem",
                }}
              >
                {localizeIx3Default(chapter.title, t)}
              </span>
              <span style={{ color: c.muted, fontSize: "0.9rem", lineHeight: 1.5 }}>{localizeIx3Default(chapter.detail, t)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Graduation — milestone achievements strip. */
export function Experience3AchievementStrip({
  items,
  tone = "light",
  heading = "The journey sealed",
}: {
  items: string[];
  tone?: Tone;
  heading?: string;
}) {
  const { t } = useLocale();
  const resolvedHeading = localizeIx3Default(heading, t);
  const c = toneColors(tone);
  if (!items.length) return null;
  return (
    <section aria-label={resolvedHeading} data-testid="ix3-achievement-strip">
      <p
        style={{
          margin: "0 0 0.75rem",
          fontSize: "0.65rem",
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: c.muted,
        }}
      >
        {resolvedHeading}
      </p>
      <div style={{ display: "grid", gap: "0.55rem" }}>
        {items.map((item) => (
          <p
            key={item}
            style={{
              margin: 0,
              padding: "0.75rem 0.9rem",
              border: `1px solid ${c.line}`,
              background: c.chip,
              color: c.fg,
              fontSize: "0.95rem",
              lineHeight: 1.45,
            }}
          >
            {localizeIx3Default(item, t)}
          </p>
        ))}
      </div>
    </section>
  );
}

/** Concert — doors / stage cue strip. */
export function Experience3StageCue({
  doors,
  stage,
  tone = "dark",
}: {
  doors: string;
  stage: string;
  tone?: Tone;
}) {
  const { t } = useLocale();
  const c = toneColors(tone);
  return (
    <section
      aria-label={localizeIx3Default("Stage cues", t)}
      data-testid="ix3-stage-cue"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "0.75rem",
      }}
    >
      {[
        { label: "Doors", value: doors },
        { label: "Stage", value: stage },
      ].map((row) => (
        <div
          key={row.label}
          style={{
            border: `1px solid ${c.line}`,
            borderRadius: "0.85rem",
            padding: "0.85rem 0.9rem",
            background: c.chip,
          }}
        >
          <p style={{ margin: 0, fontSize: "0.62rem", letterSpacing: "0.28em", textTransform: "uppercase", color: c.muted }}>
            {localizeIx3Default(row.label, t)}
          </p>
          <p style={{ margin: "0.4rem 0 0", color: c.fg, fontSize: "0.92rem", lineHeight: 1.4 }}>{row.value}</p>
        </div>
      ))}
    </section>
  );
}

