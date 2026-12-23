"use client";

import { PageFrame } from "./page-frame";
import { MotifGlyph } from "./motif-glyph";
import { EntranceReveal } from "@/components/motion/entrance-reveal";
import { RsvpBlock } from "./blocks/rsvp-block";
import { resolveDeceasedName } from "@/lib/invite-blueprints/funeral-invitation-copy";
import type { InvitePageProps } from "@/lib/invite-blueprints/blueprint-types";
import { useLocale } from "@/components/i18n/locale-provider";

export function RsvpPage({ context, page }: InvitePageProps) {
  const { t } = useLocale();
  const isFuneral = context.category === "funeral";
  const deceasedName = isFuneral ? resolveDeceasedName(context.event) : null;

  return (
    <PageFrame pageId={page.id} label={page.label} altSurface>
      {isFuneral ? (
        <div className="inv-memorial-panel w-full">
          <EntranceReveal>
            <div className="inv-memorial-panel-header">
              <MotifGlyph glyphId={context.theme.motif.placements.coverTop} size={40} />
              <p className="inv-eyebrow">{t("invite.rsvp_attendance")}</p>
              <h2 className="inv-heading">{t("invite.rsvp_join_family")}</h2>
              <p className="inv-body inv-muted inv-memorial-lead">
                {t("invite.rsvp_presence_comfort", { name: "\u0001" })
                  .split("\u0001")
                  .flatMap((part, index) =>
                    index === 0
                      ? [part]
                      : [<span key="name" className="inv-memorial-name">{deceasedName}</span>, part]
                  )}
              </p>
            </div>
          </EntranceReveal>
          {context.invitation.message && (
            <EntranceReveal delay={0.08}>
              <blockquote className="inv-memorial-quote">{context.invitation.message}</blockquote>
            </EntranceReveal>
          )}
          <EntranceReveal delay={0.14} className="w-full">
            <RsvpBlock context={context} />
          </EntranceReveal>
        </div>
      ) : (
        <>
          <EntranceReveal>
            <p className="inv-eyebrow">{t("invite.rsvp_kicker")}</p>
            <h2 className="inv-heading">{t("invite.rsvp_celebrate")}</h2>
          </EntranceReveal>
          {context.invitation.message && (
            <EntranceReveal delay={0.08}>
              <p className="inv-body inv-muted">{context.invitation.message}</p>
            </EntranceReveal>
          )}
          <EntranceReveal delay={0.14} className="w-full">
            <RsvpBlock context={context} />
          </EntranceReveal>
        </>
      )}
    </PageFrame>
  );
}
