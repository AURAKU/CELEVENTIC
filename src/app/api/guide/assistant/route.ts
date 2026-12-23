import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { answerGuideQuestion } from "@/services/celeventic-guide/guide-assistant.service";
import { rateLimit } from "@/lib/rate-limit";
import { isAppLocale } from "@/lib/i18n/constants";
import { LOCALE_COOKIE_NAME, parseLocaleCookie } from "@/lib/i18n/locale-cookie";
import { guideAssistantTranslate, resolveGuideAssistantLocale } from "@/lib/celeventic-guide/guide-assistant-i18n";
import { GUIDE_SUPPORT_CONTACT } from "@/lib/celeventic-guide/support-contact";

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  const cookieLocale = parseLocaleCookie((await cookies()).get(LOCALE_COOKIE_NAME)?.value);
  const rl = await rateLimit(`guide-assistant:${ip}`, 30, 60);
  if (!rl.success) {
    const t = guideAssistantTranslate(cookieLocale);
    return NextResponse.json(
      { error: t("guide.asst_rate_limit", { phone: GUIDE_SUPPORT_CONTACT.displayPhone }) },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    const t = guideAssistantTranslate(cookieLocale);
    return NextResponse.json({ error: t("guide.asst_invalid_json") }, { status: 400 });
  }

  const message =
    typeof body === "object" && body && "message" in body
      ? String((body as { message?: unknown }).message ?? "")
      : "";
  const historyRaw =
    typeof body === "object" && body && "history" in body
      ? (body as { history?: unknown }).history
      : [];
  const history = Array.isArray(historyRaw)
    ? historyRaw
        .filter(
          (m): m is { role: "user" | "assistant"; content: string } =>
            !!m &&
            typeof m === "object" &&
            ((m as { role?: string }).role === "user" ||
              (m as { role?: string }).role === "assistant") &&
            typeof (m as { content?: unknown }).content === "string"
        )
        .slice(-8)
    : [];

  if (!message.trim()) {
    const t = guideAssistantTranslate(cookieLocale);
    return NextResponse.json({ error: t("guide.asst_message_required") }, { status: 400 });
  }

  const requestedLocale =
    typeof body === "object" && body && "locale" in body ? String((body as { locale?: unknown }).locale ?? "") : "";
  const locale = requestedLocale && isAppLocale(requestedLocale) ? requestedLocale : cookieLocale;
  const result = await answerGuideQuestion({ message, history, locale: resolveGuideAssistantLocale(locale) });
  return NextResponse.json({ success: true, data: result });
}
