"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CeleventicIcon } from "@/components/icons/celeventic-icon";
import { CELEPALM_CONSENT_POLICY_VERSION } from "@/lib/celepalm/consent-policy";
import { honestEnrollmentStatus } from "@/lib/celepalm/synthetic-capture";
import { CELEPALM_ADDON, CELEPALM_CHANNEL_COMPARE } from "@/lib/celepalm/addon";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCopy } from "@/lib/celepalm/copy";
import { CelePalmEnrollmentWizard } from "@/components/celepalm/celepalm-enrollment-wizard";
import { CelePalmManagePanel } from "@/components/celepalm/celepalm-manage-panel";

type CardStatus = {
  cardId: string;
  displayName: string;
  slug: string;
  publicUrl: string;
  shortUrl: string;
  isPublished: boolean;
  addonActive: boolean;
  addonExpiresAt: string | null;
};

type ChannelStatus = {
  publicDiscoveryOptIn: boolean;
  paymentRecipientOptIn: boolean;
  leftPalmStatus: string;
  rightPalmStatus: string;
  suspended: boolean;
};

type StatusPayload = {
  addon: typeof CELEPALM_ADDON;
  matchingReady: boolean;
  honestNote: string;
  enrollmentUiEnabled: boolean;
  cameraCredentialStorageEnabled?: boolean;
  cameraPreviewEnabled?: boolean;
  consentActive: boolean;
  cards: CardStatus[];
  channel?: ChannelStatus | null;
  devices?: Array<{ id: string; label: string; hardwareClass: string; status: string }>;
};

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  return { ok: res.ok, data, status: res.status };
}

/**
 * CelePalm as a CeleYou premium channel add-on.
 * Consent + card bind + Paystack activation are live.
 * Real biometric enrollment remains honestly refused until the matcher is configured.
 */
export function CelePalmEnrollmentClient() {
  const { locale } = useLocale();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [wizardSide, setWizardSide] = useState<"LEFT" | "RIGHT" | null>(null);
  const [wizardReplace, setWizardReplace] = useState(false);

  async function refresh() {
    const res = await fetch("/api/v2/celepalm/status");
    const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: StatusPayload };
    if (json.success && json.data) {
      setStatus(json.data);
      setConsent(json.data.consentActive);
      if (!selectedCardId && json.data.cards[0]) {
        const preferred =
          json.data.cards.find((c) => c.addonActive)?.cardId ?? json.data.cards[0].cardId;
        setSelectedCardId(preferred);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const payment = searchParams.get("payment");
    const reference = searchParams.get("reference") || searchParams.get("trxref");
    if (payment !== "callback" || !reference) return;
    setBusy(true);
    void fetch(`/api/v2/celepalm/confirm?reference=${encodeURIComponent(reference)}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.activated) {
          setMessage(celepalmCopy("activatedCallback", locale));
          if (json.data.cards) setStatus((prev) => (prev ? { ...prev, cards: json.data.cards } : prev));
        } else {
          setMessage(
            json.error ||
              celepalmCopy("paymentStatus", locale, {
                status: json.data?.status ?? celepalmCopy("paymentUnknown", locale),
              })
          );
        }
      })
      .finally(() => {
        setBusy(false);
        void refresh();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function syncConsent(next: boolean) {
    setBusy(true);
    try {
      const url = next ? "/api/v2/celepalm/consent/accept" : "/api/v2/celepalm/consent/withdraw";
      const result = await postJson(url, { policyVersion: CELEPALM_CONSENT_POLICY_VERSION });
      if (!result.ok || !result.data) {
        setConsent(false);
        setMessage(
          typeof result.data?.error === "string"
            ? result.data.error
            : celepalmCopy("consentSaveFail", locale)
        );
        return;
      }
      setConsent(result.data.active === true);
      setMessage(
        result.data.active === true
          ? celepalmCopy("consentRecorded", locale)
          : celepalmCopy("consentCleared", locale)
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function bindCard(cardId: string) {
    setSelectedCardId(cardId);
    setBusy(true);
    try {
      const result = await postJson("/api/v2/celepalm/bind", { cardId });
      if (!result.ok) {
        setMessage(typeof result.data?.error === "string" ? result.data.error : celepalmCopy("bindFail", locale));
        return;
      }
      setMessage(celepalmCopy("bindOk", locale));
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function activate() {
    if (!selectedCardId) {
      setMessage(celepalmCopy("chooseCard", locale));
      return;
    }
    setBusy(true);
    try {
      const result = await postJson("/api/v2/celepalm/activate", { cardId: selectedCardId });
      if (!result.ok || !result.data) {
        setMessage(typeof result.data?.error === "string" ? result.data.error : celepalmCopy("activationFailed", locale));
        return;
      }
      if (typeof result.data.authorizationUrl === "string") {
        window.location.assign(result.data.authorizationUrl);
        return;
      }
      if (result.data.alreadyActive || result.data.adminBypass || result.data.free) {
        setMessage(
          result.data.alreadyActive
            ? celepalmCopy("alreadyOnCard", locale)
            : celepalmCopy("activatedOnCard", locale)
        );
        if (Array.isArray(result.data.cards)) {
          setStatus((prev) =>
            prev ? { ...prev, cards: result.data!.cards as CardStatus[] } : prev
          );
        }
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function attemptEnroll(side: "LEFT" | "RIGHT") {
    if (!consent) {
      setMessage(celepalmCopy("consentRequired", locale));
      return;
    }
    if (!stepUpPassword.trim()) {
      setMessage(celepalmCopy("stepUpHint", locale));
      return;
    }
    setBusy(true);
    try {
      const mobile = await postJson("/api/v2/celepalm/enrollment", {
        action: "mobile-start",
        palmSide: side,
        password: stepUpPassword,
      });
      const capture = await postJson("/api/v2/celepalm/capture", { side });
      const reason =
        typeof mobile.data?.error === "string"
          ? mobile.data.error
          : typeof capture.data?.reason === "string"
            ? capture.data.reason
            : celepalmCopy("matchingGatedReason", locale);
      setMessage(honestEnrollmentStatus(side, reason, locale));
      setStepUpPassword("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function savePreference(patch: Record<string, boolean | string>) {
    setBusy(true);
    try {
      const result = await postJson("/api/v2/celepalm/preferences", patch);
      if (!result.ok) {
        setMessage(typeof result.data?.error === "string" ? result.data.error : celepalmCopy("consentSaveFail", locale));
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function palmStatusLabel(status: string | undefined) {
    if (status === "ENROLLED_CAMERA_LOW") return celepalmCopy("statusEnrolledCameraLow", locale);
    if (status === "BLOCKED_MATCHER") return celepalmCopy("statusBlocked", locale);
    if (status === "REVOKED") return celepalmCopy("statusRevoked", locale);
    return celepalmCopy("statusNotEnrolled", locale);
  }

  if (loading) {
    return <p className="text-sm text-slate-500">{celepalmCopy("loading", locale)}</p>;
  }

  const selected = status?.cards.find((c) => c.cardId === selectedCardId) ?? null;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50 via-white to-white p-5 dark:border-teal-900 dark:from-teal-950/40 dark:via-slate-950 dark:to-slate-950">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0F766E] shadow-sm dark:bg-slate-900">
            <CeleventicIcon id="celepalm" size={28} motion />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
              {celepalmCopy("channelTitle", locale)}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{celepalmCopy("channelBlurb", locale)}</p>
            <p className="mt-2 text-xs text-slate-500">{celepalmCopy("honestMatchingNote", locale)}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge className="bg-[#0F766E] text-white hover:bg-[#0F766E]">
            GHS {CELEPALM_ADDON.priceGhs} · {CELEPALM_ADDON.termMonths} months
          </Badge>
          <Badge variant="outline">
            {status?.matchingReady ? celepalmCopy("matchingReady", locale) : celepalmCopy("matchingGated", locale)}
          </Badge>
          {selected?.addonActive ? (
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">{celepalmCopy("addonActive", locale)}</Badge>
          ) : (
            <Badge variant="outline">{celepalmCopy("addonInactive", locale)}</Badge>
          )}
        </div>
      </section>

      <section className="grid gap-2 sm:grid-cols-3">
        {CELEPALM_CHANNEL_COMPARE.map((channel) => (
          <div
            key={channel.id}
            className={cn(
              "rounded-2xl border p-3",
              channel.id === "palm"
                ? "border-[#0F766E]/40 bg-[#0F766E]/5"
                : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
            )}
          >
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {channel.id === "qr"
                ? celepalmCopy("compareQrTitle", locale)
                : channel.id === "nfc"
                  ? celepalmCopy("compareNfcTitle", locale)
                  : celepalmCopy("comparePalmTitle", locale)}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {channel.id === "qr"
                ? celepalmCopy("compareQrBody", locale)
                : channel.id === "nfc"
                  ? celepalmCopy("compareNfcBody", locale)
                  : celepalmCopy("comparePalmBody", locale)}
            </p>
            <p className="mt-2 text-[11px] font-semibold text-slate-500">
              {channel.ready ? celepalmCopy("channelLive", locale) : celepalmCopy("channelGated", locale)}
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <h3 className="text-sm font-semibold">{celepalmCopy("bindTitle", locale)}</h3>
        <p className="text-xs text-slate-500">{celepalmCopy("bindHint", locale)}</p>
        {status?.cards.length ? (
          <ul className="space-y-2">
            {status.cards.map((card) => (
              <li key={card.cardId}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void bindCard(card.cardId)}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-2xl border px-3 py-3 text-left transition",
                    selectedCardId === card.cardId
                      ? "border-[#0F766E] bg-[#0F766E]/10 ring-1 ring-[#0F766E]/30"
                      : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                      {card.displayName}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-slate-500">{card.shortUrl}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                    {card.addonActive ? celepalmCopy("cardActive", locale) : celepalmCopy("cardInactive", locale)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">
            {celepalmCopy("noCard", locale)}{" "}
            <Link href="/dashboard/business-card" className="font-semibold text-[#0F766E]">
              {celepalmCopy("createCard", locale)}
            </Link>{" "}
            {celepalmCopy("noCardTail", locale)}
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <h3 className="text-sm font-semibold">{celepalmCopy("activateTitle", locale)}</h3>
        <p className="text-xs text-slate-500">
          {celepalmCopy("activateHint", locale, { months: CELEPALM_ADDON.termMonths })}
        </p>
        <Button
          className="min-h-11 w-full bg-[#0F766E] hover:bg-[#0d5f59]"
          disabled={busy || !selectedCardId || Boolean(selected?.addonActive)}
          onClick={() => void activate()}
        >
          {selected?.addonActive
            ? celepalmCopy("alreadyActive", locale)
            : celepalmCopy("activatePay", locale, { price: CELEPALM_ADDON.priceGhs })}
        </Button>
        <Button asChild variant="outline" className="min-h-11 w-full">
          <Link href="/dashboard/business-card/billing">{celepalmCopy("billing", locale)}</Link>
        </Button>
      </section>

      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <h3 className="text-sm font-semibold">{celepalmCopy("consentTitle", locale)}</h3>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
          <li>{celepalmCopy("consentPurpose", locale)}</li>
          <li>{celepalmCopy("consentAlts", locale)}</li>
          <li>{celepalmCopy("consentWithdraw", locale, { version: CELEPALM_CONSENT_POLICY_VERSION })}</li>
        </ul>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(e) => void syncConsent(e.target.checked)}
            className="h-5 w-5"
          />
          {celepalmCopy("consentCheckbox", locale)}
        </label>
      </section>

      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <h3 className="text-sm font-semibold">{celepalmCopy("leftPalmStatus", locale)}</h3>
        <p className="text-xs text-slate-600">
          {celepalmCopy("leftPalmStatus", locale)}: {palmStatusLabel(status?.channel?.leftPalmStatus)}
        </p>
        <p className="text-xs text-slate-600">
          {celepalmCopy("rightPalmStatus", locale)}: {palmStatusLabel(status?.channel?.rightPalmStatus)}
        </p>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(status?.channel?.publicDiscoveryOptIn)}
            disabled={busy}
            onChange={(e) => void savePreference({ publicDiscoveryOptIn: e.target.checked })}
            className="h-5 w-5"
          />
          {celepalmCopy("publicDiscoveryPref", locale)}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(status?.channel?.paymentRecipientOptIn)}
            disabled={busy}
            onChange={(e) => void savePreference({ paymentRecipientOptIn: e.target.checked })}
            className="h-5 w-5"
          />
          {celepalmCopy("paymentRecipientPref", locale)}
        </label>
        <p className="text-xs text-slate-500">{celepalmCopy("oneToNOff", locale)}</p>
        <p className="text-xs text-slate-500">{celepalmCopy("terminalAuthDisabled", locale)}</p>
        <p className="text-xs text-slate-500">{celepalmCopy("merchantScanHonest", locale)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => void savePreference({ suspend: !status?.channel?.suspended })}
          >
            {status?.channel?.suspended ? celepalmCopy("resumePalm", locale) : celepalmCopy("suspendPalm", locale)}
          </Button>
          <Button
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (!stepUpPassword.trim()) {
                setMessage(celepalmCopy("revokeNeedsStepUp", locale));
                return;
              }
              void savePreference({ revoke: true, password: stepUpPassword });
            }}
          >
            {celepalmCopy("revokePalm", locale)}
          </Button>
        </div>
        {status?.devices?.length ? (
          <ul className="space-y-1 text-xs text-slate-500">
            {status.devices.map((device) => (
              <li key={device.id}>
                {device.label} · {device.hardwareClass} · {device.status}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {status?.enrollmentUiEnabled ? (
        <section className="space-y-2 rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
          <h3 className="text-sm font-semibold">{celepalmCopy("enrollTitle", locale)}</h3>
          <p className="text-xs text-slate-500">{celepalmCopy("enrollHint", locale)}</p>
          <p className="text-xs text-slate-500">{celepalmCopy("enrollImmersiveHint", locale)}</p>
          <p className="text-xs text-slate-500">{celepalmCopy("stepUpHint", locale)}</p>
          <label className="block text-xs font-medium text-slate-600" htmlFor="celepalm-step-up">
            {celepalmCopy("stepUpPassword", locale)}
          </label>
          <input
            id="celepalm-step-up"
            type="password"
            autoComplete="current-password"
            value={stepUpPassword}
            onChange={(e) => setStepUpPassword(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              className="min-h-11"
              variant="outline"
              disabled={busy || !consent}
              onClick={() => {
                if (!stepUpPassword.trim()) {
                  setMessage(celepalmCopy("stepUpHint", locale));
                  return;
                }
                if (status?.cameraCredentialStorageEnabled) {
                  setWizardSide("LEFT");
                  return;
                }
                void attemptEnroll("LEFT");
              }}
            >
              {celepalmCopy("enrollLeft", locale)}
            </Button>
            <Button
              className="min-h-11"
              variant="outline"
              disabled={busy || !consent}
              onClick={() => {
                if (!stepUpPassword.trim()) {
                  setMessage(celepalmCopy("stepUpHint", locale));
                  return;
                }
                if (status?.cameraCredentialStorageEnabled) {
                  setWizardSide("RIGHT");
                  return;
                }
                void attemptEnroll("RIGHT");
              }}
            >
              {celepalmCopy("enrollRight", locale)}
            </Button>
          </div>
          {wizardSide ? (
            <CelePalmEnrollmentWizard
              palmSide={wizardSide}
              stepUpPassword={stepUpPassword}
              replaceExisting={wizardReplace}
              onCancel={() => {
                setWizardSide(null);
                setWizardReplace(false);
              }}
              onDone={(msg) => {
                setWizardSide(null);
                setWizardReplace(false);
                setMessage(msg);
                setStepUpPassword("");
                void refresh();
              }}
            />
          ) : null}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300">
          {celepalmCopy("enrollOff", locale)}
        </section>
      )}

      {status?.enrollmentUiEnabled && status.consentActive ? (
        <CelePalmManagePanel
          stepUpPassword={stepUpPassword}
          onReplace={(side) => {
            if (!stepUpPassword.trim()) {
              setMessage(celepalmCopy("stepUpHint", locale));
              return;
            }
            setWizardReplace(true);
            setWizardSide(side);
          }}
        />
      ) : null}

      <section className="rounded-2xl border border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
        {celepalmCopy("guestFooter", locale)}{" "}
        <Link href="/palm" className="font-semibold text-[#0F766E]">
          /palm
        </Link>{" "}
        {celepalmCopy("guestFooterTail", locale)}
      </section>

      {message ? (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-800 dark:bg-slate-900 dark:text-slate-100" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
