import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAppUrl } from "@/lib/app-url";
import {
  PASSWORD_RESET_PUBLIC_MESSAGE,
  PASSWORD_RESET_RATE_LIMIT_MESSAGE,
  PASSWORD_RESET_UNAVAILABLE_MESSAGE,
} from "@/lib/auth/password-reset";
import { normalizeAuthEmail } from "@/lib/auth/phone-identity";
import { requestClientIp } from "@/lib/http/client-ip";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { requestPasswordReset } from "@/services/auth/password-reset.service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  email: z.string().email().max(200),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  const ip = requestClientIp(req);
  const emailKey = normalizeAuthEmail(parsed.data.email);
  const perEmail = await rateLimitHighRisk(`password-reset:${emailKey}`, 5, 3600);
  const perIp = await rateLimitHighRisk(`password-reset-ip:${ip}`, 10, 3600);
  if (!perEmail.success || !perIp.success) {
    if (perEmail.failClosed || perIp.failClosed) {
      return NextResponse.json({ error: PASSWORD_RESET_UNAVAILABLE_MESSAGE }, { status: 503 });
    }
    return NextResponse.json({ error: PASSWORD_RESET_RATE_LIMIT_MESSAGE }, { status: 429 });
  }

  const origin = await getServerAppUrl();
  await requestPasswordReset(parsed.data.email, origin);
  return NextResponse.json({ ok: true, message: PASSWORD_RESET_PUBLIC_MESSAGE });
}
