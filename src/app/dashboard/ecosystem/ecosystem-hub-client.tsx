"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck, Radio, QrCode, Lock, Radar, CheckCircle2, AlertTriangle, ArrowUpRight } from "lucide-react";
import type { EcosystemProductDescriptor } from "@/lib/ecosystem/brand-registry";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { PrivacyConsentPreferences, MessagingPrivacyPolicy } from "@/lib/ecosystem/identity-contracts";
import type { DeviceCapabilityManifest } from "@/lib/ecosystem/device-capabilities";
import {
  parseEcosystemQrPayload,
  qrNamespaceMayAuthorizeDebit,
  type QrNamespacePolicy,
} from "@/lib/ecosystem/qr-namespaces";
import { useLocale } from "@/components/i18n/locale-provider";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import {
  CELEPOCKET_LEGACY_PRODUCT_ID,
  celepocketCopy,
  celepocketSlogan,
  resolveCelePocketDisplayName,
} from "@/lib/ecosystem/celepocket-identity";
import { IntelligentHomeDock } from "@/components/dashboard/intelligent-home-dock";
import { YouHubShortcuts } from "@/components/ecosystem/you-hub-shortcuts";
import type { IntelligentHomeSummary } from "@/lib/ecosystem/intelligent-home";

interface EcosystemHubClientProps {
  user: {
    id: string;
    name: string;
    email: string | null;
    role: string;
  };
  homeSummary: IntelligentHomeSummary;
  products: readonly EcosystemProductDescriptor[];
  featureFlags: Record<EcosystemFeatureKey, boolean>;
  initialPrivacy: PrivacyConsentPreferences;
  qrPolicies: readonly QrNamespacePolicy[];
  passiveCardManifest: DeviceCapabilityManifest;
}

const AVAILABILITY_BADGE: Record<
  EcosystemProductDescriptor["availability"],
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Available",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  FOUNDATION: {
    label: "Early access",
    className: "bg-teal-50 text-teal-700 border-teal-200",
  },
  SANDBOX_GATED: {
    label: "Sandbox / restricted",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  HARDWARE_GATED: {
    label: "Hardware required",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  PLANNED: {
    label: "Coming soon",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export function EcosystemHubClient({
  user,
  homeSummary,
  products,
  featureFlags,
  initialPrivacy,
  qrPolicies,
  passiveCardManifest,
}: EcosystemHubClientProps) {
  const { locale, t } = useLocale();
  const [privacy, setPrivacy] = useState<PrivacyConsentPreferences>(initialPrivacy);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState<string | null>(null);

  const [streamStatus, setStreamStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [streamTransport, setStreamTransport] = useState<string>("initializing");

  const [qrInput, setQrInput] = useState("cele://v1/pay-receive/usr_demo_001");
  const parsedQr = useMemo(() => parseEcosystemQrPayload(qrInput), [qrInput]);

  useEffect(() => {
    let closed = false;
    const source = new EventSource("/api/v2/realtime/stream");
    source.addEventListener("ready", (evt) => {
      if (closed) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { transport?: string };
        setStreamTransport(data.transport ?? "local");
      } catch {
        setStreamTransport("local");
      }
      setStreamStatus("connected");
    });
    source.onerror = () => {
      if (closed) return;
      setStreamStatus("error");
    };
    return () => {
      closed = true;
      source.close();
    };
  }, []);

  async function savePrivacy(next: Partial<PrivacyConsentPreferences>) {
    const merged = { ...privacy, ...next };
    setPrivacy(merged);
    setSavingPrivacy(true);
    setPrivacyMessage(null);
    try {
      const res = await fetch("/api/v2/ecosystem/privacy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setPrivacyMessage(err.error ?? "Could not save preferences.");
        return;
      }
      setPrivacyMessage("Preferences saved and audited.");
    } catch {
      setPrivacyMessage("Network error while saving preferences.");
    } finally {
      setSavingPrivacy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <section className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-200">
              <EcosystemProductIcon iconId="brand-logo" size={14} className="text-teal-300" />
              <span>{t("ecosystem.you_eyebrow")}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t("ecosystem.you_heading")}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              {t("ecosystem.you_signed_in", { name: user.name })}
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs backdrop-blur-md sm:items-end">
            <div className="flex items-center gap-2 font-medium">
              <Radio
                className={
                  streamStatus === "connected"
                    ? "h-3.5 w-3.5 text-emerald-400"
                    : streamStatus === "connecting"
                      ? "h-3.5 w-3.5 text-amber-300"
                      : "h-3.5 w-3.5 text-rose-400"
                }
              />
              <span>
                {t("ecosystem.you_realtime", {
                  status: t(
                    streamStatus === "connected"
                      ? "ecosystem.you_stream_connected"
                      : streamStatus === "connecting"
                        ? "ecosystem.you_stream_connecting"
                        : "ecosystem.you_stream_error"
                  ),
                })}
              </span>
            </div>
            <span className="text-slate-300">
              {t("ecosystem.you_transport", { transport: streamTransport })}
            </span>
            <span className="text-slate-400">
              {t("ecosystem.you_money", {
                state: featureFlags.liveWallet ? t("ecosystem.you_money_on") : t("ecosystem.you_money_off"),
              })}
            </span>
          </div>
        </div>
      </section>

      <YouHubShortcuts />

      {/* Intelligent Home Foundation (Modular, Capability-Aware, Zero Fabricated Metrics) */}
      <IntelligentHomeDock summary={homeSummary} featureFlags={featureFlags} />

      {/* Product Brand Registry Grid */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Services ({products.length})
            </h2>
            <p className="text-sm text-slate-600">
              Open any available service. Restricted or coming-soon tiles stay honest about readiness.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600">
            Navigation: {featureFlags.unifiedNavigation ? "Unified" : "Classic"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const isPocket = product.id === CELEPOCKET_LEGACY_PRODUCT_ID;
            const pocketPreview = isPocket && featureFlags.celeaiPreview;
            const badge = isPocket
              ? {
                  label: celepocketCopy(
                    pocketPreview ? "availabilityEarlyAccess" : "availabilityGated",
                    locale
                  ),
                  className: pocketPreview
                    ? AVAILABILITY_BADGE.FOUNDATION.className
                    : "bg-slate-100 text-slate-700 border-slate-200",
                }
              : AVAILABILITY_BADGE[product.availability];
            const title = isPocket
              ? resolveCelePocketDisplayName(product.displayName)
              : product.displayName;
            const tagline = isPocket ? celepocketSlogan(locale) : product.tagline;
            return (
              <div
                key={product.id}
                id={product.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50"
                      style={{ color: product.tokens.accentHex }}
                    >
                      <EcosystemProductIcon iconId={product.iconId} size={22} />
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {title}
                    </h3>
                    <p className="text-xs font-medium text-teal-700">
                      {tagline}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {product.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span className="capitalize">{product.serviceDomain}</span>
                  <Link
                    href={product.primaryRoute}
                    className="inline-flex items-center gap-0.5 font-semibold text-teal-700 hover:underline"
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Controls: Privacy & Consent + Unified QR Namespace Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Shared Privacy & Consent */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Shared Identity Privacy &amp; Consent
              </h2>
              <p className="text-xs text-slate-500">
                Single-account controls governing CeleYou public actions, CeleMe, and CeleFind cache.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4 text-sm">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                CeleMe Inbound Messaging Policy
              </span>
              <select
                value={privacy.messagingPolicy}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({
                    messagingPolicy: e.target.value as MessagingPrivacyPolicy,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="EVERYONE">Everyone can message directly</option>
                <option value="MESSAGE_REQUESTS">Screen new senders as Message Requests (Default)</option>
                <option value="CONNECTIONS_ONLY">Existing connections only</option>
                <option value="NOBODY">Disable new direct messages</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Public CeleYou &ldquo;Message&rdquo; Action
                </p>
                <p className="text-[11px] text-slate-500">
                  Allows authenticated visitors (or expiring return flow) to initiate a CeleMe chat.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowPublicProfileMessage}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({ allowPublicProfileMessage: e.target.checked })
                }
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Public &ldquo;Send Money&rdquo; Preference (Feature-Gated)
                </p>
                <p className="text-[11px] text-slate-500">
                  Remains inactive on live profiles until CelePay regulatory clearance is granted.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowPublicProfilePay}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({ allowPublicProfilePay: e.target.checked })
                }
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Discoverable by Name / Username
                </p>
                <p className="text-[11px] text-slate-500">
                  Global search never matches raw email or phone numbers to prevent enumeration.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.discoverableInSearch}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({ discoverableInSearch: e.target.checked })
                }
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Share CeleMe online presence
                </p>
                <p className="text-[11px] text-slate-500">
                  Off by default. When on, contacts may see a coarse last-seen / online signal — never precise location.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.shareOnlinePresence}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({ shareOnlinePresence: e.target.checked })
                }
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            {privacyMessage && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-teal-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {privacyMessage}
              </p>
            )}
          </div>
        </section>

        {/* Dedicated Payment & Ecosystem QR Namespace Inspector */}
        <section
          id="scanner"
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dedicated QR Namespace Validator ({qrPolicies.length} Types)
              </h2>
              <p className="text-xs text-slate-500">
                Public profiles and Receive QRs can never authorize debits. Only short-lived Dynamic Pay QRs can.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Personal Receive", val: "cele://v1/pay-receive/usr_demo_001" },
                { label: "Dynamic Pay (60s)", val: "cele://v1/pay-vendor/tok_98ab76cd" },
                { label: "CeleYou Profile", val: "cele://v1/profile/amina-k" },
                { label: "Unknown / Unsafe", val: "https://evil.example/steal" },
              ].map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setQrInput(sample.val)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-400 hover:text-teal-700"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              aria-label="QR Payload to inspect"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />

            {parsedQr.valid ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
                <div className="flex items-center justify-between font-semibold text-emerald-900">
                  <span>{parsedQr.namespace}</span>
                  <span className="font-mono text-[11px]">{parsedQr.sourceFormat}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">
                  {parsedQr.policy.description}
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-700">
                  <div>
                    <dt className="text-slate-500">May Authorize Debit</dt>
                    <dd className="font-semibold">
                      {qrNamespaceMayAuthorizeDebit(parsedQr.namespace) ? "YES (Step-Up Required)" : "NO (Blocked)"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Max TTL</dt>
                    <dd className="font-semibold">
                      {parsedQr.policy.maxTtlSeconds ? `${parsedQr.policy.maxTtlSeconds}s` : "Reusable"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Confirmation UI</dt>
                    <dd className="font-semibold">
                      {parsedQr.policy.requiresConfirmationUi ? "Mandatory" : "Direct"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Token Ref</dt>
                    <dd className="truncate font-mono">{parsedQr.token}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Rejected Safely — No Action Executed</p>
                  <p className="mt-0.5 text-[11px]">{parsedQr.reason}</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Hardware Capability & Security Boundary Transparency */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Radar className="h-5 w-5 text-sky-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                CeleFind Hardware Capability Truthfulness
              </h2>
              <p className="text-xs text-slate-500">
                Standard passive NTAG213 cards have zero GPS/BLE radios — tracking is never simulated.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            {(
              [
                ["Passive NFC", passiveCardManifest.passiveNfc],
                ["QR Recovery", passiveCardManifest.qrRecovery],
                ["Remote Disable", passiveCardManifest.remoteProfileDeactivation],
                ["GPS", passiveCardManifest.gps],
                ["Bluetooth BLE", passiveCardManifest.bleNearbyDiscovery],
                ["Battery", passiveCardManifest.batteryTelemetry],
                ["Apple Find My", passiveCardManifest.appleFindMy],
                ["Google Find Hub", passiveCardManifest.googleFindHub],
                ["Precision UWB", passiveCardManifest.precisionFindingUwb],
              ] as const
            ).map(([label, status]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2"
              >
                <div className="text-[11px] text-slate-500">{label}</div>
                <div
                  className={
                    status === "VERIFIED"
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-slate-600"
                  }
                >
                  {status}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Phase 1 Security &amp; Governance Controls
              </h2>
              <p className="text-xs text-slate-500">
                Active foundations enforced across shared services.
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Domain-separated HKDF AES-256-GCM encryption (<code>payouts</code>, <code>messaging</code>,{" "}
                <code>location</code>, <code>media</code>, <code>identity</code>, <code>secrets</code>) with key rotation.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Private media served exclusively via authenticated <code>/api/v2/media/[id]</code> with
                magic-byte checks, quarantine gating, and audit logs.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Domain access matrix blocks unrestricted admin inspection of private messages, balances, and location history.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Double-entry financial ledger contracts enforce <code>BigInt</code> minor units and balanced DR === CR; live transfers remain disabled until regulatory clearance.
              </span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
