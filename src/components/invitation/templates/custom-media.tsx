"use client";

import Image from "next/image";
import type { InvitationRenderProps } from "@/types/invitation-design";
import { parseCoupleNames } from "@/lib/invitation-templates";
import { GoldFrame, FloralCorner } from "../shared/invitation-ornaments";
import { HeroMedia } from "../shared/hero-media";
import { InvitationRsvpPanel } from "../shared/invitation-rsvp-panel";
import { InvitationActions } from "../shared/invitation-actions";
import { useLocale } from "@/components/i18n/locale-provider";
import { useInvitationDateParts } from "@/lib/invitation/use-invitation-date-parts";
import { localizeIx3Default } from "@/lib/invitation/ix3-default-i18n";

export function CustomMediaTemplate({ invitation, event, design, guestId, guestName, qrDataUrl, entryPass, partyAllowance, initialRsvpStatus, initialAttendingCount }: InvitationRenderProps) {
  const { t } = useLocale();
  const { name1, name2 } = parseCoupleNames(event.title, event.hostName);
  const date = useInvitationDateParts(event.startDateRaw ?? event.startDate);
  const { colors } = design;
  const hasVideoBg = design.media?.some((m) => m.type === "video" && m.role === "background");
  const pdfAsset = design.media?.find((m) => m.type === "pdf");
  const showCardQr = Boolean(qrDataUrl) && !entryPass;

  return (
    <div className="min-h-app-viewport relative" style={{ backgroundColor: colors.background }}>
      {hasVideoBg && (
        <div className="fixed inset-0 z-0">
          <HeroMedia media={design.media?.filter((m) => m.role === "background")} animation="none" className="h-full w-full" overlay />
        </div>
      )}
      <div className="relative z-10 flex items-center justify-center min-h-app-viewport p-4 sm:p-8">
        <div className="w-full max-w-lg inv-fade-in">
          <FloralCorner className="absolute -top-3 -left-3 z-20 opacity-50" />
          <FloralCorner className="absolute -top-3 -right-3 z-20 scale-x-[-1] opacity-50" />
          <div className="bg-white/95 backdrop-blur-sm shadow-2xl overflow-hidden rounded-sm">
            <GoldFrame />
            {!hasVideoBg && (
              <HeroMedia
                coverImageUrl={event.coverImageUrl}
                media={design.media}
                animation={design.animation ?? "ken-burns"}
                className="h-64 sm:h-72"
              />
            )}
            <div className="px-8 py-10 text-center space-y-4 inv-text-on-light" style={{ color: colors.text }}>
              <p className="text-xs tracking-[0.25em] uppercase inv-muted-on-light">{localizeIx3Default(design.introText, t)}</p>
              <h1 className="font-[family-name:var(--font-great-vibes)] text-4xl sm:text-5xl" style={{ color: colors.primary }}>
                {name2 ? `${name1} & ${name2}` : name1}
              </h1>
              {invitation.message && (
                <p className="text-sm italic inv-caption-on-light font-[family-name:var(--font-cormorant)] leading-relaxed">{invitation.message}</p>
              )}
              <div className="py-2">
                <p className="font-[family-name:var(--font-playfair)] text-lg tracking-wider">{date.formatted}</p>
                {(event.venueName || event.landmark) && (
                  <p className="text-sm mt-2 inv-caption-on-light">{event.venueName}{event.landmark ? `, ${event.landmark}` : ""}</p>
                )}
              </div>
              {pdfAsset && (
                <p className="text-xs text-brand-600">{t("invite.custom_sample")}</p>
              )}
              {showCardQr && qrDataUrl && <Image src={qrDataUrl} alt={t("invite.qr_code_alt")} width={110} height={110} className="mx-auto rounded"  unoptimized />}
              <InvitationRsvpPanel invitationId={invitation.id} uniqueLink={invitation.uniqueLink} guestId={guestId} guestName={guestName} partyAllowance={partyAllowance} initialRsvpStatus={initialRsvpStatus} initialAttendingCount={initialAttendingCount} accentColor={colors.primary} />
              <InvitationActions event={event} pdfUrl={pdfAsset?.url} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
