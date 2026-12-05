import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import {
  createPublicProfileReturnToken,
  DEFAULT_PRIVACY_CONSENT_PREFERENCES,
  verifyPublicProfileReturnToken,
  type PublicProfileReturnIntent,
} from "@/lib/ecosystem/identity-contracts";
import { getDigitalCardBySlug } from "@/services/digital-business-card/digital-business-card.service";
import { resolveCeleYouPublicHandle } from "@/services/digital-business-card/username.service";
import { resolveCeleYouPublicShare } from "@/lib/digital-business-card/access";
import { getCeleCardLifecyclePolicy } from "@/services/digital-business-card/lifecycle-policy.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ACTIONS = new Set<PublicProfileReturnIntent["action"]>([
  "message",
  "connect",
  "request_info",
]);

function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

async function resolvePublicProfileMessagingEligibility(rawHandle: string) {
  const clean = rawHandle.trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}$/.test(clean)) {
    return { eligible: false as const, status: 400, reason: "Invalid profile handle." };
  }

  let slug: string | null = null;
  let canonicalHandle = clean;
  const resolved = await resolveCeleYouPublicHandle(clean);
  if (resolved.kind === "card") {
    slug = resolved.slug;
    canonicalHandle = resolved.username || clean;
  } else if (resolved.kind === "alias") {
    const target = await resolveCeleYouPublicHandle(resolved.redirectTo);
    if (target.kind === "card") {
      slug = target.slug;
      canonicalHandle = target.username || resolved.redirectTo;
    }
  }

  const card = slug ? await getDigitalCardBySlug(slug) : await getDigitalCardBySlug(clean);
  if (!card || card.deletedAt) {
    return { eligible: false as const, status: 404, reason: "Profile not found." };
  }

  const policy = await getCeleCardLifecyclePolicy();
  const share = resolveCeleYouPublicShare({ card, channel: "profile", policy });
  if (share.presentation !== "live") {
    return { eligible: false as const, status: 404, reason: "Profile is not publicly active." };
  }

  let allowPublicProfileMessage = DEFAULT_PRIVACY_CONSENT_PREFERENCES.allowPublicProfileMessage;
  let messagingPolicy: string = DEFAULT_PRIVACY_CONSENT_PREFERENCES.messagingPolicy;

  try {
    if ("userEcosystemPrivacySetting" in prisma && prisma.userEcosystemPrivacySetting) {
      const privacy = await prisma.userEcosystemPrivacySetting.findUnique({
        where: { userId: card.userId },
      });
      if (privacy) {
        allowPublicProfileMessage = privacy.allowPublicProfileMessage;
        messagingPolicy = privacy.messagingPolicy;
      }
    }
  } catch {
    // Fallback to safe defaults if migration not yet applied in local dev process
  }

  if (!allowPublicProfileMessage || messagingPolicy === "NOBODY") {
    return {
      eligible: false as const,
      status: 403,
      reason: "This CeleYou profile does not accept public CeleMe messages.",
    };
  }

  return {
    eligible: true as const,
    canonicalHandle,
    displayName: card.displayName,
    messagingPolicy,
    mode: messagingPolicy === "EVERYONE" ? ("direct" as const) : ("message_request" as const),
  };
}

/**
 * GET /api/v2/celeme/profile-action
 * - `?verify=<token>`: verifies an expiring HMAC return-flow token for an authenticated user
 *   and returns safe public recipient display metadata (never exposing email, phone, balances, or locations).
 * - `?handle=<handle>&action=message`: initiates a privacy-enforced CeleMe launch or
 *   preserves intent through `/login` via an expiring HMAC return token.
 */
export async function GET(req: NextRequest) {
  const verifyToken = req.nextUrl.searchParams.get("verify");
  if (verifyToken) {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const verified = verifyPublicProfileReturnToken(verifyToken);
    if (!verified.valid) {
      return NextResponse.json({ valid: false, reason: verified.reason }, { status: 400 });
    }
    const check = await resolvePublicProfileMessagingEligibility(verified.intent.recipientUsername);
    if (!check.eligible) {
      return NextResponse.json({ valid: false, reason: check.reason }, { status: check.status });
    }
    return NextResponse.json({
      valid: true,
      recipientHandle: check.canonicalHandle,
      recipientDisplayName: check.displayName,
      action: verified.intent.action,
      mode: check.mode,
      messagingPolicy: check.messagingPolicy,
    });
  }

  const ip = clientIp(req);
  const rl = await rateLimit(`celeme-profile-action:${ip}`, 30, 60);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const handle = req.nextUrl.searchParams.get("handle") ?? "";
  const rawAction = (req.nextUrl.searchParams.get("action") ?? "message") as PublicProfileReturnIntent["action"];
  if (!ALLOWED_ACTIONS.has(rawAction)) {
    return NextResponse.json({ error: "Unsupported profile action" }, { status: 400 });
  }

  const check = await resolvePublicProfileMessagingEligibility(handle);
  if (!check.eligible) {
    return NextResponse.json({ error: check.reason }, { status: check.status });
  }

  const returnToken = createPublicProfileReturnToken(
    { recipientUsername: check.canonicalHandle, action: rawAction },
    600
  );
  const celeMePath = `/dashboard/messages?celemeReturn=${encodeURIComponent(returnToken)}`;

  const session = await getSession();
  if (!session?.user?.id) {
    const loginUrl = new URL(`/login?callbackUrl=${encodeURIComponent(celeMePath)}`, req.url);
    return NextResponse.redirect(loginUrl, 307);
  }

  return NextResponse.redirect(new URL(celeMePath, req.url), 307);
}
