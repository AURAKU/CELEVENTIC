import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { isEcosystemQrToken } from "@/lib/ecosystem/qr-namespaces";
import {
  payQrContinueHref,
  payQrHttpsPath,
  type PayQrLandingKind,
  payQrLandingSpec,
} from "@/lib/ecosystem/pay-qr-landing";
import { celepayCopy } from "@/lib/fintech/celepay-wallet";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";

export async function PayQrLanding({
  kind,
  token,
}: {
  kind: PayQrLandingKind;
  token: string;
}) {
  const { locale } = await getSafeServerI18nState();
  const spec = payQrLandingSpec(kind);
  const httpsPath = payQrHttpsPath(kind, token);

  if (!httpsPath || !isEcosystemQrToken(token)) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">{celepayCopy("receiveQrInvalid", locale)}</h1>
        <p className="mt-2 text-sm text-slate-700">{celepayCopy("receiveQrInvalidBody", locale)}</p>
        <Link className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-[#0B8A83]" href="/">
          {celepayCopy("receiveQrHome", locale)}
        </Link>
      </main>
    );
  }

  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(httpsPath)}`);
  }

  const continueHref = payQrContinueHref(kind, token) ?? "/dashboard/celepay";

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">CelePay</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{celepayCopy(spec.titleKey, locale)}</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">{celepayCopy("receiveQrBody", locale)}</p>
      <Link
        href={continueHref}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white"
      >
        {celepayCopy("receiveQrContinue", locale)}
      </Link>
    </main>
  );
}
