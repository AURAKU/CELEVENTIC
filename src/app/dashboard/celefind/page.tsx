import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CeleFindRecoveryPanel } from "@/components/ecosystem/celefind-recovery-panel";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import {
  CELEFIND_PRODUCT_NAME,
  celefindCopy,
  standardCardRecoveryFacts,
} from "@/lib/ecosystem/celefind";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { createPrismaCeleFindRecoveryRepository } from "@/services/celefind/recovery.repository";
import { listCeleFindRecovery } from "@/services/celefind/recovery.service";

export const dynamic = "force-dynamic";

/**
 * CeleFind dashboard. Shows capability facts for a standard passive card.
 * It does not read a device location or mark a tracking network as available.
 */
export default async function CeleFindPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celefind")}`);
  }

  const { locale } = await getSafeServerI18nState();
  const preview = isEcosystemFeatureEnabled("celefindPreview");
  const facts = standardCardRecoveryFacts();
  const recovery = await listCeleFindRecovery(
    session.user.id,
    createPrismaCeleFindRecoveryRepository()
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0369A1]">Accessory recovery</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{CELEFIND_PRODUCT_NAME}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("intro", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy(preview ? "previewOn" : "previewOff", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("standardCard", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("lostMode", locale)}
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-slate-800 dark:text-slate-100">
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">NFC: {facts.passiveNfc}</li>
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">QR: {facts.qrRecovery}</li>
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">GPS: {facts.gps}</li>
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">Bluetooth: {facts.bleNearbyDiscovery}</li>
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">Find My: {facts.appleFindMy}</li>
          <li className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">Find Hub: {facts.googleFindHub}</li>
        </ul>
      </header>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {celefindCopy("cardsHeading", locale)}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{celefindCopy("noLocation", locale)}</p>
        {recovery.cards.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{celefindCopy("noCards", locale)}</p>
        ) : (
          <div className="mt-3">
            <CeleFindRecoveryPanel
              cards={recovery.cards}
              labels={{
                notMissing: celefindCopy("notMissing", locale),
                markedMissing: celefindCopy("markedMissing", locale),
                markedRecovered: celefindCopy("markedRecovered", locale),
                markMissing: celefindCopy("markMissing", locale),
                markRecovered: celefindCopy("markRecovered", locale),
                unnamedCard: celefindCopy("unnamedCard", locale),
                saveFailed: celefindCopy("saveFailed", locale),
                noLocation: celefindCopy("noLocation", locale),
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
