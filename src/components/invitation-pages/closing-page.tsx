"use client";

import { PageFrame } from "./page-frame";
import { MotifGlyph } from "./motif-glyph";
import { EntranceReveal } from "@/components/motion/entrance-reveal";
import { CountdownBlock } from "./blocks/countdown-block";
import { ViralFooterBlock } from "./blocks/viral-footer-block";
import type { InvitePageProps } from "@/lib/invite-blueprints/blueprint-types";
import { resolveThankYouFontStack } from "@/lib/invitation-theme/fonts";
import { useLocale } from "@/components/i18n/locale-provider";

/** Page 10, thank-you + countdown + the always-on viral footer. */
export function ClosingPage({ context, page }: InvitePageProps) {
  const { theme, category, design } = context;
  const { t } = useLocale();
  const isFuneral = category === "funeral";
  const thankYou =
    design.experience?.thankYouMessage ??
    (isFuneral ? t("invite.close_funeral_thanks") : t("invite.close_celebrate"));
  const thankYouFont = resolveThankYouFontStack(
    design.experience?.thankYouFontFamily
  );

  return (
    <PageFrame pageId={page.id} label={page.label} altSurface>
      {isFuneral ? (
        <div className="inv-memorial-panel inv-closing-panel w-full">
          <EntranceReveal>
            <MotifGlyph glyphId={theme.motif.placements.coverTop} size={44} />
            <p className="inv-script">{t("invite.close_gratitude")}</p>
            <h2 className="inv-heading inv-memorial-title">{t("invite.close_thank_present")}</h2>
          </EntranceReveal>
          <EntranceReveal delay={0.08}>
            <p
              className="inv-body whitespace-pre-line inv-memorial-tribute"
              style={{ fontFamily: thankYouFont, borderLeft: "none", textAlign: "center" }}
            >
              {thankYou}
            </p>
          </EntranceReveal>
          <EntranceReveal delay={0.14} className="w-full inv-closing-countdown">
            <CountdownBlock context={context} />
          </EntranceReveal>
          <div className="inv-divider">
            <MotifGlyph glyphId={theme.motif.placements.divider} size={32} />
          </div>
          <EntranceReveal delay={0.2} className="w-full">
            <ViralFooterBlock context={context} />
          </EntranceReveal>
        </div>
      ) : (
        <>
          <EntranceReveal>
            <MotifGlyph glyphId={theme.motif.placements.coverTop} size={48} />
            <p className="inv-script">{t("invite.close_thank_you")}</p>
          </EntranceReveal>
          <EntranceReveal delay={0.08}>
            <p
              className="inv-body whitespace-pre-line"
              style={{ fontFamily: thankYouFont }}
            >
              {thankYou}
            </p>
          </EntranceReveal>
          <EntranceReveal delay={0.14} className="w-full inv-closing-countdown">
            <CountdownBlock context={context} />
          </EntranceReveal>
          <div className="inv-divider">
            <MotifGlyph glyphId={theme.motif.placements.divider} size={36} />
          </div>
          <EntranceReveal delay={0.2}>
            <ViralFooterBlock context={context} />
          </EntranceReveal>
        </>
      )}
    </PageFrame>
  );
}
