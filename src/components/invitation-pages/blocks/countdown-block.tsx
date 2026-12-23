"use client";

import { useCountdown } from "@/hooks/use-countdown";
import type { PageRenderContext } from "@/lib/invite-blueprints/blueprint-types";
import { useLocale } from "@/components/i18n/locale-provider";

/** Live countdown, token-styled. Solemn label for funerals. */
export function CountdownBlock({ context }: { context: PageRenderContext }) {
  const { t } = useLocale();
  const targetIso = context.event.startDateRaw;
  const isFuneral = context.category === "funeral";
  const { d, h, m, s, begun } = useCountdown(targetIso ?? "");

  if (!targetIso) return null;

  if (begun) {
    return (
      <p className="inv-script">
        {isFuneral ? t("invite.paged_service_underway") : t("invite.paged_celebration_begun")}
      </p>
    );
  }

  const units = [
    { value: d, label: t("invite.paged_days") },
    { value: h, label: t("invite.paged_hours") },
    { value: m, label: t("invite.paged_min") },
    { value: s, label: t("invite.paged_sec") },
  ];

  return (
    <div className="w-full">
      <p className="inv-eyebrow" style={{ marginBottom: "0.6rem" }}>
        {isFuneral ? t("invite.paged_until_service") : t("invite.paged_until_celebration")}
      </p>
      <div className="inv-countdown" suppressHydrationWarning>
        {units.map((u) => (
          <div key={u.label} className="inv-countdown-unit">
            <span className="inv-countdown-value" suppressHydrationWarning>
              {String(u.value).padStart(2, "0")}
            </span>
            <span className="inv-countdown-label">{u.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
