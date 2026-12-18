import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import {
  completeCelePalmEnrollment,
  consumeCelePalmChallenge,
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
]);

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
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
