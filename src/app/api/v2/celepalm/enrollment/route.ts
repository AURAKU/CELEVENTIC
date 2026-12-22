import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { evaluateCelePalmEnrollmentGate } from "@/lib/celepalm/enrollment-gate";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";
import { notificationService } from "@/services/notifications/notification.service";
import { markCelePalmSideBlocked } from "@/services/celepalm/channel-preference.service";
import { verifyCelePalmEnrollmentStepUp } from "@/services/celepalm/enrollment-step-up.service";
import {
  completeCelePalmEnrollment,
  consumeCelePalmChallenge,
  ensureCelePalmSmartphoneChannel,
  issueCelePalmChallenge,
  startCelePalmEnrollment,
} from "@/services/celepalm/lifecycle.service";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), deviceId: z.string().min(1).max(80) }),
  z.object({ action: z.literal("complete"), enrollmentId: z.string().min(1).max(80) }),
  z.object({
    action: z.literal("challenge"),
    purpose: z.string().min(1).max(80),
    transactionRef: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("consume"),
    nonce: z.string().min(8).max(80),
    transactionRef: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("mobile-start"),
    palmSide: z.enum(["LEFT", "RIGHT"]),
    password: z.string().min(1).max(200).optional(),
    pin: z.string().regex(/^\d{4,6}$/).optional(),
    userId: z.string().max(128).optional(),
  }),
]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const claims = refuseCelePalmClientClaims(raw);
  if (!claims.ok) {
    return NextResponse.json(
      { error: claims.code, matched: false, templatesStored: false, authorizesPayments: false },
      { status: 400 }
    );
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid enrollment action." }, { status: 400 });
  try {
    const userId = session.user.id;
    if (parsed.data.action === "start") {
      const enrollment = await startCelePalmEnrollment(userId, parsed.data.deviceId);
      return NextResponse.json({ success: true, data: { enrollment, templatesStored: false } });
    }
    if (parsed.data.action === "complete") {
      const result = await completeCelePalmEnrollment(userId, parsed.data.enrollmentId);
      return NextResponse.json({ success: true, data: { ...result, templatesStored: false } });
    }
    if (parsed.data.action === "challenge") {
      const challenge = await issueCelePalmChallenge({
        userId,
        purpose: parsed.data.purpose,
        transactionRef: parsed.data.transactionRef,
      });
      return NextResponse.json({ success: true, data: challenge });
    }
    if (parsed.data.action === "mobile-start") {
      if (parsed.data.userId && parsed.data.userId !== userId) {
        return NextResponse.json(
          { error: "THIRD_PARTY_ENROLLMENT_REFUSED", templatesStored: false },
          { status: 403 }
        );
      }
      const stepUp = await verifyCelePalmEnrollmentStepUp({
        userId,
        password: parsed.data.password,
        pin: parsed.data.pin,
      });
      const gate = evaluateCelePalmEnrollmentGate({
        signedInUserId: userId,
        requestedUserId: parsed.data.userId,
        consentActive: Boolean(findActiveConsent(getCelePalmConsentStore(), userId)),
        stepUpSatisfied: stepUp.ok,
      });
      if (!stepUp.ok || !gate.allowedToAttempt) {
        return NextResponse.json(
          {
            success: false,
            error: !stepUp.ok ? stepUp.reason : gate.reason,
            data: { ...gate, templatesStored: false, rawImageRetained: false },
          },
          { status: 400 }
        );
      }
      const device = await ensureCelePalmSmartphoneChannel(userId);
      const enrollment = await startCelePalmEnrollment(userId, device.id, {
        palmSide: parsed.data.palmSide,
        purpose: "CELEYOU_MOBILE_ENROLLMENT",
      });
      const completed = await completeCelePalmEnrollment(userId, enrollment.id);
      await markCelePalmSideBlocked(userId, parsed.data.palmSide);
      await notificationService
        .notify(userId, {
          title: "CelePalm enrollment refused",
          message:
            "Palm enrollment did not complete because matching is not configured. No palm image or template was stored.",
          type: "CELEPALM",
          link: "/dashboard/celeid/celepalm",
        })
        .catch(() => undefined);
      return NextResponse.json({
        success: true,
        data: {
          ...completed,
          palmSide: parsed.data.palmSide,
          templatesStored: false,
          rawImageRetained: false,
          matched: false,
        },
      });
    }
    const consumed = await consumeCelePalmChallenge({
      userId,
      nonce: parsed.data.nonce,
      transactionRef: parsed.data.transactionRef,
    });
    return NextResponse.json({ success: true, data: consumed });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Enrollment action failed" },
      { status: 400 }
    );
  }
}
