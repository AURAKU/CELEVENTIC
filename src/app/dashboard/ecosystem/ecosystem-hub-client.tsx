"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, QrCode, CheckCircle2, AlertTriangle, ArrowUpRight } from "lucide-react";
import type { EcosystemProductDescriptor } from "@/lib/ecosystem/brand-registry";
import type { EcosystemFeatureKey } from "@/lib/ecosystem/feature-flags";
import type { PrivacyConsentPreferences, MessagingPrivacyPolicy } from "@/lib/ecosystem/identity-contracts";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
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
    label: "Practice mode",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  HARDWARE_GATED: {
    label: "Needs a CeleYou card",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  PLANNED: {
    label: "Coming soon",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

function availabilityBadge(
  product: EcosystemProductDescriptor,
  flags: Record<EcosystemFeatureKey, boolean>
) {
  if (product.id === "celewallet") {
    return flags.sandboxWallet
      ? { label: "Practice wallet", className: "bg-amber-50 text-amber-800 border-amber-200" }
      : { label: "Not available yet", className: "bg-slate-100 text-slate-600 border-slate-200" };
  }
  if (product.id === "celepay") {
    return flags.sandboxPaymentQr
      ? { label: "Practice payments", className: "bg-amber-50 text-amber-800 border-amber-200" }
      : { label: "Not available yet", className: "bg-slate-100 text-slate-600 border-slate-200" };
  }
  if (product.id === "celeai" && !flags.celeaiPreview) {
    return AVAILABILITY_BADGE.PLANNED;
  }
  if (product.availability === "SANDBOX_GATED") {
    return { label: "Not available yet", className: "bg-slate-100 text-slate-600 border-slate-200" };
  }
  return AVAILABILITY_BADGE[product.availability];
}

function privacyErrorMessage(raw?: string) {
  if (!raw) return "We couldn’t save your choices. Please try again.";
  if (/unauthorized|sign in/i.test(raw)) return "Please sign in again to continue.";
  if (/too many|several requests/i.test(raw)) {
    return "You’ve made several requests. Please wait a moment and try again.";
  }
  if (/validat|json|payload|database|prisma/i.test(raw)) {
    return "We couldn’t save your choices. Please try again.";
  }
  return raw;
}

export function EcosystemHubClient({
  user,
  homeSummary,
  products,
  featureFlags,
  initialPrivacy,
}: EcosystemHubClientProps) {
  const [privacy, setPrivacy] = useState<PrivacyConsentPreferences>(initialPrivacy);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState<string | null>(null);
  const [privacyOk, setPrivacyOk] = useState(true);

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
        setPrivacyOk(false);
        setPrivacyMessage(privacyErrorMessage(err.error));
        return;
      }
      setPrivacyOk(true);
      setPrivacyMessage("Your privacy choices are saved.");
    } catch {
      setPrivacyOk(false);
      setPrivacyMessage("We couldn’t save your choices. Check your connection and try again.");
    } finally {
      setSavingPrivacy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-6 text-white shadow-sm sm:p-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-200">
            <EcosystemProductIcon iconId="brand-logo" size={14} className="text-teal-300" />
            <span>You · Celeventic account</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your profile and services</h1>
          <p className="max-w-2xl text-sm text-slate-300">
            Signed in as <span className="font-semibold text-white">{user.name}</span>. Use this page to
            open your profile, messages, events, and the other services on your account.
          </p>
          <p className="text-xs text-amber-200">Real-money payments are not available yet.</p>
        </div>
      </section>

      <YouHubShortcuts />
      <IntelligentHomeDock summary={homeSummary} featureFlags={featureFlags} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Services</h2>
          <p className="text-sm text-slate-600">
            Open a service to use it. If something isn’t ready, the label says so before you go in.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const badge = availabilityBadge(product, featureFlags);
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
                    <h3 className="text-base font-semibold text-slate-900">{product.displayName}</h3>
                    <p className="text-xs font-medium text-teal-700">{product.tagline}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{product.description}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3 text-[11px]">
                  <Link
                    href={product.primaryRoute}
                    className="inline-flex min-h-[44px] items-center gap-0.5 font-semibold text-teal-700 hover:underline"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Privacy</h2>
              <p className="text-xs text-slate-500">
                Choose who can message you, find you, and see when you’re active.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4 text-sm">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Who can message you</span>
              <select
                value={privacy.messagingPolicy}
                disabled={savingPrivacy}
                onChange={(e) =>
                  void savePrivacy({
                    messagingPolicy: e.target.value as MessagingPrivacyPolicy,
                  })
                }
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="EVERYONE">Anyone can message you</option>
                <option value="MESSAGE_REQUESTS">Review new people first</option>
                <option value="CONNECTIONS_ONLY">Only people you already know</option>
                <option value="NOBODY">Don’t allow new messages</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">Message button on your public profile</p>
                <p className="text-[11px] text-slate-500">
                  Lets signed-in visitors start a conversation with you.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowPublicProfileMessage}
                disabled={savingPrivacy}
                onChange={(e) => void savePrivacy({ allowPublicProfileMessage: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">Send-money button on your public profile</p>
                <p className="text-[11px] text-slate-500">
                  Stays inactive until payments are available. Turning this on does not enable real payments.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowPublicProfilePay}
                disabled={savingPrivacy}
                onChange={(e) => void savePrivacy({ allowPublicProfilePay: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">Let people find you by name</p>
                <p className="text-[11px] text-slate-500">
                  Search uses your name or username. Your email and phone stay private.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.discoverableInSearch}
                disabled={savingPrivacy}
                onChange={(e) => void savePrivacy({ discoverableInSearch: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-900">Show when you’re active</p>
                <p className="text-[11px] text-slate-500">
                  Off by default. When on, contacts may see that you were recently active. Your location stays private.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.shareOnlinePresence}
                disabled={savingPrivacy}
                onChange={(e) => void savePrivacy({ shareOnlinePresence: e.target.checked })}
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            {privacyMessage && (
              <p
                role="status"
                className={`flex items-center gap-1.5 text-xs font-medium ${
                  privacyOk ? "text-teal-700" : "text-rose-700"
                }`}
              >
                {privacyOk ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {privacyMessage}
              </p>
            )}
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5">
              <QrCode className="h-5 w-5 text-teal-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Scan a code</h2>
                <p className="text-xs text-slate-500">
                  Open a Celeventic invitation, ticket, profile, or card. Scanning never sends money by itself.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/scan"
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0B8A83] px-4 text-sm font-semibold text-white"
            >
              Scan a QR code
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">Your CeleYou card</h2>
            <p className="mt-2 text-sm text-slate-600">
              A CeleYou card opens your profile when someone taps or scans it. It does not track your location.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
