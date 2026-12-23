"use client";

import { PageFrame } from "./page-frame";
import { MotifGlyph } from "./motif-glyph";
import { EntranceReveal } from "@/components/motion/entrance-reveal";
import { GuestWishesCard } from "@/components/guest-portal/guest-wishes-card";
import { MemorialCandle } from "./memorial-candle";
import { resolveDeceasedName } from "@/lib/invite-blueprints/funeral-invitation-copy";
import type { InvitePageProps } from "@/lib/invite-blueprints/blueprint-types";
import { useLocale } from "@/components/i18n/locale-provider";

/** Condolences / Guest wishes. Sits directly above the closing page. */
export function GuestWishesPage({ context, page }: InvitePageProps) {
  const { t } = useLocale();
  const isFuneral = context.category === "funeral";
  const deceasedName = isFuneral ? resolveDeceasedName(context.event) : null;
  const accent =
    context.theme.color.accent ??
    context.design.colors?.accent ??
    "var(--inv-accent)";

  return (
    <PageFrame pageId={page.id} label={page.label} altSurface>
      {isFuneral ? (
        <div className="inv-memorial-panel w-full">
          <EntranceReveal>
            <div className="inv-memorial-panel-header inv-memorial-panel-header--candles">
              <MemorialCandle side="left" delayMs={280} />
              <div className="inv-memorial-panel-header-copy">
                <MotifGlyph glyphId={context.theme.motif.placements.coverTop} size={40} />
                <p className="inv-eyebrow">{t("invite.wishes_condolences")}</p>
                <h2 className="inv-heading">{t("invite.wishes_lasting_word")}</h2>
                <p className="inv-body inv-muted inv-memorial-lead">
                  {t("invite.wishes_comfort_family", { name: "\u0001" })
                    .split("\u0001")
                    .flatMap((part, index) =>
                      index === 0
                        ? [part]
                        : [<span key="name" className="inv-memorial-name">{deceasedName}</span>, part]
                    )}
                </p>
              </div>
              <MemorialCandle side="right" delayMs={620} />
            </div>
          </EntranceReveal>
          <EntranceReveal delay={0.1} className="w-full">
            <GuestWishesCard
              eventId={context.eventId}
              invitationId={context.invitation.id}
              guestId={context.guestId}
              guestName={context.guestName}
              inviteLink={context.invitation.uniqueLink}
              accentColor={accent}
              memoryVaultEnabled={context.memoryVaultEnabled}
              variant="dark"
              tone="memorial"
              hideHeader
              suppressMemoryHint
            />
          </EntranceReveal>
        </div>
      ) : (
        <>
          <EntranceReveal>
            <p className="inv-eyebrow">{t("invite.wishes_blessings")}</p>
            <h2 className="inv-heading">{t("invite.wishes_guest_title")}</h2>
            <p className="inv-body inv-muted">{t("invite.wishes_share_couple")}</p>
          </EntranceReveal>
          <EntranceReveal delay={0.1} className="w-full">
            <GuestWishesCard
              eventId={context.eventId}
              invitationId={context.invitation.id}
              guestId={context.guestId}
              guestName={context.guestName}
              inviteLink={context.invitation.uniqueLink}
              accentColor={accent}
              memoryVaultEnabled={context.memoryVaultEnabled}
              variant="light"
              tone="celebration"
              hideHeader
              suppressMemoryHint
            />
          </EntranceReveal>
        </>
      )}
    </PageFrame>
  );
}
