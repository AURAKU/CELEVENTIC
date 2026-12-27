import { redirect } from "next/navigation";
import { qrRoutingService } from "@/services/qr/qr-routing.service";
import { Logo } from "@/components/layout/logo";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export default async function QrScanPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token.trim().toLowerCase() === "scan") {
    redirect("/dashboard/scan");
  }
  const result = await qrRoutingService.resolveScan(token);

  if (result.action === "redirect" && result.url) {
    redirect(result.url);
  }

  const { locale, messages } = await getSafeServerI18nState();
  const t = (key: string) => resolveTranslation(key, locale, messages[locale] ?? messages.en);
  const expired = result.action === "expired";

  return (
    <div className="min-h-app-viewport flex items-center justify-center bg-[#FAF8F4] px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardContent className="p-10 text-center space-y-4">
          <Logo className="justify-center mx-auto" size="lg" />
          <h1 className="font-display text-xl font-bold text-[#0F172A]">
            {expired ? t("qr.expired_title") : t("qr.invalid_title")}
          </h1>
          <p className="text-sm text-slate-500">
            {expired ? t("qr.expired_reason") : t("qr.invalid_reason")}
          </p>
          <Link href="/" className="text-sm text-[#0B8A83] hover:underline">
            {t("qr.visit_home")}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
