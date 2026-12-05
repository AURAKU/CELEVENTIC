import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";

export const dynamic = "force-dynamic";

/**
 * UX-1G CelePay — honest gate. Not a fake merchant product and not a Coming Soon stub.
 * Sandbox QR may appear when sandboxPaymentQr is on; live money remains fail-closed.
 */
export default async function CelePayPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/celepay");

  const sandboxQr = isEcosystemFeatureEnabled("sandboxPaymentQr");
  const livePay = isEcosystemFeatureEnabled("liveMerchantCollections");

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-teal-700">
            <EcosystemProductIcon iconId="pay-qr" size={22} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0B8A83]">CelePay · UX-1G</p>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Payments readiness</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              CelePay is not simulated. Live collections stay closed until regulatory and Phase 10.3
              gates clear. Balances and ledgers remain on CeleWallet when sandbox infra is present.
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-950">
        <p className="font-semibold text-slate-900 dark:text-white">Current environment</p>
        <ul className="list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
          <li>
            Sandbox payment QR:{" "}
            <strong>{sandboxQr ? "enabled (namespaced QR only)" : "off"}</strong>
          </li>
          <li>
            Live CelePay QR: <strong>{livePay ? "ON — unexpected; investigate" : "fail-closed"}</strong>
          </li>
          <li>Phase 10.3 implementation: gated — no real-money operations from this page.</li>
        </ul>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <Link
            href="/dashboard/celewallet"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white"
          >
            Open CeleWallet
          </Link>
          <Link
            href="/dashboard/scan"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-100"
          >
            Open Scan
          </Link>
        </div>
      </div>
    </div>
  );
}
