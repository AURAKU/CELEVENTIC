import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { CeleFindDevicesPanel } from "@/components/ecosystem/celefind-devices-panel";
import { CeleFindRecoveryPanel } from "@/components/ecosystem/celefind-recovery-panel";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import {
  CELEFIND_PRODUCT_NAME,
  celefindCopy,
  standardCardRecoveryFacts,
} from "@/lib/ecosystem/celefind";
import { CELEFIND_DEVICE_CLASSES } from "@/lib/ecosystem/celefind-devices";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { createPrismaCeleFindDeviceRepository } from "@/services/celefind/devices.repository";
import { listCeleFindDevices } from "@/services/celefind/devices.service";
import { createPrismaCeleFindRecoveryRepository } from "@/services/celefind/recovery.repository";
import { listCeleFindRecovery } from "@/services/celefind/recovery.service";
import { CelePocketContextDock } from "@/components/celepocket/celepocket-context-dock";

export const dynamic = "force-dynamic";

/**
 * CeleFind dashboard. Shows capability facts for a standard passive card.
 * It does not read a device location or mark a tracking network as available.
 */
export default async function CeleFindPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; cardPage?: string }>;
}) {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celefind")}`);
  }
  const { page: requestedPage, cardPage } = await searchParams;

  const { locale } = await getSafeServerI18nState();
  const preview = isEcosystemFeatureEnabled("celefindPreview");
  const facts = standardCardRecoveryFacts();
  const recovery = await listCeleFindRecovery(session.user.id, createPrismaCeleFindRecoveryRepository(), {
    page: cardPage,
  });
  const devices = await listCeleFindDevices(session.user.id, createPrismaCeleFindDeviceRepository(), {
    page: requestedPage,
  });
  const deviceItems = devices.devices.map((device) => {
    const known = CELEFIND_DEVICE_CLASSES.find((item) => item.id === device.deviceClass);
    return {
      id: device.id,
      displayName: device.displayName,
      deviceClass: device.deviceClass,
      classLabel: known?.label ?? device.deviceClass,
      tracking: known?.tracking ?? "unverified",
      locationReason: device.location.reason,
    };
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0369A1]">CeleYou devices</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{CELEFIND_PRODUCT_NAME}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("intro", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy(preview ? "previewOn" : "previewOff", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("premium", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("standardCard", locale)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {celefindCopy("discovery", locale)}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          <li><a className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-3 dark:border-slate-700" href="/discover">Events</a></li>
          <li><a className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-3 dark:border-slate-700" href="/marketplace?listing=vendors">Vendors</a></li>
          <li><a className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-3 dark:border-slate-700" href="/marketplace?category=Venues">Venues</a></li>
          <li><a className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-3 dark:border-slate-700" href="/marketplace">Businesses</a></li>
        </ul>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-slate-800 dark:text-slate-100">
          {CELEFIND_DEVICE_CLASSES.map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
              {item.label}: {item.tracking}
            </li>
          ))}
        </ul>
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
        {recovery.total === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{celefindCopy("noCards", locale)}</p>
        ) : recovery.cards.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{celefindCopy("cardsPageEmpty", locale)}</p>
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
        {recovery.pages > 1 ? (
          <p className="mt-3 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <span>
              Page {recovery.page} of {recovery.pages}
            </span>
            {recovery.page > 1 ? (
              <Link className="font-semibold text-[#0369A1]" href={`/dashboard/celefind?cardPage=${recovery.page - 1}${requestedPage ? `&page=${encodeURIComponent(requestedPage)}` : ""}`}>
                Previous
              </Link>
            ) : null}
            {recovery.page < recovery.pages ? (
              <Link className="font-semibold text-[#0369A1]" href={`/dashboard/celefind?cardPage=${recovery.page + 1}${requestedPage ? `&page=${encodeURIComponent(requestedPage)}` : ""}`}>
                Next
              </Link>
            ) : null}
          </p>
        ) : null}
      </section>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {celefindCopy("devicesHeading", locale)}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {celefindCopy("devicesNoLocation", locale)}
        </p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {celefindCopy("passiveNotTracker", locale)}
        </p>
        {devices.total === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {celefindCopy("devicesEmpty", locale)}
          </p>
        ) : devices.devices.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {celefindCopy("devicesPageEmpty", locale)}
          </p>
        ) : null}
        {devices.pages > 1 ? (
          <p className="mt-3 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <span>
              Page {devices.page} of {devices.pages}
            </span>
            {devices.page > 1 ? (
              <Link className="font-semibold text-[#0369A1]" href={`/dashboard/celefind?page=${devices.page - 1}${cardPage ? `&cardPage=${encodeURIComponent(cardPage)}` : ""}`}>
                Previous
              </Link>
            ) : null}
            {devices.page < devices.pages ? (
              <Link className="font-semibold text-[#0369A1]" href={`/dashboard/celefind?page=${devices.page + 1}${cardPage ? `&cardPage=${encodeURIComponent(cardPage)}` : ""}`}>
                Next
              </Link>
            ) : null}
          </p>
        ) : null}
        <CeleFindDevicesPanel
          devices={deviceItems}
          classes={CELEFIND_DEVICE_CLASSES.map((item) => ({
            id: item.id,
            label: item.label,
            tracking: item.tracking,
          }))}
          labels={{
            registerDevice: celefindCopy("registerDevice", locale),
            removeDevice: celefindCopy("removeDevice", locale),
            deviceNameLabel: celefindCopy("deviceNameLabel", locale),
            deviceClassLabel: celefindCopy("deviceClassLabel", locale),
            recipientLabel: celefindCopy("recipientLabel", locale),
            previewTransfer: celefindCopy("previewTransfer", locale),
            confirmTransfer: celefindCopy("confirmTransfer", locale),
            transferPreview: celefindCopy("transferPreview", locale),
            transferDone: celefindCopy("transferDone", locale),
            deviceSaveFailed: celefindCopy("deviceSaveFailed", locale),
            trustedLabel: celefindCopy("trustedLabel", locale),
            previewShare: celefindCopy("previewShare", locale),
            confirmShare: celefindCopy("confirmShare", locale),
            revokeShare: celefindCopy("revokeShare", locale),
            sharePreview: celefindCopy("sharePreview", locale),
            shareDone: celefindCopy("shareDone", locale),
            shareRevoked: celefindCopy("shareRevoked", locale),
          }}
        />
      </section>

      <CelePocketContextDock product="celefind" contextLabel="CeleFind" />
    </div>
  );
}
