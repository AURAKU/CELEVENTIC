"use client";

import { useCallback, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Gift, Loader2, Lock, ShieldCheck } from "lucide-react";
import type { PublicGiftCampaignView } from "@/lib/gifts/gift-privacy";
import type { GiftThemeCssVars } from "@/lib/gifts/gift-theme";
import { formatMinor, MoneyError, toMinorUnits } from "@/lib/gifts/money";
import { detectMethodFromPhone } from "@/lib/gifts/gift-providers";
import { GiftNetworkLogo } from "@/components/gifts/gift-network-logo";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  giftMoneyLocale,
  localizeGiftCampaign,
  localizeGiftMethodLabel,
  localizeGiftRuntimeMessage,
} from "@/lib/gifts/gift-i18n";

/**
 * The guest gifting flow.
 *
 * Four short steps, amount, who it's from, how to pay, confirm, then the
 * provider's own authorisation screen. Nothing in here ever claims a payment
 * succeeded: the moment we hand off to Paystack the guest is routed to the
 * status page, which waits for the server to confirm.
 */

export interface GiftMethodOption {
  id: string;
  label: string;
  shortLabel: string;
  aka: string | null;
  channel: string;
  accentClass: string;
}

interface Props {
  campaign: PublicGiftCampaignView;
  themeVars: GiftThemeCssVars;
  methods: GiftMethodOption[];
  guestToken?: string | null;
  companionReturnUrl?: string | null;
}

type Step = "landing" | "amount" | "details" | "method" | "confirm" | "redirecting";

const STEP_ORDER: Step[] = ["landing", "amount", "details", "method", "confirm"];

export function GiftExperience({
  campaign,
  themeVars,
  methods,
  guestToken,
  companionReturnUrl,
}: Props) {
  const { t, locale } = useLocale();
  const moneyLocale = giftMoneyLocale(locale);
  const localizedCampaign = useMemo(() => localizeGiftCampaign(campaign, t), [campaign, t]);
  const [step, setStep] = useState<Step>("landing");
  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [guestName, setGuestName] = useState(campaign.guest?.name ?? "");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [method, setMethod] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const visibleMethods = useMemo(
    () => methods,
    [methods]
  );

  const closed = campaign.status === "CLOSED";

  const goTo = useCallback((next: Step) => {
    setError(null);
    setStep(next);
  }, []);

  const back = useCallback(() => {
    const index = STEP_ORDER.indexOf(step);
    goTo(STEP_ORDER[Math.max(0, index - 1)]);
  }, [step, goTo]);

  const chooseCustomAmount = useCallback(
    (raw: string) => {
      setCustomAmount(raw);
      if (!raw.trim()) {
        setAmountMinor(null);
        return;
      }
      try {
        setAmountMinor(toMinorUnits(raw, campaign.currency));
        setError(null);
      } catch (err) {
        setAmountMinor(null);
        if (err instanceof MoneyError) setError(err.message);
      }
    },
    [campaign.currency]
  );

  const amountError = useMemo(() => {
    if (amountMinor === null) return null;
    if (amountMinor < campaign.minAmountMinor) {
      return t("gift.min_gift", {
        amount: formatMinor(campaign.minAmountMinor, campaign.currency, { locale: moneyLocale }),
      });
    }
    if (campaign.maxAmountMinor && amountMinor > campaign.maxAmountMinor) {
      return t("gift.max_gift", {
        amount: formatMinor(campaign.maxAmountMinor, campaign.currency, { locale: moneyLocale }),
      });
    }
    return null;
  }, [amountMinor, campaign.minAmountMinor, campaign.maxAmountMinor, campaign.currency, moneyLocale, t]);

  const detailsValid =
    (!campaign.requireGuestName || isAnonymous || guestName.trim().length > 1) &&
    (!campaign.requireGuestContact || Boolean(guestPhone.trim()));

  async function submit() {
    if (amountMinor === null || !method) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/gifts/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicToken: campaign.publicToken,
          amountMinor,
          method,
          guestName: isAnonymous ? undefined : guestName.trim() || undefined,
          guestPhone: guestPhone.trim() || undefined,
          guestMessage: guestMessage.trim() || undefined,
          isAnonymous,
          guestToken: guestToken || undefined,
          companionReturnUrl: companionReturnUrl || undefined,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? t("gift.start_failed"));
        setSubmitting(false);
        return;
      }

      // Hand off to the provider. The guest comes back to the status page,
      // which is the only place a success can ever be shown.
      setStep("redirecting");
      window.location.href = payload.data.authorizationUrl;
    } catch {
      setError(t("gift.network"));
      setSubmitting(false);
    }
  }

  return (
    <main className="gift-shell" style={themeVars as React.CSSProperties}>
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 py-10 sm:py-16">
        <header className="text-center">
          <p
            className="text-[11px] uppercase tracking-[0.32em]"
            style={{ color: "var(--gift-color-ink-muted)" }}
          >
            {campaign.event.hostName}
          </p>
          <h1 className="gift-display mt-3 text-3xl leading-tight sm:text-4xl">
            {campaign.event.title}
          </h1>
          <div className="gift-rule mx-auto mt-5 w-32" />
        </header>

        <section className="mt-8 flex-1">
          {closed ? (
            <ClosedNotice reason={localizedCampaign.closedReason} />
          ) : step === "landing" ? (
            <LandingStep campaign={localizedCampaign} onStart={() => goTo("amount")} />
          ) : step === "amount" ? (
            <AmountStep
              campaign={localizedCampaign}
              amountMinor={amountMinor}
              customAmount={customAmount}
              amountError={amountError}
              onPick={(value) => {
                setAmountMinor(value);
                setCustomAmount("");
                setError(null);
              }}
              onCustom={chooseCustomAmount}
              onNext={() => goTo("details")}
              onBack={back}
            />
          ) : step === "details" ? (
            <DetailsStep
              campaign={localizedCampaign}
              guestName={guestName}
              guestPhone={guestPhone}
              guestMessage={guestMessage}
              isAnonymous={isAnonymous}
              valid={detailsValid}
              onChange={(patch) => {
                if (patch.guestName !== undefined) setGuestName(patch.guestName);
                if (patch.guestPhone !== undefined) {
                  setGuestPhone(patch.guestPhone);
                  const detected = detectMethodFromPhone(patch.guestPhone);
                  if (detected && !method) setMethod(detected);
                }
                if (patch.guestMessage !== undefined) setGuestMessage(patch.guestMessage);
                if (patch.isAnonymous !== undefined) setIsAnonymous(patch.isAnonymous);
              }}
              onNext={() => goTo("method")}
              onBack={back}
            />
          ) : step === "method" ? (
            <MethodStep
              methods={visibleMethods}
              selected={method}
              onSelect={setMethod}
              onNext={() => goTo("confirm")}
              onBack={back}
            />
          ) : step === "confirm" ? (
            <ConfirmStep
              campaign={localizedCampaign}
              amountMinor={amountMinor}
              method={visibleMethods.find((m) => m.id === method) ?? null}
              guestName={isAnonymous ? t("gift.anonymous") : guestName}
              submitting={submitting}
              onSubmit={submit}
              onBack={back}
            />
          ) : (
            <RedirectingStep />
          )}

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg px-4 py-3 text-sm"
              style={{
                background: "color-mix(in srgb, #b91c1c 8%, transparent)",
                color: "#b91c1c",
              }}
            >
              {localizeGiftRuntimeMessage(error, t)}
            </p>
          )}
        </section>

        <footer
          className="mt-10 flex flex-col items-center gap-2 text-center text-xs"
          style={{ color: "var(--gift-color-ink-muted)" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3" aria-hidden />
            {localizedCampaign.privacyNote}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3" aria-hidden />
            {t("gift.paystack_secure")}
          </span>
        </footer>
      </div>
    </main>
  );
}

function ClosedNotice({ reason }: { reason: string | null }) {
  const { t } = useLocale();
  return (
    <div className="gift-card gift-step-enter p-8 text-center">
      <Gift className="mx-auto h-8 w-8" style={{ color: "var(--gift-color-accent)" }} aria-hidden />
      <p className="gift-display mt-4 text-xl">{t("gift.closed_title")}</p>
      <p className="mt-2 text-sm" style={{ color: "var(--gift-color-ink-muted)" }}>
        {reason ?? t("gift.closed_thanks")}
      </p>
    </div>
  );
}

function LandingStep({
  campaign,
  onStart,
}: {
  campaign: PublicGiftCampaignView;
  onStart: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="gift-step-enter text-center">
      <div
        className="gift-ribbon mx-auto flex h-24 w-24 items-center justify-center rounded-2xl"
        style={{
          background: "color-mix(in srgb, var(--gift-color-accent) 14%, transparent)",
          border: "1px solid var(--gift-color-border)",
        }}
      >
        <Gift className="h-10 w-10" style={{ color: "var(--gift-color-accent)" }} aria-hidden />
      </div>

      <h2 className="gift-display mt-7 text-2xl">{campaign.title}</h2>
      {campaign.guest?.name && (
        <p className="gift-script mt-2 text-lg" style={{ color: "var(--gift-color-accent)" }}>
          {campaign.guest.name}
        </p>
      )}
      <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--gift-color-ink-muted)" }}>
        {campaign.subtitle}
      </p>
      <p className="mt-5 text-sm leading-relaxed">{campaign.description}</p>
      <p
        className="mt-4 text-xs font-semibold uppercase tracking-[0.16em]"
        style={{ color: "var(--gift-color-accent)" }}
      >
        {t("gift.companion_optional")}
      </p>

      <button type="button" onClick={onStart} className="gift-cta mt-8 w-full px-6 py-4 text-sm font-medium tracking-wide">
        {t("common.continue")}
      </button>
    </div>
  );
}

function AmountStep({
  campaign,
  amountMinor,
  customAmount,
  amountError,
  onPick,
  onCustom,
  onNext,
  onBack,
}: {
  campaign: PublicGiftCampaignView;
  amountMinor: number | null;
  customAmount: string;
  amountError: string | null;
  onPick: (value: number) => void;
  onCustom: (raw: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const { t, locale } = useLocale();
  const moneyLocale = giftMoneyLocale(locale);
  const canContinue = amountMinor !== null && !amountError;

  return (
    <div className="gift-card gift-step-enter p-6">
      <StepHeading title={campaign.amountPrompt} step={1} onBack={onBack} />

      <div className="mt-5 grid grid-cols-2 gap-3">
        {campaign.suggestedAmountsMinor.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onPick(value)}
            data-selected={amountMinor === value && !customAmount}
            aria-pressed={amountMinor === value && !customAmount}
            className="gift-chip px-4 py-4 text-sm font-medium"
          >
            {formatMinor(value, campaign.currency, { withSymbol: false, locale: moneyLocale })}
          </button>
        ))}
      </div>

      {campaign.allowCustomAmount && (
        <div className="mt-5">
          <label htmlFor="gift-custom-amount" className="text-xs uppercase tracking-[0.18em]" style={{ color: "var(--gift-color-ink-muted)" }}>
            {t("gift.or_own")}
          </label>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm" style={{ color: "var(--gift-color-ink-muted)" }}>
              {campaign.currency}
            </span>
            <input
              id="gift-custom-amount"
              inputMode="decimal"
              value={customAmount}
              onChange={(e) => onCustom(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-lg border px-3 py-3 text-base outline-none"
              style={{
                borderColor: "var(--gift-color-border)",
                background: "transparent",
                color: "var(--gift-color-ink)",
              }}
            />
          </div>
        </div>
      )}

      {amountError && (
        <p className="mt-3 text-xs" style={{ color: "#b91c1c" }}>
          {amountError}
        </p>
      )}

      <button
        type="button"
        disabled={!canContinue}
        onClick={onNext}
        className="gift-cta mt-6 flex w-full items-center justify-center gap-2 px-6 py-4 text-sm font-medium"
      >
        {t("common.continue")}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function DetailsStep({
  campaign,
  guestName,
  guestPhone,
  guestMessage,
  isAnonymous,
  valid,
  onChange,
  onNext,
  onBack,
}: {
  campaign: PublicGiftCampaignView;
  guestName: string;
  guestPhone: string;
  guestMessage: string;
  isAnonymous: boolean;
  valid: boolean;
  onChange: (patch: Partial<Record<
    "guestName" | "guestPhone" | "guestMessage",
    string
  >> & { isAnonymous?: boolean }) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="gift-card gift-step-enter p-6">
      <StepHeading title={t("gift.who_from")} step={2} onBack={onBack} />
      <p className="mt-2 text-sm" style={{ color: "var(--gift-color-ink-muted)" }}>
        {t("gift.share_name")}
      </p>

      <div className="mt-5 space-y-4">
        {!isAnonymous && (
          <Field
            id="gift-name"
            label={campaign.requireGuestName ? t("gift.your_name") : t("gift.name_optional")}
            value={guestName}
            onChange={(v) => onChange({ guestName: v })}
            autoComplete="name"
          />
        )}

        <Field
          id="gift-phone"
          label={t("gift.mobile_number")}
          type="tel"
          value={guestPhone}
          onChange={(v) => onChange({ guestPhone: v })}
          autoComplete="tel"
          hint={t("gift.phone_hint")}
        />

        {campaign.allowGuestMessage && (
          <div>
            <label
              htmlFor="gift-message"
              className="text-xs uppercase tracking-[0.18em]"
              style={{ color: "var(--gift-color-ink-muted)" }}
            >
              {campaign.messagePrompt}
            </label>
            <textarea
              id="gift-message"
              rows={3}
              maxLength={500}
              value={guestMessage}
              onChange={(e) => onChange({ guestMessage: e.target.value })}
              className="mt-2 w-full rounded-lg border px-3 py-3 text-sm outline-none"
              style={{
                borderColor: "var(--gift-color-border)",
                background: "transparent",
                color: "var(--gift-color-ink)",
              }}
            />
          </div>
        )}

        {campaign.allowAnonymous && (
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => onChange({ isAnonymous: e.target.checked })}
              className="h-4 w-4"
              style={{ accentColor: "var(--gift-color-accent)" }}
            />
            {t("gift.anonymous_send")}
          </label>
        )}
      </div>

      <button
        type="button"
        disabled={!valid}
        onClick={onNext}
        className="gift-cta mt-6 flex w-full items-center justify-center gap-2 px-6 py-4 text-sm font-medium"
      >
        {t("common.continue")}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {!valid && (
        <p className="mt-3 text-center text-xs" style={{ color: "var(--gift-color-ink-muted)" }}>
          {campaign.requireGuestContact ? t("gift.need_receipt_phone") : t("gift.need_from")}
        </p>
      )}
    </div>
  );
}

function MethodStep({
  methods,
  selected,
  onSelect,
  onNext,
  onBack,
}: {
  methods: GiftMethodOption[];
  selected: string | null;
  onSelect: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="gift-card gift-step-enter p-6">
      <StepHeading title={t("gift.how_pay")} step={3} onBack={onBack} />

      <div className="mt-5 space-y-3">
        {methods.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(m.id)}
            data-selected={selected === m.id}
            aria-pressed={selected === m.id}
            className={`gift-chip flex w-full items-center justify-between px-4 py-4 text-left text-sm ${m.accentClass}`}
          >
            <span className="flex items-center gap-3">
              <GiftNetworkLogo methodId={m.id} className="h-9 w-9 shrink-0 rounded-[0.55rem] bg-white object-contain" />
              <span>
                <span className="font-medium">{localizeGiftMethodLabel(m.id, m.label, t)}</span>
                {m.aka && (
                  <span className="ml-2 text-xs" style={{ color: "var(--gift-color-ink-muted)" }}>
                    {t("gift.formerly", { name: m.aka })}
                  </span>
                )}
              </span>
            </span>
            {selected === m.id && (
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: "var(--gift-color-accent)" }}
                aria-hidden
              />
            )}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={!selected}
        onClick={onNext}
        className="gift-cta mt-6 flex w-full items-center justify-center gap-2 px-6 py-4 text-sm font-medium"
      >
        {t("common.continue")}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function ConfirmStep({
  campaign,
  amountMinor,
  method,
  guestName,
  submitting,
  onSubmit,
  onBack,
}: {
  campaign: PublicGiftCampaignView;
  amountMinor: number | null;
  method: GiftMethodOption | null;
  guestName: string;
  submitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const { t, locale } = useLocale();
  return (
    <div className="gift-card gift-step-enter p-6">
      <StepHeading title={t("gift.confirm_gift")} step={4} onBack={onBack} />

      <dl className="mt-5 space-y-3 text-sm">
        <Row label={t("gift.gift_amount")}>
          <span className="gift-display text-lg">
            {amountMinor !== null
              ? formatMinor(amountMinor, campaign.currency, { locale: giftMoneyLocale(locale) })
              : ", "}
          </span>
        </Row>
        <Row label={t("gift.from")}>{guestName || t("gift.a_guest")}</Row>
        <Row label={t("gift.via")}>
          {method ? localizeGiftMethodLabel(method.id, method.label, t) : t("gift.none")}
        </Row>
      </dl>

      <div className="gift-rule my-6" />

      <button
        type="button"
        disabled={submitting || amountMinor === null || !method}
        onClick={onSubmit}
        className="gift-cta flex w-full items-center justify-center gap-2 px-6 py-4 text-sm font-medium"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("gift.preparing")}
          </>
        ) : (
          <>
            <Gift className="h-4 w-4" aria-hidden />
            {campaign.ctaLabel}
          </>
        )}
      </button>

      <p className="mt-4 text-center text-xs" style={{ color: "var(--gift-color-ink-muted)" }}>
        {t("gift.authorize_note")}
      </p>
    </div>
  );
}

function RedirectingStep() {
  const { t } = useLocale();
  return (
    <div className="gift-card gift-step-enter p-10 text-center">
      <Loader2
        className="mx-auto h-7 w-7 animate-spin"
        style={{ color: "var(--gift-color-accent)" }}
        aria-hidden
      />
      <p className="gift-display mt-5 text-lg">{t("gift.opening_secure")}</p>
      <p className="mt-2 text-sm" style={{ color: "var(--gift-color-ink-muted)" }}>
        {t("gift.dont_close")}
      </p>
    </div>
  );
}

function StepHeading({
  title,
  step,
  onBack,
}: {
  title: string;
  step: number;
  onBack: () => void;
}) {
  const { t } = useLocale();
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label={t("gift.go_back")}
        className="mt-0.5 rounded-full p-1.5"
        style={{ color: "var(--gift-color-ink-muted)" }}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </button>
      <div>
        <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: "var(--gift-color-ink-muted)" }}>
          {t("gift.step_n", { step })}
        </p>
        <h2 className="gift-display mt-1 text-lg">{title}</h2>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="text-xs uppercase tracking-[0.18em]"
        style={{ color: "var(--gift-color-ink-muted)" }}
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full rounded-lg border px-3 py-3 text-base outline-none"
        style={{
          borderColor: "var(--gift-color-border)",
          background: "transparent",
          color: "var(--gift-color-ink)",
        }}
      />
      {hint && (
        <p className="mt-1.5 text-xs" style={{ color: "var(--gift-color-ink-muted)" }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt style={{ color: "var(--gift-color-ink-muted)" }}>{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}
