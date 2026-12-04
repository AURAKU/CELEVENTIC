import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { DigitalCardPublicView } from "@/components/digital-business-card/digital-card-public-view";
import {
  DEMO_CARD_SLUG,
  getDemoCardBySlug,
  isDemoCardSlug,
} from "@/lib/digital-business-card/demo-card";
import { resolveCeleYouPublicShare, toGuestPublicPayload } from "@/lib/digital-business-card/access";
import { celeCardGrantCookieName } from "@/lib/digital-business-card/privacy";
import {
  buildCeleCardShareMetadata,
  celeCardPageOgPath,
  CELECARD_PLATE_SHARE_GEN,
  digitalCardOgImagePath,
  isCeleYouUnfurlRequest,
  withheldCeleCardMetadata,
} from "@/lib/digital-business-card/share";
import { getCeleCardLifecyclePolicy } from "@/services/digital-business-card/lifecycle-policy.service";
import { recordCeleCardLifecycleEvent } from "@/services/digital-business-card/digital-business-card.service";
import { celeYouGuestOrigin, getServerAppUrl } from "@/lib/app-url";
import {
  getDigitalCardBySlug,
  recordDigitalCardGuestOpen,
} from "@/services/digital-business-card/digital-business-card.service";
import { resolveCeleCardGrant } from "@/services/digital-business-card/celecard-access.service";
import { CELECARD_DUMMY_LIVE_FALLBACK, viewerMayOpenDummyLive } from "@/lib/digital-business-card/demo-live-access";
import { celeYouGuestShareUsername } from "@/services/digital-business-card/username.service";
import { resolvePublicProfileActionsForUser } from "@/services/ecosystem/public-profile-actions.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const origin = celeYouGuestOrigin(await getServerAppUrl());
  const demo = getDemoCardBySlug(slug);
  if (demo) {
    if (demo.presentationMode === "courtesy" || !demo.isLive) {
      return withheldCeleCardMetadata();
    }
    return buildCeleCardShareMetadata({
      card: demo,
      origin,
      imagePath: digitalCardOgImagePath(demo.slug, `${CELECARD_PLATE_SHARE_GEN}-card-tile`),
    });
  }
  const card = await getDigitalCardBySlug(slug);
  if (!card || card.deletedAt) return withheldCeleCardMetadata();
  const policy = await getCeleCardLifecyclePolicy();
  const presentation = resolveCeleYouPublicShare({ card, channel: "profile", policy }).presentation;
  if (presentation === "live" || presentation === "courtesy") {
    return buildCeleCardShareMetadata({
      card,
      origin,
      imagePath: celeCardPageOgPath(card.slug, card.updatedAt),
    });
  }
  return withheldCeleCardMetadata();
}

export default async function DigitalBusinessCardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (isDemoCardSlug(slug) && slug !== DEMO_CARD_SLUG) {
    redirect(`/card/${DEMO_CARD_SLUG}`);
  }

  const demo = getDemoCardBySlug(slug);
  if (demo) {
    if (!(await viewerMayOpenDummyLive())) {
      if (await isCeleYouUnfurlRequest()) return null;
      redirect(CELECARD_DUMMY_LIVE_FALLBACK);
    }
    return <DigitalCardPublicView card={demo} origin={celeYouGuestOrigin(await getServerAppUrl())} />;
  }

  const card = await getDigitalCardBySlug(slug);
  if (!card || card.deletedAt) notFound();

  const policy = await getCeleCardLifecyclePolicy();
  const presentation = resolveCeleYouPublicShare({ card, channel: "profile", policy }).presentation;
  if (presentation === "live") {
    if (!(await isCeleYouUnfurlRequest())) {
      const session = await getSession();
      const ua = (await headers()).get("user-agent") || "";
      void recordDigitalCardGuestOpen({
        cardId: card.id,
        ownerUserId: card.userId,
        viewerUserId: session?.user?.id,
        userAgent: ua,
      }).catch(() => undefined);
    }
  } else if (presentation === "courtesy") {
    void recordCeleCardLifecycleEvent({ cardId: card.id, kind: "CourtesyPageViewed" }).catch(() => undefined);
  }

  const jar = await cookies();
  const [grant, shareUsername, publicActions] = await Promise.all([
    resolveCeleCardGrant(card.id, jar.get(celeCardGrantCookieName(card.id))?.value),
    celeYouGuestShareUsername(card),
    resolvePublicProfileActionsForUser(card.userId),
  ]);

  return (
    <DigitalCardPublicView
      card={{
        ...toGuestPublicPayload(card, grant?.itemKeys ?? [], policy),
        username: shareUsername,
      }}
      origin={celeYouGuestOrigin(await getServerAppUrl())}
      publicActions={publicActions}
    />
  );
}
