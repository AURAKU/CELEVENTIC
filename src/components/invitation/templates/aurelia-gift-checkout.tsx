"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Gift,
  Loader2,
  Lock,
  Printer,
  RotateCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { EventGiftType } from "@prisma/client";
import type { PublicGiftCampaignView, PublicGiftPaymentView } from "@/lib/gifts/gift-privacy";
import {
  detectMethodFromPhone,
  listEnabledGiftPaymentMethods,
  type GiftPaymentMethodId,
} from "@/lib/gifts/gift-providers";
import { GiftNetworkLogo } from "@/components/gifts/gift-network-logo";
import {
  DEFAULT_MIN_AMOUNT_MINOR,
  DEFAULT_SUGGESTED_AMOUNTS_MINOR,
  GIFT_TYPE_LABELS,
  getGiftCopy,
} from "@/lib/gifts/gift-copy";
import {
  giftMoneyLocale,
  localizeGiftCampaign,
  localizeGiftDefault,
  localizeGiftMethodLabel,
  localizeGiftRuntimeMessage,
} from "@/lib/gifts/gift-i18n";
import { formatMinor, MoneyError, toMinorUnits } from "@/lib/gifts/money";
import { publicTokenFromGiftUrl } from "@/lib/gifts/gift-placement";
import { useLocale } from "@/components/i18n/locale-provider";
import styles from "./aurelia-editorial-wedding.module.css";

type MethodOption = {
  id: string;
  label: string;
  shortLabel: string;
};

type CheckoutPhase = "form" | "confirming" | "success" | "failed";

const GIFT_REF_KEY = "celeventic.invite-gift.ref";
const GIFT_FETCH_MS = 20000;

async function giftFetch(input: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), GIFT_FETCH_MS);
  try {
    return await fetch(input, {
      cache: "no-store",
      ...init,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

function payloadError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "error" in payload) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string" && error.trim()) return error;
  }
  return fallback;
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function giftReturnPath(fallback?: string | null): string | null {
  if (typeof window !== "undefined") {
    const { pathname, search } = window.location;
    if (pathname.startsWith("/invite/") || pathname.startsWith("/dev/")) {
      return `${pathname}${search}#aurelia-gifts`;
    }
  }
  return fallback ?? null;
}

function readGiftReference(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const fromQuery = (params.get("gift") || params.get("trxref") || params.get("reference") || "").trim();
  if (fromQuery) return fromQuery;
  try {
    return sessionStorage.getItem(GIFT_REF_KEY);
  } catch {
    return null;
  }
}

function rememberGiftReference(reference: string) {
  try {
    sessionStorage.setItem(GIFT_REF_KEY, reference);
  } catch {
    /* private mode */
  }
}

function forgetGiftReference() {
  try {
    sessionStorage.removeItem(GIFT_REF_KEY);
  } catch {
    /* private mode */
  }
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("gift");
  url.searchParams.delete("trxref");
  url.searchParams.delete("reference");
  const next = `${url.pathname}${url.search}#aurelia-gifts`;
  window.history.replaceState({}, "", next);
}

async function loadGiftPayment(reference: string): Promise<PublicGiftPaymentView | null> {
  const verify = await giftFetch("/api/gifts/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference }),
  });
  if (verify.ok) {
    const payload = await verify.json().catch(() => ({}));
    return (payload.data as PublicGiftPaymentView) ?? null;
  }
  const status = await giftFetch(`/api/gifts/status/${encodeURIComponent(reference)}`);
  if (!status.ok) return null;
  const payload = await status.json().catch(() => ({}));
  return (payload.data as PublicGiftPaymentView) ?? null;
}

function invitePlacementQuery(input: {
  inviteLink?: string | null;
  eventId?: string | null;
  guestQrToken?: string | null;
}): URLSearchParams {
  const params = new URLSearchParams();
  const link = input.inviteLink?.trim();
  const eventId = input.eventId?.trim();
  if (link) params.set("link", link);
  else if (typeof window !== "undefined") {
    const path = window.location.pathname;
    const invite = path.match(/^\/invite\/([^/]+)/);
    if (invite?.[1]) params.set("link", decodeURIComponent(invite[1]));
    const dev = path.match(/^\/dev\/([^/]+)/);
    if (dev?.[1]) params.set("link", `preview-${dev[1]}`);
  }
  if (eventId) params.set("eventId", eventId);
  if (input.guestQrToken?.trim()) params.set("g", input.guestQrToken.trim());
  return params;
}

type InvitePlacementPayload = {
  giftUrl?: string;
  qrImageUrl?: string | null;
  title?: string | null;
  ctaLabel?: string | null;
  privacyNote?: string | null;
  campaign?: PublicGiftCampaignView;
  methods?: MethodOption[];
};

async function loadInvitePlacement(
  query: URLSearchParams,
  fallback: string
): Promise<InvitePlacementPayload | null> {
  if (!query.get("link") && !query.get("eventId")) return null;
  const res = await giftFetch(`/api/gifts/invite-placement?${query.toString()}`);
  const payload = await res.json().catch(() => ({}));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(payloadError(payload, fallback));
  return (payload.data as InvitePlacementPayload) ?? null;
}

export function AureliaGiftCheckout({
  giftUrl,
  giftQrImageUrl,
  giftTitle,
  giftSubtitle: _giftSubtitle,
  giftCtaLabel,
  giftPrivacyNote,
  guestQrToken,
  returnPath,
  detailsNote,
  eventId,
  inviteLink,
  collapsible = false,
  coupleNames,
  customAmountOnly = false,
}: {
  giftUrl?: string | null;
  giftQrImageUrl?: string | null;
  giftTitle?: string | null;
  giftSubtitle?: string | null;
  giftCtaLabel?: string | null;
  giftPrivacyNote?: string | null;
  guestName?: string;
  guestQrToken?: string | null;
  returnPath?: string | null;
  detailsNote?: string;
  eventId?: string | null;
  inviteLink?: string | null;
  collapsible?: boolean;
  /** Couple the guest is gifting, used on the thank-you and the retry. */
  coupleNames?: string | null;
  /** Hide the preset amounts and leave only the guest's own figure. */
  customAmountOnly?: boolean;
}) {
  const { t, locale } = useLocale();
  const moneyLocale = giftMoneyLocale(locale);
  const [resolvedGiftUrl, setResolvedGiftUrl] = useState<string | null>(giftUrl ?? null);
  const [resolvedQrImageUrl, setResolvedQrImageUrl] = useState<string | null>(giftQrImageUrl ?? null);
  const token = useMemo(() => publicTokenFromGiftUrl(resolvedGiftUrl), [resolvedGiftUrl]);
  const fallbackMethods = useMemo<MethodOption[]>(
    () =>
      listEnabledGiftPaymentMethods().map((method) => ({
        id: method.id,
        label: method.label,
        shortLabel: method.shortLabel,
      })),
    []
  );

  const [campaign, setCampaign] = useState<PublicGiftCampaignView | null>(null);
  const [methods, setMethods] = useState<MethodOption[]>(fallbackMethods);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [method, setMethod] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(!collapsible);
  const [phase, setPhase] = useState<CheckoutPhase>("form");
  const [payment, setPayment] = useState<PublicGiftPaymentView | null>(null);
  const [keptReceipts, setKeptReceipts] = useState<PublicGiftPaymentView[]>([]);
  const [giftCardPreview, setGiftCardPreview] = useState(false);
  const formAnchorRef = useRef<HTMLDivElement>(null);
  const [checking, setChecking] = useState(false);
  const pollCount = useRef(0);
  const panelId = useId();

  useEffect(() => {
    if (giftUrl) setResolvedGiftUrl(giftUrl);
    if (giftQrImageUrl) setResolvedQrImageUrl(giftQrImageUrl);
  }, [giftUrl, giftQrImageUrl]);

  const applyPlacement = useCallback((data: InvitePlacementPayload) => {
    if (data.giftUrl) setResolvedGiftUrl(data.giftUrl);
    if (data.qrImageUrl) setResolvedQrImageUrl(data.qrImageUrl);
    if (data.campaign) setCampaign(data.campaign);
    if (Array.isArray(data.methods) && data.methods.length) {
      setMethods(data.methods);
    }
  }, []);

  const bootstrapWallet = useCallback(async () => {
    const query = invitePlacementQuery({ inviteLink, eventId, guestQrToken });
    const data = await loadInvitePlacement(query, t("gift.paystack_invite_failed"));
    if (data) applyPlacement(data);
    return publicTokenFromGiftUrl(data?.giftUrl);
  }, [applyPlacement, eventId, guestQrToken, inviteLink, t]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    const run = async () => {
      if (token) {
        if (campaign?.publicToken === token) return;
        const query = guestQrToken ? `?g=${encodeURIComponent(guestQrToken)}` : "";
        const res = await giftFetch(`/api/gifts/campaign/${encodeURIComponent(token)}${query}`);
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload.error || t("gift.wallet_unavailable"));
        if (cancelled) return;
        setCampaign(payload.data.campaign as PublicGiftCampaignView);
        if (Array.isArray(payload.data.methods) && payload.data.methods.length) {
          setMethods(payload.data.methods);
        }
        return;
      }
      const nextToken = await bootstrapWallet();
      if (cancelled) return;
      if (!nextToken) return;
    };

    void run()
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, guestQrToken, bootstrapWallet, t]);

  useEffect(() => {
    if (!collapsible) return;
    const sync = () => {
      if (window.location.hash === "#aurelia-gifts") setOpen(true);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [collapsible]);

  const applyPayment = useCallback((view: PublicGiftPaymentView) => {
    setPayment(view);
    if (view.state === "success") {
      setPhase("success");
      setOpen(true);
      forgetGiftReference();
      return;
    }
    if (view.state === "failed") {
      setPhase("failed");
      setOpen(true);
      return;
    }
    setPhase("confirming");
    setOpen(true);
  }, []);

  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" &&
      new URLSearchParams(window.location.search).get("giftCard") === "1"
    ) {
      setGiftCardPreview(true);
      setPayment({
        reference: "CEVGIFT-EDWINLORDINA26",
        status: "SUCCESS",
        state: "success",
        amountMinor: 5000,
        currency: "GHS",
        giftType: "WEDDING_GIFT",
        createdAt: new Date().toISOString(),
        paidAt: new Date().toISOString(),
        method: "MTN_MOMO",
        guestName: t("gift.a_guest"),
        isAnonymous: false,
        guestMessage: "token for your journey",
        receiptUrl: null,
        companionReturnUrl: null,
        failureReason: null,
      });
      setPhase("success");
      setOpen(true);
      return;
    }
    const reference = readGiftReference();
    if (!reference) return;
    let cancelled = false;
    setPhase("confirming");
    setOpen(true);
    setChecking(true);
    void loadGiftPayment(reference)
      .then((view) => {
        if (cancelled) return;
        if (view) {
          applyPayment(view);
          return;
        }
        setPayment({
          reference,
          status: "FAILED",
          state: "failed",
          amountMinor: 0,
          currency: "GHS",
          giftType: "WEDDING_GIFT",
          createdAt: new Date().toISOString(),
          paidAt: null,
          method: null,
          guestName: null,
          isAnonymous: false,
          receiptUrl: null,
          companionReturnUrl: null,
          failureReason: t("gift.not_found"),
        });
        setPhase("failed");
        setOpen(true);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyPayment, t]);

  useEffect(() => {
    if (phase !== "confirming" || !payment?.reference) return;
    pollCount.current = 0;
    const timer = window.setInterval(() => {
      pollCount.current += 1;
      if (pollCount.current > 40) {
        window.clearInterval(timer);
        return;
      }
      void loadGiftPayment(payment.reference).then((view) => {
        if (view) applyPayment(view);
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [phase, payment?.reference, applyPayment]);

  const currency = campaign?.currency ?? "GHS";
  const suggested = campaign?.suggestedAmountsMinor?.length
    ? campaign.suggestedAmountsMinor
    : DEFAULT_SUGGESTED_AMOUNTS_MINOR;
  const minAmount = campaign?.minAmountMinor ?? DEFAULT_MIN_AMOUNT_MINOR;
  const maxAmount = campaign?.maxAmountMinor ?? null;
  const closed = campaign?.status === "CLOSED";
  const localizedCampaign = campaign ? localizeGiftCampaign(campaign, t) : null;
  const copy = {
    ...getGiftCopy((campaign?.giftType as EventGiftType) || "WEDDING_GIFT"),
  };
  copy.thankYouTitle = localizeGiftDefault(copy.thankYouTitle, t) ?? copy.thankYouTitle;
  copy.thankYouMessage = localizeGiftDefault(copy.thankYouMessage, t) ?? copy.thankYouMessage;

  const amountError = useMemo(() => {
    if (amountMinor === null) return null;
    if (amountMinor < minAmount) {
      return t("gift.min_gift", { amount: formatMinor(minAmount, currency, { locale: moneyLocale }) });
    }
    if (maxAmount && amountMinor > maxAmount) {
      return t("gift.max_gift", { amount: formatMinor(maxAmount, currency, { locale: moneyLocale }) });
    }
    return null;
  }, [amountMinor, minAmount, maxAmount, currency, moneyLocale, t]);

  const chooseCustom = useCallback(
    (raw: string) => {
      setCustomAmount(raw);
      if (!raw.trim()) {
        setAmountMinor(null);
        return;
      }
      try {
        setAmountMinor(toMinorUnits(raw, currency));
        setError(null);
      } catch (err) {
        setAmountMinor(null);
        if (err instanceof MoneyError) setError(err.message);
      }
    },
    [currency]
  );

  async function submit() {
    if (amountMinor === null || amountError || !method) return;
    if (campaign?.requireGuestName !== false && !guestName.trim()) {
      setError(t("gift.need_name"));
      return;
    }
    if (campaign?.requireGuestContact !== false && !guestPhone.trim()) {
      setError(t("gift.need_phone"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      let publicToken = token;
      if (!publicToken) {
        publicToken = await bootstrapWallet().catch(() => null);
      }
      const placement = invitePlacementQuery({ inviteLink, eventId, guestQrToken });
      const res = await giftFetch("/api/gifts/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicToken: publicToken || undefined,
          inviteLink: placement.get("link") || undefined,
          eventId: placement.get("eventId") || undefined,
          amountMinor,
          method,
          guestName: guestName.trim() || undefined,
          guestPhone: guestPhone.trim() || undefined,
          guestMessage: guestMessage.trim() || undefined,
          guestToken: guestQrToken || undefined,
          companionReturnUrl: giftReturnPath(returnPath) || undefined,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = payloadError(payload, t("gift.start_failed"));
        setPayment({
          reference: typeof payload.data?.reference === "string" ? payload.data.reference : "",
          status: "FAILED",
          state: "failed",
          amountMinor: amountMinor ?? 0,
          currency,
          giftType: campaign?.giftType ?? "WEDDING_GIFT",
          createdAt: new Date().toISOString(),
          paidAt: null,
          method,
          guestName: guestName.trim() || null,
          isAnonymous: false,
          receiptUrl: null,
          companionReturnUrl: null,
          failureReason: message,
        });
        setPhase("failed");
        setOpen(true);
        setSubmitting(false);
        return;
      }
      const authorizationUrl = payload.data?.authorizationUrl as string | undefined;
      const reference = payload.data?.reference as string | undefined;
      if (reference) rememberGiftReference(reference);
      if (!authorizationUrl) {
        setError(t("gift.paystack_open_failed"));
        setSubmitting(false);
        return;
      }
      window.location.href = authorizationUrl;
    } catch (err) {
      const message = isAbortError(err)
        ? t("gift.paystack_timeout")
        : t("gift.network");
      setPayment({
        reference: "",
        status: "FAILED",
        state: "failed",
        amountMinor: amountMinor ?? 0,
        currency,
        giftType: campaign?.giftType ?? "WEDDING_GIFT",
        createdAt: new Date().toISOString(),
        paidAt: null,
        method,
        guestName: guestName.trim() || null,
        isAnonymous: false,
        receiptUrl: null,
        companionReturnUrl: null,
        failureReason: message,
      });
      setPhase("failed");
      setOpen(true);
      setSubmitting(false);
    }
  }

  function resetToForm() {
    forgetGiftReference();
    setPayment(null);
    setPhase("form");
    setError(null);
    setSubmitting(false);
    setOpen(true);
  }

  function giftAgain() {
    if (payment?.state === "success") {
      const confirmed = payment;
      setKeptReceipts((current) =>
        current.some((item) => item.reference && item.reference === confirmed.reference)
          ? current
          : [...current, confirmed]
      );
    }
    forgetGiftReference();
    setPayment(null);
    setPhase("form");
    setError(null);
    setSubmitting(false);
    setOpen(true);
    setAmountMinor(null);
    setCustomAmount("");
    setGuestMessage("");
    window.setTimeout(() => {
      formAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  const needsName = campaign?.requireGuestName !== false;
  const needsContact = campaign?.requireGuestContact !== false;
  const canPay = Boolean(
    amountMinor &&
      !amountError &&
      method &&
      !submitting &&
      !closed &&
      (!needsName || guestName.trim()) &&
      (!needsContact || guestPhone.trim())
  );
  const cta =
    localizeGiftDefault(giftCtaLabel, t) ||
    localizedCampaign?.ctaLabel ||
    t("gift.cash_title");
  const qrSrc =
    resolvedQrImageUrl ||
    giftQrImageUrl ||
    (resolvedGiftUrl ? `/api/qr/image?data=${encodeURIComponent(resolvedGiftUrl)}&size=512` : null);
  const outcome = phase !== "form";

  if (closed) {
    return (
      <div className={styles.giftCheckout}>
        {detailsNote ? <p className={styles.giftNote}>{detailsNote}</p> : null}
        <p className={styles.giftStatus}>{localizedCampaign?.closedReason || t("gift.closed")}</p>
      </div>
    );
  }

  const form = (
    <div className={styles.giftPanel} id={panelId} aria-label={localizeGiftDefault(giftTitle, t) || localizedCampaign?.title || t("gift.cash_title_lower")}>
      {loading ? (
        <p className={styles.giftStatus} aria-busy="true">
          {t("gift.connecting")}
        </p>
      ) : null}
      {loadError ? (
        <p className={styles.giftError} role="alert">
          {localizeGiftRuntimeMessage(loadError, t)}
        </p>
      ) : null}

      <p className={styles.giftLabel}>{localizedCampaign?.amountPrompt || t("gift.choose_amount")}</p>
          {customAmountOnly ? null : (
          <div className={styles.giftAmounts}>
            {suggested.map((value) => {
              const selected = amountMinor === value && !customAmount;
              return (
                <button
                  key={value}
                  type="button"
                  className={selected ? styles.giftAmountSelected : styles.giftAmount}
                  aria-pressed={selected}
                  onClick={() => {
                    setAmountMinor(value);
                    setCustomAmount("");
                    setError(null);
                  }}
                >
                  {formatMinor(value, currency, { withSymbol: false, locale: moneyLocale })}
                </button>
              );
            })}
          </div>
          )}
          {(customAmountOnly || (campaign?.allowCustomAmount ?? true)) ? (
            <label className={styles.giftField}>
              <span>{customAmountOnly ? t("gift.enter_amount", { currency }) : t("gift.or_own_amount", { currency })}</span>
              <input
                inputMode="decimal"
                value={customAmount}
                placeholder="0.00"
                onChange={(event) => chooseCustom(event.target.value)}
              />
            </label>
          ) : null}
          {amountError ? (
            <p className={styles.giftError} role="alert">
              {amountError}
            </p>
          ) : null}

          <label className={styles.giftField}>
            <span>{t("gift.your_name")}</span>
            <input
              value={guestName}
              autoComplete="name"
              placeholder={t("gift.name_placeholder")}
              onChange={(event) => setGuestName(event.target.value)}
            />
          </label>
          <label className={styles.giftField}>
            <span>{t("gift.mobile_number")}</span>
            <input
              type="tel"
              autoComplete="tel"
              value={guestPhone}
              placeholder="0XX XXX XXXX"
              onChange={(event) => {
                setGuestPhone(event.target.value);
                const detected = detectMethodFromPhone(event.target.value);
                if (detected) setMethod(detected);
              }}
            />
          </label>
          {(campaign?.allowGuestMessage ?? true) ? (
            <label className={styles.giftField}>
              <span>{localizedCampaign?.messagePrompt || t("gift.note_couple")}</span>
              <textarea
                rows={3}
                maxLength={500}
                value={guestMessage}
                placeholder={t("gift.optional_blessing")}
                onChange={(event) => setGuestMessage(event.target.value)}
              />
            </label>
          ) : null}

          <p className={styles.giftLabel}>{t("gift.pay_with")}</p>
          <div className={styles.giftMethods}>
            {methods.map((option) => {
                const selected = method === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={selected ? styles.giftMethodSelected : styles.giftMethod}
                    aria-pressed={selected}
                    onClick={() => setMethod(option.id as GiftPaymentMethodId)}
                  >
                    <GiftNetworkLogo methodId={option.id} className={styles.giftMethodLogo} />
                    <span>{localizeGiftMethodLabel(option.id, option.shortLabel, t, true)}</span>
                  </button>
                );
              })}
          </div>

          {error ? (
            <p className={styles.giftError} role="alert">
              {localizeGiftRuntimeMessage(error, t)}
            </p>
          ) : null}

          <button type="button" className={styles.giftPay} disabled={!canPay} onClick={() => void submit()}>
            {submitting ? <Loader2 className={styles.giftSpin} aria-hidden /> : <Gift size={15} aria-hidden />}
            {submitting ? t("gift.opening_paystack") : cta}
          </button>

          <p className={styles.giftPrivacy}>
            <Lock size={12} aria-hidden />
            {localizeGiftDefault(giftPrivacyNote, t) || localizedCampaign?.privacyNote || t("invite.gift_private")}
          </p>
          <p className={styles.giftPrivacy}>
            <ShieldCheck size={12} aria-hidden />
            {t("gift.paystack_secure")}
          </p>
    </div>
  );

  return (
    <div className={`${styles.giftCheckout}${collapsible && !open ? ` ${styles.giftCheckoutFolded}` : ""}`}>
      {detailsNote && phase === "form" ? <p className={styles.giftNote}>{detailsNote}</p> : null}
      {collapsible && phase === "form" ? (
        <button
          type="button"
          className={styles.giftToggle}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <span>{open ? t("gift.hide_form") : cta}</span>
          <ChevronDown
            size={18}
            className={open ? styles.giftChevronOpen : styles.giftChevron}
            aria-hidden
          />
        </button>
      ) : null}
      {open || outcome ? (
        <>
          {phase === "form" && qrSrc ? (
            <a
              className={styles.albumQr}
              href={resolvedGiftUrl || "#aurelia-gifts"}
              target={resolvedGiftUrl ? "_blank" : undefined}
              rel={resolvedGiftUrl ? "noopener noreferrer" : undefined}
              aria-label={t("gift.scan_send")}
            >
              <img src={qrSrc} alt="" width={512} height={512} decoding="async" />
              <p>{t("gift.scan_send")}</p>
            </a>
          ) : null}
          {keptReceipts.map((receipt) => (
            <SuccessPanel
              key={receipt.reference || receipt.createdAt}
              payment={receipt}
              copy={copy}
              eventTitle={campaign?.event.title}
              hostName={campaign?.event.hostName}
              methods={methods}
              coupleNames={coupleNames}
              onGiftAgain={giftAgain}
            />
          ))}
          {phase === "form" ? <div ref={formAnchorRef}>{form}</div> : null}
          {phase === "confirming" ? (
            <ConfirmingPanel
              payment={payment}
              checking={checking}
              onCheck={() => {
                if (!payment?.reference) return;
                setChecking(true);
                void loadGiftPayment(payment.reference)
                  .then((view) => {
                    if (view) applyPayment(view);
                  })
                  .finally(() => setChecking(false));
              }}
              onBack={resetToForm}
            />
          ) : null}
          {phase === "success" && payment ? (
            <>
              {giftCardPreview ? (
                <p className={styles.giftPreviewNote}>
                  {t("gift.card_preview")}
                </p>
              ) : null}
              <SuccessPanel
                payment={payment}
                copy={copy}
                eventTitle={campaign?.event.title}
                hostName={campaign?.event.hostName}
                methods={methods}
                coupleNames={coupleNames}
                onGiftAgain={giftAgain}
              />
            </>
          ) : null}
          {phase === "failed" && payment ? (
            <FailedPanel payment={payment} onRetry={resetToForm} coupleNames={coupleNames} />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ConfirmingPanel({
  payment,
  checking,
  onCheck,
  onBack,
}: {
  payment: PublicGiftPaymentView | null;
  checking: boolean;
  onCheck: () => void;
  onBack: () => void;
}) {
  const { t, locale } = useLocale();
  return (
    <div className={styles.giftOutcome} role="status" aria-live="polite">
      <Loader2 className={styles.giftSpinLg} aria-hidden />
      <p className={styles.giftKicker}>{t("gift.just_a_moment")}</p>
      <h3 className={styles.giftThankYou}>{t("gift.confirming")}</h3>
      <p className={styles.giftOutcomeCopy}>{t("gift.confirming_body")}</p>
      {payment ? (
        <p className={styles.giftAmountHero}>
          {formatMinor(payment.amountMinor, payment.currency, { locale: giftMoneyLocale(locale) })}
        </p>
      ) : null}
      <button type="button" className={styles.giftSecondary} disabled={checking} onClick={onCheck}>
        <RotateCw size={15} aria-hidden />
        {checking ? t("gift.checking") : t("gift.check_again")}
      </button>
      <button type="button" className={styles.giftSecondary} onClick={onBack}>
        {t("gift.back_to_form")}
      </button>
    </div>
  );
}

function SuccessPanel({
  payment,
  copy,
  eventTitle,
  hostName,
  methods,
  coupleNames,
  onGiftAgain,
}: {
  payment: PublicGiftPaymentView;
  copy: ReturnType<typeof getGiftCopy>;
  eventTitle?: string;
  hostName?: string;
  methods: MethodOption[];
  coupleNames?: string | null;
  onGiftAgain?: () => void;
}) {
  const { t, locale } = useLocale();
  const moneyLocale = giftMoneyLocale(locale);
  const couple = coupleNames?.trim();
  const method = methods.find((item) => item.id === payment.method);
  const methodLabel = localizeGiftMethodLabel(
    payment.method || "",
    method?.label || method?.shortLabel || payment.method || t("gift.mobile_money"),
    t
  );
  const giftType =
    localizeGiftDefault(
      GIFT_TYPE_LABELS[(payment.giftType as EventGiftType) || "WEDDING_GIFT"] || "Gift",
      t
    ) || t("gift.type_gift");
  const paidAt = payment.paidAt || payment.createdAt;
  const note = payment.guestMessage?.trim();
  const celebration = Array.from(
    new Set(
      [eventTitle, hostName]
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value))
    )
  );
  const dateLocale = locale === "zh" ? "zh-CN" : locale === "fr" ? "fr-FR" : "en-GB";

  function saveCard() {
    document.body.classList.add("celeventic-printing-gift");
    const clear = () => document.body.classList.remove("celeventic-printing-gift");
    window.addEventListener("afterprint", clear, { once: true });
    window.setTimeout(clear, 2000);
    window.print();
  }

  return (
    <article
      className={`${styles.giftGratitude} celeventic-gift-card`}
      role="status"
      aria-live="polite"
    >
      <span className={styles.giftSuccessMark} aria-hidden>
        <CheckCircle2 size={34} />
      </span>
      <p className={styles.giftKicker}>{t("gift.with_gratitude")}</p>
      <h3 className={styles.giftThankYou}>{copy.thankYouTitle}</h3>
      <p className={styles.giftOutcomeCopy}>
        {couple ? t("gift.couple_receive", { couple }) : copy.thankYouMessage}
      </p>
      <p className={styles.giftOutcomeCopy}>{t("gift.receipt_keep")}</p>
      <p className={styles.giftAmountHero}>{formatMinor(payment.amountMinor, payment.currency, { locale: moneyLocale })}</p>
      <div className={styles.giftOrnament} aria-hidden>
        <span />
      </div>
      {note ? (
        <>
          <p className={styles.giftKeepsakeLabel}>{t("gift.your_note")}</p>
          <blockquote className={styles.giftKeepsakeNote}>&ldquo;{note}&rdquo;</blockquote>
        </>
      ) : null}
      <dl className={styles.giftReceipt}>
        <div>
          <dt>{t("gift.from")}</dt>
          <dd>{payment.isAnonymous ? t("gift.anonymous") : payment.guestName || t("gift.a_guest")}</dd>
        </div>
        {celebration.length ? (
          <div>
            <dt>{t("gift.celebration")}</dt>
            <dd>{celebration.join(" · ")}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t("gift.gift_label")}</dt>
          <dd>{giftType}</dd>
        </div>
        <div>
          <dt>{t("gift.paid_with")}</dt>
          <dd>{methodLabel}</dd>
        </div>
        <div>
          <dt>{t("gift.date")}</dt>
          <dd>
            {new Date(paidAt).toLocaleString(dateLocale, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </dd>
        </div>
        {payment.reference ? (
          <div>
            <dt>{t("gift.reference")}</dt>
            <dd className={styles.giftReceiptReference}>{payment.reference}</dd>
          </div>
        ) : null}
      </dl>
      <p className={styles.giftBlessing}>{t("gift.blessing")}</p>
      <div className={`${styles.giftOutcomeActions} celeventic-gift-card-actions`}>
        <button type="button" className={styles.giftPay} onClick={saveCard}>
          <Printer size={15} aria-hidden />
          {t("gift.save_card")}
        </button>
        {onGiftAgain ? (
          <button type="button" className={styles.giftSecondary} onClick={onGiftAgain}>
            <Gift size={15} aria-hidden />
            {t("gift.send_again")}
          </button>
        ) : null}
        {payment.receiptUrl ? (
          <a className={styles.giftSecondary} href={payment.receiptUrl} target="_blank" rel="noopener noreferrer">
            {t("gift.open_receipt")}
          </a>
        ) : null}
      </div>
      <p className={styles.giftPrivacy}>
        <ShieldCheck size={12} aria-hidden />
        {t("gift.card_private")}
      </p>
    </article>
  );
}

function FailedPanel({
  payment,
  onRetry,
  coupleNames,
}: {
  payment: PublicGiftPaymentView;
  onRetry: () => void;
  coupleNames?: string | null;
}) {
  const { t, locale } = useLocale();
  const mismatch = payment.failureReason?.toLowerCase().includes("mismatch");
  const couple = coupleNames?.trim();
  const reason = payment.failureReason?.trim();
  return (
    <div className={styles.giftOutcome} role="alert">
      <span className={styles.giftFailedMark} aria-hidden>
        <XCircle size={34} />
      </span>
      <p className={styles.giftKicker}>{t("gift.still_with_you")}</p>
      <h3 className={styles.giftThankYou}>{t("gift.did_not_go")}</h3>
      <p className={styles.giftOutcomeCopy}>
        {mismatch
          ? t("gift.mismatch")
          : reason
            ? localizeGiftRuntimeMessage(reason, t)
            : couple
              ? t("gift.nothing_taken_couple", { couple })
              : t("gift.nothing_taken")}
      </p>
      {!mismatch && reason && couple ? (
        <p className={styles.giftOutcomeCopy}>{t("gift.nothing_taken_couple", { couple })}</p>
      ) : null}
      {payment.amountMinor ? (
        <p className={styles.giftOutcomeMeta}>
          {formatMinor(payment.amountMinor, payment.currency, { locale: giftMoneyLocale(locale) })}
          {payment.reference ? ` · ${payment.reference}` : ""}
        </p>
      ) : null}
      <button type="button" className={styles.giftPay} onClick={onRetry}>
        <RotateCw size={15} aria-hidden />
        {t("gift.try_again")}
      </button>
    </div>
  );
}
