"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Filter,
  Lock,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  EcosystemBottomSheet,
  EcosystemEmptyState,
  EcosystemErrorState,
  EcosystemSkeleton,
  EcosystemStatusBadge,
  EcosystemTouchButton,
} from "@/components/ecosystem/ecosystem-primitives";
import { useLocale } from "@/components/i18n/locale-provider";
import { CELEPAY_PRODUCT_NAME, celepayCopy } from "@/lib/fintech/celepay-wallet";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { celepalmCopy } from "@/lib/celepalm/copy";

interface SummaryData {
  environment: "SANDBOX";
  liveFinancialEnabled: boolean;
  sandboxTopUpAllowed: boolean;
  currency: string;
  buckets: {
    availableMinor: string;
    pendingMinor: string;
    reservedMinor: string;
    restrictedMinor: string;
    totalMinor: string;
  };
  statuses: Record<"AVAILABLE" | "PENDING" | "RESERVED" | "RESTRICTED", string>;
  pinStatus: {
    hasPin: boolean;
    lockedUntil: string | null;
    failedAttempts: number;
  };
  receiveQrPayload: string;
}

interface ResolvedRecipient {
  immutableUserId: string;
  accountType: "PERSONAL_USER" | "VERIFIED_MERCHANT";
  displayName: string;
  verifiedHandle: string | null;
  maskedHint: string;
  lookupMethod: string;
  resolvedAtIso: string;
}

interface TransactionItem {
  id: string;
  reference: string;
  txType: string;
  status: string;
  currency: string;
  directionForUser: "OUTBOUND" | "INBOUND" | "INTERNAL";
  principalMinor: string;
  platformFeeMinor: string;
  totalDebitMinor: string;
  senderUserId: string | null;
  recipientUserId: string | null;
  recipientDisplayName: string | null;
  note: string | null;
  journalEntryId: string | null;
  createdAt: string;
  completedAt: string | null;
}

interface AuthoritativeReceipt {
  receiptType: string;
  isConfirmedSuccess: boolean;
  transactionId: string;
  reference: string;
  correlationId: string;
  environment: string;
  txType: string;
  status: string;
  currency: string;
  principalMinor: string;
  platformFeeMinor: string;
  providerFeeMinor: string;
  merchantFeeMinor: string;
  taxMinor: string;
  fxFeeMinor: string;
  waivedFeeMinor: string;
  totalDebitMinor: string;
  recipientCreditMinor: string;
  senderUserId: string | null;
  recipientUserId: string | null;
  recipientDisplayName: string | null;
  journalEntryId: string | null;
  reversalJournalId: string | null;
  note: string | null;
  createdAt: string;
  completedAt: string | null;
}

function formatMinor(minorStr: string | number, currency = "GHS", hidden = false): string {
  if (hidden) return `${currency} •••••`;
  const val = Number(minorStr) / 100;
  return `${currency} ${val.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CeleWalletClient({
  userId,
  userName,
  initialAction,
  initialRecipient,
}: {
  userId: string;
  userName: string;
  /** Deep-link from /dashboard/celepay?action=send|receive|add */
  initialAction?: string | null;
  /** Receive QR payload from /pay/r/{token}. Never auto-debits. */
  initialRecipient?: string | null;
}) {
  const { locale, t } = useLocale();
  const product = CELEPAY_PRODUCT_NAME;
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [serviceUnavailable, setServiceUnavailable] = useState(false);
  const [hideBalances, setHideBalances] = useState(false);

  const [activeTab, setActiveTab] = useState<"overview" | "history" | "security">("overview");

  // Transactions + Filters
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingTx, setLoadingTx] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterSearch, setFilterSearch] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Send sheet
  const [sendOpen, setSendOpen] = useState(false);
  const [recipientInput, setRecipientInput] = useState("");
  const [resolvedRecipient, setResolvedRecipient] = useState<ResolvedRecipient | null>(null);
  const [resolvingRecipient, setResolvingRecipient] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendIdempotencyKey, setSendIdempotencyKey] = useState<string>("");

  // Receive sheet
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Receipt sheet
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<AuthoritativeReceipt | null>(null);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  // PIN Settings form
  const [newPin, setNewPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  // Sandbox Top-Up
  const [fundingSandbox, setFundingSandbox] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const amountMinor = useMemo(() => {
    const parsed = Number.parseFloat(amountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100);
  }, [amountInput]);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError(null);
    setServiceUnavailable(false);
    try {
      const res = await fetch("/api/v2/celewallet/summary", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        const code = typeof data?.code === "string" ? data.code : null;
        setSummaryError(
          data?.error || celepayCopy("summaryError", locale, { product: CELEPAY_PRODUCT_NAME })
        );
        setServiceUnavailable(
          res.status === 503 ||
            code === "DATABASE_UNAVAILABLE" ||
            /database|CELEWALLET_DATABASE_URL|unavailable/i.test(String(data?.error ?? ""))
        );
        setSummary(null);
      } else {
        setSummary(data.data);
        setServiceUnavailable(false);
      }
    } catch {
      setSummaryError(celepayCopy("networkError", locale, { product: CELEPAY_PRODUCT_NAME }));
      setServiceUnavailable(true);
      setSummary(null);
    } finally {
      setLoadingSummary(false);
    }
  }, [locale]);

  const loadTransactions = useCallback(
    async (cursorParam?: string | null) => {
      setLoadingTx(true);
      try {
        const sp = new URLSearchParams();
        sp.set("limit", "15");
        if (cursorParam) sp.set("cursor", cursorParam);
        if (filterStatus) sp.set("status", filterStatus);
        if (filterType) sp.set("txType", filterType);
        if (filterSearch.trim()) sp.set("search", filterSearch.trim());
        if (filterDateFrom) sp.set("dateFrom", filterDateFrom);
        if (filterDateTo) sp.set("dateTo", filterDateTo);

        const res = await fetch(`/api/v2/celewallet/transactions?${sp.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok && data?.data) {
          if (cursorParam) {
            setTransactions((prev) => [...prev, ...data.data.items]);
          } else {
            setTransactions(data.data.items);
          }
          setNextCursor(data.data.nextCursor);
        }
      } finally {
        setLoadingTx(false);
      }
    },
    [filterDateFrom, filterDateTo, filterSearch, filterStatus, filterType]
  );

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    setPasskeyAvailable(browserSupportsWebAuthn());
  }, []);

  useEffect(() => {
    void loadTransactions(null);
  }, [loadTransactions]);

  function openSendModal() {
    setSendError(null);
    setResolvedRecipient(null);
    setRecipientInput("");
    setAmountInput("");
    setNoteInput("");
    setPinInput("");
    setSendIdempotencyKey(
      typeof crypto !== "undefined" && crypto.randomUUID
        ? `cw-${crypto.randomUUID()}`
        : `cw-${Date.now()}-${Math.random().toString(16).slice(2)}`
    );
    setSendOpen(true);
  }

  useEffect(() => {
    const action = (initialAction ?? "").trim().toLowerCase();
    if (action === "receive") setReceiveOpen(true);
    if (action === "send") {
      openSendModal();
      const qr = (initialRecipient ?? "").trim();
      if (qr) setRecipientInput(qr);
    }
    if (action === "add") {
      setActiveTab("overview");
      requestAnimationFrame(() => {
        document.getElementById("celepay-add-money")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    // Deep-link once on mount from the CelePay dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAction, initialRecipient]);

  async function handleResolveRecipient() {
    setSendError(null);
    setResolvedRecipient(null);
    if (!recipientInput.trim()) {
      setSendError("Enter a CeleYou @handle, CeleID, verified phone, or Receive QR.");
      return;
    }
    setResolvingRecipient(true);
    try {
      const res = await fetch(
        `/api/v2/celewallet/recipient?identifier=${encodeURIComponent(recipientInput.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setSendError(data?.error || "Recipient could not be verified.");
      } else {
        setResolvedRecipient(data.data);
      }
    } catch {
      setSendError("Unable to verify recipient right now.");
    } finally {
      setResolvingRecipient(false);
    }
  }

  async function handleExecuteTransfer(e: React.FormEvent) {
    e.preventDefault();
    setSendError(null);
    if (!resolvedRecipient) {
      setSendError("Verify recipient identity before sending.");
      return;
    }
    if (amountMinor <= 0) {
      setSendError("Enter a valid transfer amount.");
      return;
    }
    if (!/^\d{4,6}$/.test(pinInput)) {
      setSendError("Enter your 4–6 digit Payment PIN to authorize.");
      return;
    }

    setSending(true);
    try {
      const pinRes = await fetch("/api/v2/celewallet/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "authorize_transfer",
          pin: pinInput,
          recipientUserId: resolvedRecipient.immutableUserId,
          amountMinor,
          currency: summary?.currency || "GHS",
        }),
      });
      const pinData = await pinRes.json();
      if (!pinRes.ok) {
        setSendError(pinData?.error || "Payment PIN authorization failed.");
        return;
      }

      const txRes = await fetch("/api/v2/celewallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientUserId: resolvedRecipient.immutableUserId,
          amountMinor,
          currency: summary?.currency || "GHS",
          idempotencyKey: sendIdempotencyKey,
          authorizationToken: pinData.data.authorizationToken,
          note: noteInput.trim() || null,
        }),
      });
      const txData = await txRes.json();
      if (!txRes.ok) {
        setSendError(txData?.error || "Transfer failed.");
        return;
      }

      setSendOpen(false);
      setBannerMessage(
        `Transfer completed: ${formatMinor(txData.data.principalMinor, txData.data.currency)} sent to ${resolvedRecipient.displayName} (Fee: GHS 0.00).`
      );
      await Promise.all([loadSummary(), loadTransactions(null)]);
      await openReceipt(txData.data.transactionId);
    } catch {
      setSendError("Network timeout during transfer. Check history before retrying.");
    } finally {
      setSending(false);
    }
  }

  async function handlePasskeyTransfer() {
    setSendError(null);
    if (!resolvedRecipient) {
      setSendError("Verify recipient identity before sending.");
      return;
    }
    if (amountMinor <= 0) {
      setSendError("Enter a valid transfer amount.");
      return;
    }
    setSending(true);
    try {
      const optionsRes = await fetch("/api/v2/celewallet/authorize/passkey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "options",
          recipientUserId: resolvedRecipient.immutableUserId,
          amountMinor,
          currency: summary?.currency || "GHS",
        }),
      });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) {
        setSendError(optionsBody?.error || t("security.passkey_unavailable"));
        return;
      }
      const assertion = await startAuthentication({ optionsJSON: optionsBody.data.options });
      const verifyRes = await fetch("/api/v2/celewallet/authorize/passkey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          recipientUserId: resolvedRecipient.immutableUserId,
          amountMinor,
          currency: summary?.currency || "GHS",
          response: assertion,
          expectedChallenge: optionsBody.data.options.challenge,
        }),
      });
      const verifyBody = await verifyRes.json();
      if (!verifyRes.ok) {
        setSendError(verifyBody?.error || t("security.passkey_unavailable"));
        return;
      }
      const txRes = await fetch("/api/v2/celewallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientUserId: resolvedRecipient.immutableUserId,
          amountMinor,
          currency: summary?.currency || "GHS",
          idempotencyKey: sendIdempotencyKey,
          authorizationToken: verifyBody.data.authorizationToken,
          note: noteInput.trim() || null,
        }),
      });
      const txData = await txRes.json();
      if (!txRes.ok) {
        setSendError(txData?.error || "Transfer failed.");
        return;
      }
      setSendOpen(false);
      setBannerMessage(
        `Transfer completed: ${formatMinor(txData.data.principalMinor, txData.data.currency)} sent to ${resolvedRecipient.displayName} (Fee: GHS 0.00).`
      );
      await Promise.all([loadSummary(), loadTransactions(null)]);
      await openReceipt(txData.data.transactionId);
    } catch {
      setSendError(t("security.passkey_unavailable"));
    } finally {
      setSending(false);
    }
  }

  async function openReceipt(transactionId: string) {
    setReceiptOpen(true);
    setLoadingReceipt(true);
    setActiveReceipt(null);
    try {
      const res = await fetch(
        `/api/v2/celewallet/transactions/${encodeURIComponent(transactionId)}/receipt`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) {
        setActiveReceipt(data.data);
      }
    } finally {
      setLoadingReceipt(false);
    }
  }

  async function handleSandboxTopUp() {
    setFundingSandbox(true);
    setBannerMessage(null);
    try {
      const res = await fetch("/api/v2/celewallet/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMinor: 5000,
          currency: "GHS",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBannerMessage("Added GHS 50.00 SANDBOX test funds to Available balance (no real money).");
        await Promise.all([loadSummary(), loadTransactions(null)]);
      } else {
        setSummaryError(data?.error || "We couldn’t add practice money. Please try again.");
      }
    } finally {
      setFundingSandbox(false);
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    setPinMessage(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinError("Payment PIN must be 4–6 digits and avoid obvious patterns.");
      return;
    }
    setSavingPin(true);
    try {
      const hasPin = Boolean(summary?.pinStatus.hasPin);
      const res = await fetch("/api/v2/celewallet/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          hasPin
            ? { action: "change", currentPin, newPin }
            : { action: "create", pin: newPin }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setPinError(data?.error || "Failed to save Payment PIN.");
      } else {
        setPinMessage(hasPin ? "Payment PIN updated securely." : "Payment PIN created securely.");
        setCurrentPin("");
        setNewPin("");
        await loadSummary();
      }
    } finally {
      setSavingPin(false);
    }
  }

  async function copyValue(label: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedMsg(`${label} copied`);
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      setCopiedMsg("Copy unavailable on this browser");
    }
  }

  const recipientFieldId = useId();
  const amountFieldId = useId();
  const pinFieldId = useId();
  const noteFieldId = useId();
  const currentPinFieldId = useId();
  const newPinFieldId = useId();

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Explicit Sandbox Environment Banner */}
      <div
        role="region"
        aria-label="Practice wallet status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-3 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
      >
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Practice balance</p>
            <p className="text-xs opacity-90">
              Try send and receive here. Bank deposits and withdrawals open when your account is approved.
            </p>
          </div>
        </div>
        <EcosystemStatusBadge tone="warning">Practice</EcosystemStatusBadge>
      </div>

      {bannerMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{bannerMessage}</span>
        </div>
      )}

      {serviceUnavailable ? (
        <section
          aria-label={celepayCopy("serviceStatusLabel", locale, { product })}
          className="space-y-4 rounded-3xl border border-amber-200 bg-amber-50/80 p-5 dark:border-amber-900/50 dark:bg-amber-950/30"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-200">
                Service status
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {celepayCopy("unavailableTitle", locale, { product })}
              </h2>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                Balances can’t be shown until your wallet is available again. Nothing is filled in while it’s offline.
              </p>
            </div>
            <EcosystemStatusBadge tone="gated">Real money not available</EcosystemStatusBadge>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 text-sm text-slate-700 dark:text-slate-300">
            <li className="rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 dark:border-amber-900/40 dark:bg-slate-950/40">
              Balance — unavailable right now
            </li>
            <li className="rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 dark:border-amber-900/40 dark:bg-slate-950/40">
              Send and receive — unavailable right now
            </li>
            <li className="rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 dark:border-amber-900/40 dark:bg-slate-950/40">
              History — unavailable right now
            </li>
            <li className="rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 dark:border-amber-900/40 dark:bg-slate-950/40">
              Real-money payments — not available
            </li>
          </ul>
          <EcosystemTouchButton variant="secondary" onClick={() => void loadSummary()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Check again
          </EcosystemTouchButton>
        </section>
      ) : null}

      {summaryError && !serviceUnavailable && (
        <EcosystemErrorState
          title={celepayCopy("loadErrorTitle", locale, { product })}
          message={summaryError}
          onRetry={() => void loadSummary()}
        />
      )}

      {/* Primary Balance Card */}
      <section
        aria-label="Wallet balances"
        className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-[#094D49] p-5 text-white shadow-xl sm:p-6 dark:border-slate-800"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-teal-200/90">
              {celepayCopy("personalWallet", locale, { name: userName, product })}
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              {serviceUnavailable
                ? "Unavailable"
                : loadingSummary || !summary
                  ? "…"
                  : formatMinor(summary.buckets.availableMinor, summary.currency, hideBalances)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {serviceUnavailable ? "No balance while your wallet is offline" : "Available practice balance"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHideBalances((v) => !v)}
              aria-pressed={hideBalances}
              aria-label={hideBalances ? "Reveal wallet balances" : "Hide wallet balances"}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            >
              {hideBalances ? (
                <>
                  <Eye className="h-4 w-4 mr-1.5" aria-hidden="true" /> Show
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4 mr-1.5" aria-hidden="true" /> Hide
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4 Independent Accounting Buckets */}
        {loadingSummary || !summary ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <EcosystemSkeleton className="h-16 bg-white/10" />
            <EcosystemSkeleton className="h-16 bg-white/10" />
            <EcosystemSkeleton className="h-16 bg-white/10" />
            <EcosystemSkeleton className="h-16 bg-white/10" />
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-[11px] text-teal-200">Available</p>
              <p className="mt-0.5 text-sm font-semibold">
                {formatMinor(summary.buckets.availableMinor, summary.currency, hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-[11px] text-slate-300">Pending</p>
              <p className="mt-0.5 text-sm font-semibold">
                {formatMinor(summary.buckets.pendingMinor, summary.currency, hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-[11px] text-slate-300">Reserved</p>
              <p className="mt-0.5 text-sm font-semibold">
                {formatMinor(summary.buckets.reservedMinor, summary.currency, hideBalances)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-[11px] text-amber-200">Restricted</p>
              <p className="mt-0.5 text-sm font-semibold">
                {formatMinor(summary.buckets.restrictedMinor, summary.currency, hideBalances)}
              </p>
            </div>
          </div>
        )}

        {/* Primary One-Handed Action Bar (44px+ targets) */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <EcosystemTouchButton
            variant="primary"
            onClick={openSendModal}
            className="bg-[#0FA8A0] text-slate-950 hover:bg-[#14C2B9] font-semibold"
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            Send Money
          </EcosystemTouchButton>

          <EcosystemTouchButton
            variant="secondary"
            onClick={() => setReceiveOpen(true)}
            className="bg-white/15 text-white border-white/20 hover:bg-white/25 dark:bg-white/15 dark:text-white dark:border-white/20"
          >
            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
            Receive
          </EcosystemTouchButton>

          {summary?.sandboxTopUpAllowed && (
            <EcosystemTouchButton
              variant="secondary"
              loading={fundingSandbox}
              onClick={() => void handleSandboxTopUp()}
              className="bg-amber-400/20 text-amber-100 border-amber-300/30 hover:bg-amber-400/30 dark:bg-amber-400/20 dark:text-amber-100"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              Add GHS 50 practice money
            </EcosystemTouchButton>
          )}

          <EcosystemTouchButton
            variant="secondary"
            onClick={() => setActiveTab("security")}
            className="bg-white/10 text-white border-white/15 hover:bg-white/20 dark:bg-white/10 dark:text-white"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {summary?.pinStatus.hasPin ? "PIN Active" : "Set PIN"}
          </EcosystemTouchButton>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label={celepayCopy("sectionsLabel", locale, { product })}
        className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
      >
        {(
          [
            { id: "overview", label: "Overview" },
            { id: "history", label: "Transactions" },
            { id: "security", label: "Security" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] ${
              activeTab === tab.id
                ? "bg-[#0B8A83] text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Honestly Gated Rail Cards */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div
              id="celepay-add-money"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {celepayCopy("depositsGated", locale)}
                </span>
                <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Opens when your account is approved for deposits.
              </p>
              <EcosystemTouchButton
                variant="secondary"
                disabled
                fullWidth
                className="mt-3"
              >
                {celepayCopy("gatedUnavailable", locale)}
              </EcosystemTouchButton>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {celepayCopy("withdrawalsGated", locale)}
                </span>
                <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                {celepayCopy("payoutsGated", locale, { product })}
              </p>
              <EcosystemTouchButton
                variant="secondary"
                disabled
                fullWidth
                className="mt-3"
              >
                {celepayCopy("gatedUnavailable", locale)}
              </EcosystemTouchButton>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Internal Transfers
                </span>
                <EcosystemStatusBadge tone="success">GHS 0.00 FEE</EcosystemStatusBadge>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                {celepayCopy("internalTransfers", locale, { product })}
              </p>
              <EcosystemTouchButton
                variant="primary"
                onClick={openSendModal}
                fullWidth
                className="mt-3"
              >
                Send Now
              </EcosystemTouchButton>
            </div>
          </div>

          {/* Recent Transactions Preview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Ledger Activity
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className="min-h-[44px] px-2 text-sm font-medium text-[#0B8A83] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {transactions.length === 0 ? (
                <EcosystemEmptyState
                  title={celepayCopy("emptyTransfers", locale, { product })}
                  description="Send an internal transfer to another Celeventic member when transfers are available on your account."
                />
              ) : (
                transactions.slice(0, 5).map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => void openReceipt(tx.id)}
                    className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:hover:bg-slate-800/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {tx.recipientDisplayName || tx.txType.replace(/_/g, " ")}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {tx.reference} · {tx.status}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-semibold ${
                          tx.directionForUser === "OUTBOUND"
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {tx.directionForUser === "OUTBOUND" ? "-" : "+"}
                        {formatMinor(tx.principalMinor, tx.currency, hideBalances)}
                      </p>
                      <p className="text-[11px] text-slate-400">Tap for receipt</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "history" && (
        <section
          aria-label="Transaction history"
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Authoritative Transaction History
            </h2>
            <div className="flex items-center gap-2">
              <EcosystemTouchButton
                variant="secondary"
                onClick={() => setShowFilters((s) => !s)}
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                Filters
              </EcosystemTouchButton>
              <EcosystemTouchButton
                variant="ghost"
                onClick={() => void loadTransactions(null)}
                aria-label="Refresh transaction history"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </EcosystemTouchButton>
            </div>
          </div>

          {showFilters && (
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950">
              <input
                type="search"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Search reference or name…"
                aria-label="Search transactions"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                aria-label="Filter by status"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="REVERSED">Reversed</option>
                <option value="FAILED">Failed</option>
                <option value="RESTRICTED">Restricted</option>
              </select>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                aria-label="Filter by transaction type"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All types</option>
                <option value="INTERNAL_TRANSFER">Sent or received</option>
                <option value="SANDBOX_TOPUP">Practice money</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={filterDateFrom}
                  onChange={(e) => setFilterDateFrom(e.target.value)}
                  aria-label="From date"
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="date"
                  value={filterDateTo}
                  onChange={(e) => setFilterDateTo(e.target.value)}
                  aria-label="To date"
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>
          )}

          {loadingTx && transactions.length === 0 ? (
            <div className="space-y-2">
              <EcosystemSkeleton className="h-14" />
              <EcosystemSkeleton className="h-14" />
            </div>
          ) : transactions.length === 0 ? (
            <EcosystemEmptyState
              title="No matching transactions"
              description="Try clearing filters or send a member transfer."
            />
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => void openReceipt(tx.id)}
                  className="flex w-full min-h-[60px] items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {tx.recipientDisplayName || tx.txType.replace(/_/g, " ")}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {tx.reference} · {new Date(tx.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`text-sm font-bold ${
                        tx.directionForUser === "OUTBOUND"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {tx.directionForUser === "OUTBOUND" ? "-" : "+"}
                      {formatMinor(tx.principalMinor, tx.currency, hideBalances)}
                    </p>
                    <EcosystemStatusBadge
                      tone={tx.status === "COMPLETED" ? "success" : "warning"}
                    >
                      {tx.status}
                    </EcosystemStatusBadge>
                  </div>
                </button>
              ))}
              {nextCursor && (
                <EcosystemTouchButton
                  variant="secondary"
                  fullWidth
                  loading={loadingTx}
                  onClick={() => void loadTransactions(nextCursor)}
                >
                  Load Older Transactions
                </EcosystemTouchButton>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === "security" && (
        <section
          aria-label="Financial security settings"
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Payment PIN &amp; Step-Up Authorization
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {celepayCopy("pinDisclosure", locale, { product })}
              </p>
            </div>
            <EcosystemStatusBadge tone={summary?.pinStatus.hasPin ? "success" : "warning"}>
              {summary?.pinStatus.hasPin ? "PIN CONFIGURED" : "PIN REQUIRED"}
            </EcosystemStatusBadge>
          </div>

          {summary?.pinStatus.lockedUntil && (
            <EcosystemErrorState
              title="PIN temporarily locked"
              message={`Too many incorrect attempts. Unlocks at ${new Date(summary.pinStatus.lockedUntil).toLocaleTimeString()}.`}
            />
          )}

          {pinError && <EcosystemErrorState title="PIN Error" message={pinError} />}
          {pinMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
              {pinMessage}
            </div>
          )}

          <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3 max-w-sm">
            {summary?.pinStatus.hasPin && (
              <div>
                <label
                  htmlFor={currentPinFieldId}
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Current Payment PIN
                </label>
                <input
                  id={currentPinFieldId}
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
                  required
                  aria-required="true"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base tracking-widest dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            )}
            <div>
              <label
                htmlFor={newPinFieldId}
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {summary?.pinStatus.hasPin ? "New Payment PIN (4–6 digits)" : "Create Payment PIN (4–6 digits)"}
              </label>
              <input
                id={newPinFieldId}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
                required
                aria-required="true"
                placeholder="Avoid 1234 or repeated digits"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base tracking-widest dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <EcosystemTouchButton type="submit" loading={savingPin} fullWidth>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {summary?.pinStatus.hasPin ? "Update Payment PIN" : "Save Payment PIN"}
            </EcosystemTouchButton>
          </form>
        </section>
      )}

      {/* SEND MONEY SHEET */}
      <EcosystemBottomSheet
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        title="Send money"
        description="Practice wallet only. No real money moves, and there’s no fee. Confirm who you’re paying, then enter your PIN."
      >
        <form onSubmit={(e) => void handleExecuteTransfer(e)} className="space-y-4">
          {sendError && <EcosystemErrorState title="Cannot complete transfer" message={sendError} />}

          <div>
            <label htmlFor={recipientFieldId} className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Recipient (username, phone, or receive code)
            </label>
            <div className="flex gap-2">
              <input
                id={recipientFieldId}
                type="text"
                value={recipientInput}
                onChange={(e) => {
                  setRecipientInput(e.target.value);
                  setResolvedRecipient(null);
                }}
                placeholder="@handle or celeid_..."
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <EcosystemTouchButton
                variant="secondary"
                loading={resolvingRecipient}
                onClick={() => void handleResolveRecipient()}
              >
                Verify
              </EcosystemTouchButton>
            </div>
            <EcosystemTouchButton
              variant="secondary"
              className="mt-2"
              onClick={() => {
                setResolvedRecipient(null);
                void fetch("/api/v2/celepalm/pay-discover", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ captureAttempted: true }),
                })
                  .then((res) => res.json())
                  .then((json: { data?: { recipientResolved?: boolean; reason?: string } }) => {
                    if (json.data?.recipientResolved) return;
                    setSendError(celepalmCopy("payScanPalmHonest", locale));
                  })
                  .catch(() => setSendError(celepalmCopy("payScanPalmHonest", locale)));
              }}
            >
              {celepalmCopy("payScanPalm", locale)}
            </EcosystemTouchButton>
            <p className="mt-2 text-xs text-slate-500">{celepalmCopy("payScanPalmHonest", locale)}</p>
          </div>

          {resolvedRecipient && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/80 p-3 dark:border-teal-800 dark:bg-teal-950/40">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-teal-950 dark:text-teal-100">
                    {resolvedRecipient.displayName}
                  </p>
                  <p className="text-xs text-teal-800 dark:text-teal-300">
                    {resolvedRecipient.verifiedHandle ? `${resolvedRecipient.verifiedHandle} · ` : ""}
                    {resolvedRecipient.maskedHint} · Source: {resolvedRecipient.lookupMethod}
                  </p>
                </div>
                <EcosystemStatusBadge tone="success">VERIFIED</EcosystemStatusBadge>
              </div>
            </div>
          )}

          <div>
            <label htmlFor={amountFieldId} className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Amount (GHS)
            </label>
            <input
              id={amountFieldId}
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0.00"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label
              htmlFor={noteFieldId}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Note (optional)
            </label>
            <input
              id={noteFieldId}
              type="text"
              maxLength={140}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Contribution, lunch split, etc."
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {/* Transparent Fee Disclosure BEFORE Authorization */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Transfer Amount</span>
              <span className="font-medium">{formatMinor(amountMinor, "GHS")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">
                {celepayCopy("platformFee", locale, { product })}
              </span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">GHS 0.00</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold dark:border-slate-800">
              <span>Total</span>
              <span>{formatMinor(amountMinor, "GHS")}</span>
            </div>
          </div>

          <div>
            <label htmlFor={pinFieldId} className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Authorize with Payment PIN
            </label>
            <input
              id={pinFieldId}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
              placeholder="4–6 digit PIN"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base tracking-widest dark:border-slate-700 dark:bg-slate-950"
            />
            {!summary?.pinStatus.hasPin && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                No PIN configured yet. Open Security tab first to create your Payment PIN.
              </p>
            )}
          </div>

          <EcosystemTouchButton
            type="submit"
            fullWidth
            loading={sending}
            disabled={!resolvedRecipient || amountMinor <= 0 || !summary?.pinStatus.hasPin}
          >
            Confirm &amp; Send {amountMinor > 0 ? formatMinor(amountMinor, "GHS") : ""}
          </EcosystemTouchButton>
          {passkeyAvailable ? (
            <EcosystemTouchButton
              type="button"
              variant="secondary"
              fullWidth
              loading={sending}
              disabled={!resolvedRecipient || amountMinor <= 0}
              onClick={() => void handlePasskeyTransfer()}
            >
              {t("security.authorize_passkey")}
            </EcosystemTouchButton>
          ) : null}
        </form>
      </EcosystemBottomSheet>

      {/* RECEIVE SHEET */}
      <EcosystemBottomSheet
        open={receiveOpen}
        onClose={() => setReceiveOpen(false)}
        title="Receive money"
        description="Share this code so someone can send you practice money. Scanning it never takes money from you."
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#0B8A83]/10 text-[#0B8A83]">
              <QrCode className="h-10 w-10" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Your receive code
            </p>
            <code className="mt-1 break-all rounded-lg bg-white px-2.5 py-1.5 text-xs text-slate-700 border border-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700">
              {summary?.receiveQrPayload || `cele://v1/pay-receive/${userId}`}
            </code>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <EcosystemTouchButton
                variant="secondary"
                onClick={() =>
                  void copyValue(
                    "Receive code",
                    summary?.receiveQrPayload || `cele://v1/pay-receive/${userId}`
                  )
                }
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy code
              </EcosystemTouchButton>
              <EcosystemTouchButton
                variant="secondary"
                onClick={() => void copyValue("CeleID", userId)}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy CeleID
              </EcosystemTouchButton>
            </div>
            {copiedMsg && (
              <p role="status" className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {copiedMsg}
              </p>
            )}
          </div>
        </div>
      </EcosystemBottomSheet>

      {/* AUTHORITATIVE RECEIPT SHEET */}
      <EcosystemBottomSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title="Payment receipt"
        description="This matches the payment recorded in your wallet."
      >
        {loadingReceipt || !activeReceipt ? (
          <div className="space-y-2">
            <EcosystemSkeleton className="h-20" />
            <EcosystemSkeleton className="h-24" />
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-[#0B8A83]" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{activeReceipt.reference}</p>
                  <p className="text-xs text-slate-500">
                    {activeReceipt.environment === "SANDBOX" ? "Practice payment" : "Payment"}
                  </p>
                </div>
              </div>
              <EcosystemStatusBadge
                tone={activeReceipt.isConfirmedSuccess ? "success" : "warning"}
              >
                {activeReceipt.status}
              </EcosystemStatusBadge>
            </div>

            <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 px-3 dark:divide-slate-800 dark:border-slate-800">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Direction</dt>
                <dd className="font-medium">
                  {activeReceipt.senderUserId === userId ? "You sent" : "You received"}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-semibold">
                  {formatMinor(activeReceipt.principalMinor, activeReceipt.currency)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Fee</dt>
                <dd className="font-medium text-emerald-700 dark:text-emerald-400">
                  {formatMinor(activeReceipt.platformFeeMinor, activeReceipt.currency)}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">With</dt>
                <dd className="font-medium">{activeReceipt.recipientDisplayName || "Celeventic"}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">When</dt>
                <dd className="text-xs">{new Date(activeReceipt.createdAt).toLocaleString()}</dd>
              </div>
              {activeReceipt.note && (
                <div className="flex justify-between py-2">
                  <dt className="text-slate-500">Note</dt>
                  <dd className="text-right">{activeReceipt.note}</dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </EcosystemBottomSheet>
    </div>
  );
}
