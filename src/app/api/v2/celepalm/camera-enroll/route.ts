import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  descriptorPassesEnrollmentQuality,
  VISIBLE_PALM_DESCRIPTOR_VERSION,
} from "@/lib/celepalm/camera-descriptor";
import { isCelePalmCameraCredentialStorageEnabled } from "@/lib/celepalm/camera-credentials";
import { findActiveConsent, getCelePalmConsentStore } from "@/lib/celepalm/consent-store";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";
import { verifyCelePalmEnrollmentStepUp } from "@/services/celepalm/enrollment-step-up.service";
import {
  enrollCameraVisiblePalmCredential,
  replaceCameraVisiblePalmCredential,
} from "@/services/celepalm/camera-enrollment.service";
import { celepalmCopy, celepalmLocaleFromAcceptLanguage } from "@/lib/celepalm/copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const descriptorSchema = z.object({
  version: z.literal(VISIBLE_PALM_DESCRIPTOR_VERSION),
  palmSide: z.enum(["LEFT", "RIGHT"]),
  width: z.number().int().min(8).max(4096),
  height: z.number().int().min(8).max(4096),
  meanLuma: z.number(),
  sharpness: z.number(),
  centerFill: z.number(),
  histogram: z.array(z.number()).min(8).max(32),
  capturedAtIso: z.string().max(40),
});

const bodySchema = z.object({
  palmSide: z.enum(["LEFT", "RIGHT"]),
  password: z.string().min(1).max(200).optional(),
  pin: z.string().regex(/^\d{4,6}$/).optional(),
  samples: z.array(descriptorSchema).min(1).max(4),
  replace: z.boolean().optional(),
});

export async function POST(req: Request) {
  const locale = celepalmLocaleFromAcceptLanguage(req.headers.get("accept-language"));
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`celepalm:camera-enroll:${session.user.id}`, 12, 3600);
  if (!limited.success) {
    return NextResponse.json(
      { success: false, error: celepalmCopy("rateLimited", locale), code: "RATE_LIMITED" },
      { status: 429 }
    );
  }

  if (!isCelePalmCameraCredentialStorageEnabled()) {
    return NextResponse.json(
      {
        success: false,
        error: celepalmCopy("cameraEnrollDisabled", locale),
        templatesStored: false,
        authorizesPayments: false,
      },
      { status: 503 }
    );
  }

  const raw = await req.json().catch(() => null);
  const claims = refuseCelePalmClientClaims(raw);
  if (!claims.ok) {
    return NextResponse.json(
      { error: claims.code, matched: false, templatesStored: false, authorizesPayments: false },
      { status: 400 }
    );
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid camera enrollment payload." }, { status: 400 });
  }

  const userId = session.user.id;
  const stepUp = await verifyCelePalmEnrollmentStepUp({
    userId,
    password: parsed.data.password,
    pin: parsed.data.pin,
  });
  if (!stepUp.ok) {
    return NextResponse.json({ error: stepUp.reason, templatesStored: false }, { status: 400 });
  }
  if (!findActiveConsent(getCelePalmConsentStore(), userId)) {
    return NextResponse.json({ error: "CONSENT_REQUIRED", templatesStored: false }, { status: 400 });
  }

  for (const sample of parsed.data.samples) {
    if (sample.palmSide !== parsed.data.palmSide) {
      return NextResponse.json({ error: "PALM_SIDE_MISMATCH", templatesStored: false }, { status: 400 });
    }
    const q = descriptorPassesEnrollmentQuality(sample);
    if (!q.ok) {
      return NextResponse.json(
        { error: q.reason ?? "CAPTURE_QUALITY_LOW", templatesStored: false },
        { status: 400 }
      );
    }
  }

  try {
    const enrollFn = parsed.data.replace
      ? replaceCameraVisiblePalmCredential
      : enrollCameraVisiblePalmCredential;
    const result = await enrollFn({
      userId,
      palmSide: parsed.data.palmSide,
      descriptors: parsed.data.samples,
    });
    return NextResponse.json({
      success: true,
      data: {
        ...result,
        honestNote: celepalmCopy("cameraEnrollSuccessNote", locale),
        matched: false,
        authorizesPayments: false,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Camera enrollment failed",
        templatesStored: false,
      },
      { status: 400 }
    );
  }
}