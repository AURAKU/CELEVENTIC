"use client";

import { describeVerification } from "@/lib/celeyou-production/verification-display";
import { describeReaderStatus } from "@/lib/celeyou-production/reader-classification";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Cpu,
  ExternalLink,
  Layers,
  Loader2,
  Nfc,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Volume2,
  VolumeX,
  WifiOff,
  Wrench,
  XCircle,
} from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { DigitalCardFace } from "@/components/digital-business-card/digital-card-face";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateNdefUriFootprint, checkCapacityForChip, type TagContentState } from "@/lib/celeyou-production/ndef";
import type { ChipTechnology } from "@/lib/celeyou-production/types";

type CustomerRow = {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  status: string;
  _count: { digitalBusinessCards: number; physicalCardsCustomer: number };
};

type PhysicalCardSummary = {
  id: string;
  serialNumber: string;
  publicToken: string;
  nfcUid: string | null;
  chipTechnology: string | null;
  detectedCapacityBytes: number | null;
  nfcDestinationUrl: string;
  printedQrDestinationUrl: string | null;
  encodingStatus: string;
  verificationStatus: string;
  qualityStatus: string;
  lifecycleStatus: string;
  adapterUsed: string | null;
  deviceModel: string | null;
  encodedAt: string | null;
  verifiedAt: string | null;
  sku: { id: string; skuCode: string; name: string; material: string | null; color: string | null } | null;
};

type DigitalCardRow = {
  id: string;
  userId: string;
  slug: string;
  publicToken: string;
  displayName: string;
  title: string | null;
  company: string | null;
  avatarUrl: string | null;
  themeId: string;
  isPublished: boolean;
  nfcEnabled: boolean;
  subscriptionStatus: string;
  subscriptionExpiresAt: string | null;
  adminSuspendedAt: string | null;
  adminDeactivatedAt: string | null;
  user: { id: string; name: string | null; email: string; username: string | null; status: string };
  physicalCards: PhysicalCardSummary[];
};

type WorkstationJobRow = {
  id: string;
  jobCode: string;
  status: string;
  priority: number;
  encodingStatus: string;
  verificationStatus: string;
  instructions: string | null;
  digitalCard: { id: string; displayName: string; slug: string; publicToken: string; company: string | null };
  physicalCard: {
    id: string;
    serialNumber: string;
    publicToken: string;
    encodingStatus: string;
    verificationStatus: string;
  } | null;
  sku: { id: string; skuCode: string; name: string } | null;
};

type EncodingOpRow = {
  id: string;
  operationType: string;
  adapterType: string;
  adapterVersion: string | null;
  expectedUrl: string | null;
  status: string;
  errorCode: string | null;
  errorMessage: string | null;
  reconciliationNotes: string | null;
  startedAt: string;
  finishedAt: string | null;
  physicalCard: {
    id: string;
    serialNumber: string;
    publicToken: string;
    digitalCard: { id: string; displayName: string } | null;
  };
  operatorUser: { id: string; name: string | null; email: string } | null;
  workstation: { id: string; code: string; name: string } | null;
};

type WorkstationInfo = {
  id: string;
  code: string;
  name: string;
  status: string;
  osPlatform: string | null;
  osArch: string | null;
  appVersion: string | null;
  isOnline: boolean;
  lastHeartbeatAt: string | null;
  devices: Array<{
    id: string;
    adapterType: string;
    manufacturer: string;
    model: string;
    vendorId?: string | null;
    productId?: string | null;
    serialNumber?: string | null;
    compatibilityStatus: string;
    capabilitiesJson?: string;
    diagnosticsJson?: string;
    lastSeenAt?: string | null;
  }>;
};

type SkuRow = {
  id: string;
  skuCode: string;
  name: string;
  category: string;
  material: string | null;
  color: string | null;
  chipSpec: string | null;
};

type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type ContextData = {
  customers: Paginated<CustomerRow>;
  cards: Paginated<DigitalCardRow>;
  jobs: Paginated<WorkstationJobRow>;
  operations: Paginated<EncodingOpRow>;
  pendingReconciliationCount: number;
  workstations: WorkstationInfo[];
  skus: SkuRow[];
};

const CHIP_OPTIONS: Array<{ value: ChipTechnology; label: string }> = [
  { value: "NTAG213", label: "NTAG213 (144 B user)" },
  { value: "NTAG215", label: "NTAG215 (504 B user)" },
  { value: "NTAG216", label: "NTAG216 (888 B user)" },
  { value: "MIFARE_ULTRALIGHT", label: "MIFARE Ultralight (48 B)" },
  { value: "NFC_TYPE_4", label: "NFC Forum Type 4 (2 KB)" },
  { value: "MIFARE_CLASSIC_1K", label: "MIFARE Classic 1K (Not Standard NDEF)" },
];


function playSubtleTone(enabled: boolean, kind: "ok" | "warn") {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = kind === "ok" ? 880 : 330;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // Ignore browser audio policy restrictions
  }
}

export function WorkstationClient() {
  const [context, setContext] = useState<ContextData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ tone: "ok" | "warn" | "err"; text: string } | null>(null);

  // Left-panel filters & pagination
  const [leftTab, setLeftTab] = useState<"cards" | "customers" | "queue">("cards");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [cardPage, setCardPage] = useState(1);
  const [customerPage, setCustomerPage] = useState(1);
  const [jobPage, setJobPage] = useState(1);

  // Selection state
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedPhysicalCardId, setSelectedPhysicalCardId] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [selectedSkuId, setSelectedSkuId] = useState<string>("");
  const [selectedChip, setSelectedChip] = useState<ChipTechnology>("NTAG213");

  // Center-panel preview state
  const [previewMode, setPreviewMode] = useState<"digital" | "front" | "back">("digital");
  const [showPrintGuides, setShowPrintGuides] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Right-panel controls & modals
  const [selectedReaderId, setSelectedReaderId] = useState<string>("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [manualTool, setManualTool] = useState("NXP TagWriter (iPhone)");
  const [manualReadbackUrl, setManualReadbackUrl] = useState("");
  const [manualUid, setManualUid] = useState("");
  const [manualQrVerified, setManualQrVerified] = useState(false);
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [manualNotes, setManualNotes] = useState("");

  // Reconciliation state
  const [reconcileOp, setReconcileOp] = useState<EncodingOpRow | null>(null);
  const [reconcileState, setReconcileState] = useState<TagContentState>("ENCODED_MATCHING");
  const [reconcileObservedUrl, setReconcileObservedUrl] = useState("");
  const [reconcileUid, setReconcileUid] = useState("");
  const [reconcileNotes, setReconcileNotes] = useState("");
  const [reconcileQuarantine, setReconcileQuarantine] = useState(true);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setCardPage(1);
      setCustomerPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadContext = useCallback(async (opts?: { silent?: boolean }) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    if (!opts?.silent) setLoading(true);
    setError(null);

    try {
      const qs = new URLSearchParams({
        cardPage: String(cardPage),
        customerPage: String(customerPage),
        jobPage: String(jobPage),
        cardLimit: "10",
        customerLimit: "10",
        jobLimit: "10",
        opLimit: "10",
      });
      if (debouncedSearch.trim()) {
        qs.set("cardSearch", debouncedSearch.trim());
        qs.set("customerSearch", debouncedSearch.trim());
      }
      if (selectedCustomerId) {
        qs.set("customerUserId", selectedCustomerId);
      }

      const res = await fetch(`/api/admin/celeyou/production/workstation/context?${qs.toString()}`, {
        signal: ctrl.signal,
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load NFC workstation context.");
      }

      const data = json.data as ContextData;
      setContext(data);
      if (!selectedSkuId && data.skus.length > 0) {
        setSelectedSkuId(data.skus[0].id);
      }
      if (data.cards.items.length > 0) {
        setSelectedCardId((prev) => {
          if (prev && data.cards.items.some((c) => c.id === prev)) return prev;
          return data.cards.items[0].id;
        });
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Failed to load workstation context.");
    } finally {
      setLoading(false);
    }
  }, [cardPage, customerPage, jobPage, debouncedSearch, selectedCustomerId, selectedSkuId]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  // Keep CeleYou Connect workstation heartbeat & device status current in the UI
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (busyAction !== null) return;
      void loadContext({ silent: true });
    }, 5000);
    return () => clearInterval(id);
  }, [loadContext, busyAction]);

  const selectedCard = useMemo(() => {
    if (!context) return null;
    return context.cards.items.find((c) => c.id === selectedCardId) ?? context.cards.items[0] ?? null;
  }, [context, selectedCardId]);

  const activePhysicalCard = useMemo(() => {
    if (!selectedCard) return null;
    if (selectedPhysicalCardId) {
      const hit = selectedCard.physicalCards.find((pc) => pc.id === selectedPhysicalCardId);
      if (hit) return hit;
    }
    return selectedCard.physicalCards[0] ?? null;
  }, [selectedCard, selectedPhysicalCardId]);

  const publicCardUrl = selectedCard
    ? selectedCard.user.username
      ? `https://www.celeventic.com/u/${selectedCard.user.username}`
      : `https://www.celeventic.com/c/${selectedCard.publicToken}`
    : null;

  const qrDestinationUrl = selectedCard
    ? `https://www.celeventic.com/c/${selectedCard.publicToken}`
    : null;

  const physicalNfcUrl = activePhysicalCard?.nfcDestinationUrl ?? null;

  useEffect(() => {
    let active = true;
    if (!qrDestinationUrl) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(qrDestinationUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [qrDestinationUrl]);

  const ndefAnalysis = useMemo(() => {
    if (!physicalNfcUrl) return null;
    try {
      const footprint = calculateNdefUriFootprint(physicalNfcUrl);
      const capacity = checkCapacityForChip(footprint.tlvBytes, selectedChip);
      return { footprint, capacity };
    } catch {
      return null;
    }
  }, [physicalNfcUrl, selectedChip]);

  const onlineWorkstation = useMemo(() => {
    return context?.workstations.find((w) => w.isOnline) ?? null;
  }, [context]);

  const onlineHardwareReader = useMemo(() => {
    if (!onlineWorkstation || onlineWorkstation.devices.length === 0) return null;
    if (selectedReaderId) {
      const matched = onlineWorkstation.devices.find((d) => d.id === selectedReaderId);
      if (matched) return matched;
    }
    return onlineWorkstation.devices[0] ?? null;
  }, [onlineWorkstation, selectedReaderId]);

  const readerCaps = useMemo(() => {
    if (!onlineHardwareReader?.capabilitiesJson) return {} as Record<string, string>;
    try {
      return JSON.parse(onlineHardwareReader.capabilitiesJson) as Record<string, string>;
    } catch {
      return {} as Record<string, string>;
    }
  }, [onlineHardwareReader]);

  const readerDiag = useMemo(() => {
    if (!onlineHardwareReader?.diagnosticsJson) return {} as Record<string, unknown>;
    try {
      return JSON.parse(onlineHardwareReader.diagnosticsJson) as Record<string, unknown>;
    } catch {
      return {} as Record<string, unknown>;
    }
  }, [onlineHardwareReader]);

  // Mirrors the backend gate: writing requires BOTH write and independent verify support.
  const readerSupportsWrite =
    readerCaps.writeNdef === "SUPPORTED" &&
    readerCaps.verifyNdef === "SUPPORTED" &&
    !["SDK_REQUIRED", "DRIVER_REQUIRED", "UNSUPPORTED", "INCOMPATIBLE", "READ_ONLY"].includes(
      onlineHardwareReader?.compatibilityStatus ?? ""
    );
  const readerSupportsRead = readerCaps.readNdef === "SUPPORTED";
  const anyRegisteredWorkstation = (context?.workstations.length ?? 0) > 0;
  const anyActiveWorkstation = context?.workstations.some((w) => w.status === "ACTIVE") ?? false;
  const latestCardOperation = useMemo(() => {
    if (!context) return null;
    if (activePhysicalCard) {
      const cardOp = context.operations.items.find((op) => op.physicalCard.id === activePhysicalCard.id);
      if (cardOp) return cardOp;
    }
    return context.operations.items[0] ?? null;
  }, [context, activePhysicalCard]);
  const latestHardwareFailure =
    latestCardOperation &&
    (latestCardOperation.status === "FAILED" || latestCardOperation.status === "RECONCILIATION_REQUIRED")
      ? latestCardOperation
      : null;

  const readerClassificationLabel = useMemo(() => {
    if (!onlineHardwareReader) return null;
    if (readerSupportsWrite) return "Compatible NFC Writer";
    if (onlineHardwareReader.compatibilityStatus === "READ_ONLY" || (readerSupportsRead && !readerSupportsWrite)) {
      return "Read-Only Reader";
    }
    return describeReaderStatus(onlineHardwareReader.compatibilityStatus).label;
  }, [onlineHardwareReader, readerSupportsWrite, readerSupportsRead]);

  const copyToClipboard = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setStatusBanner({ tone: "ok", text: `${label} copied to clipboard.` });
        playSubtleTone(soundEnabled, "ok");
      } catch {
        setStatusBanner({ tone: "warn", text: `Clipboard blocked by browser; copy manually: ${text}` });
      }
    },
    [soundEnabled]
  );

  // Keyboard shortcuts for high-throughput operators (§10)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.altKey && e.key.toLowerCase() === "c" && physicalNfcUrl) {
        e.preventDefault();
        void copyToClipboard(physicalNfcUrl, "Permanent NFC URL");
      } else if (e.altKey && e.key.toLowerCase() === "t" && physicalNfcUrl) {
        e.preventDefault();
        window.open(physicalNfcUrl, "_blank", "noopener,noreferrer");
      } else if (e.key === "Escape") {
        setShowManualFallback(false);
        setReconcileOp(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [copyToClipboard, physicalNfcUrl]);

  async function handleAssignPhysicalCard() {
    if (!selectedCard) return;
    setBusyAction("assign");
    setStatusBanner(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstation/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          digitalCardId: selectedCard.id,
          skuId: selectedSkuId || null,
          chipTechnology: selectedChip,
          productionJobId: selectedJobId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not assign physical card.");
      }
      setSelectedPhysicalCardId(json.data.id);
      setStatusBanner({
        tone: "ok",
        text: `Assigned physical card ${json.data.serialNumber} with permanent NFC URL.`,
      });
      playSubtleTone(soundEnabled, "ok");
      await loadContext();
    } catch (err) {
      setStatusBanner({
        tone: "err",
        text: err instanceof Error ? err.message : "Assignment failed.",
      });
      playSubtleTone(soundEnabled, "warn");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleManualAttestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activePhysicalCard) return;
    setBusyAction("manual");
    setStatusBanner(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstation/manual-attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          physicalCardId: activePhysicalCard.id,
          attestedReadbackUrl: manualReadbackUrl.trim(),
          externalToolUsed: manualTool.trim(),
          confirmedTestedOnPhone: manualConfirmed,
          nfcUid: manualUid.trim() || null,
          chipTechnology: selectedChip,
          qrVerified: manualQrVerified,
          notes: manualNotes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Manual attestation failed.");
      }
      setShowManualFallback(false);
      setManualConfirmed(false);
      setManualNotes("");
      setStatusBanner({
        tone: "ok",
        text: `Operator-attested verification saved for ${activePhysicalCard.serialNumber}. Marked PRODUCED (OPERATOR_ATTESTED).`,
      });
      playSubtleTone(soundEnabled, "ok");
      await loadContext();
    } catch (err) {
      setStatusBanner({
        tone: "err",
        text: err instanceof Error ? err.message : "Failed to save manual attestation.",
      });
      playSubtleTone(soundEnabled, "warn");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleHardwareCommand(operation: "READ" | "WRITE" | "REWRITE" | "VERIFY" | "FORMAT") {
    if (!onlineWorkstation || !onlineHardwareReader || !activePhysicalCard) return;
    setBusyAction(`cmd_${operation}`);
    setStatusBanner(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstations/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workstationId: onlineWorkstation.id,
          deviceId: onlineHardwareReader.id,
          operation,
          physicalCardId: activePhysicalCard.id,
          jobId: selectedJobId || null,
          chipTechnology: selectedChip,
          allowOverwrite: operation === "REWRITE",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to dispatch ${operation} command.`);
      }
      setStatusBanner({
        tone: "ok",
        text: `Authorized ${operation} command (${json.data.id}) sent to ${onlineWorkstation.code}. Refreshing readback status...`,
      });
      playSubtleTone(soundEnabled, "ok");
      setTimeout(() => void loadContext(), 1500);
    } catch (err) {
      setStatusBanner({
        tone: "err",
        text: err instanceof Error ? err.message : `Command ${operation} failed.`,
      });
      playSubtleTone(soundEnabled, "warn");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleVerifyQr() {
    if (!activePhysicalCard || !qrDestinationUrl) return;
    setBusyAction("qr");
    setStatusBanner(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstation/verify-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          physicalCardId: activePhysicalCard.id,
          scannedUrl: qrDestinationUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "QR verification failed.");
      }
      setStatusBanner({
        tone: "ok",
        text: `Printed QR destination verified (${json.data.verifiedUrl}).`,
      });
      playSubtleTone(soundEnabled, "ok");
    } catch (err) {
      setStatusBanner({
        tone: "err",
        text: err instanceof Error ? err.message : "QR verification failed.",
      });
      playSubtleTone(soundEnabled, "warn");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReconcileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reconcileOp) return;
    setBusyAction("reconcile");
    setStatusBanner(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstation/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operationId: reconcileOp.id,
          observedTagState: reconcileState,
          observedNdefUrl: reconcileObservedUrl.trim() || null,
          observedChipUid: reconcileUid.trim() || null,
          verificationSource: "OPERATOR_ATTESTED",
          notes: reconcileNotes.trim(),
          quarantineOnMismatch: reconcileQuarantine,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Reconciliation failed.");
      }
      setReconcileOp(null);
      setReconcileNotes("");
      setStatusBanner({
        tone: json.data.outcome === "VERIFIED" ? "ok" : "warn",
        text: `Reconciliation complete: operation marked ${json.data.outcome}.`,
      });
      await loadContext();
    } catch (err) {
      setStatusBanner({
        tone: "err",
        text: err instanceof Error ? err.message : "Reconciliation failed.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <ProductionHubShell
      title="NFC Manufacturing Workstation"
      subtitle="Three-panel manufacturing console: select an existing CeleYou digital card, inspect live ID-1 artwork & permanent /n/{token} NDEF bytes, and encode or attest physical cards safely."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-pressed={soundEnabled}
            title="Toggle subtle operator verification tone"
          >
            {soundEnabled ? <Volume2 className="mr-1.5 h-3.5 w-3.5" /> : <VolumeX className="mr-1.5 h-3.5 w-3.5" />}
            {soundEnabled ? "Sound On" : "Sound Off"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadContext()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />
            Refresh
          </Button>
        </div>
      }
    >
      {/* Accessible Status Banner */}
      <div aria-live="polite">
        {statusBanner ? (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
              statusBanner.tone === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : statusBanner.tone === "warn"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </div>

      {context && context.pendingReconciliationCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              <strong>{context.pendingReconciliationCount}</strong> encoding operation(s) require inspection &amp; reconciliation before retry.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const first = context.operations.items.find((op) => op.status === "RECONCILIATION_REQUIRED");
              if (first) {
                setReconcileOp(first);
                setReconcileObservedUrl(first.expectedUrl ?? "");
              }
            }}
          >
            Inspect &amp; Reconcile
          </Button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {/* Three-Panel Production Workstation Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT PANEL: Customer & Production Selection (4 cols) */}
        <section
          aria-label="Customer and Production Selection"
          className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">1. Customer &amp; Card Selection</h2>
              <p className="text-xs text-slate-500">Shortcut: Ctrl/Cmd+K to search</p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(["cards", "customers", "queue"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLeftTab(tab)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                    leftTab === tab ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  {tab === "queue" ? `Queue (${context?.jobs.total ?? 0})` : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              ref={searchInputRef}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search customer name, email, card slug..."
              aria-label="Search customers and digital cards"
              className="pl-9 text-sm"
            />
          </div>

          {selectedCustomerId ? (
            <div className="mt-2 flex items-center justify-between rounded-lg bg-[#0B8A83]/10 px-2.5 py-1.5 text-xs text-[#0B8A83]">
              <span>Filtered by selected customer</span>
              <button
                type="button"
                onClick={() => setSelectedCustomerId(null)}
                className="font-semibold underline"
              >
                Clear filter
              </button>
            </div>
          ) : null}

          <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5 max-h-[520px]">
            {loading && !context ? (
              <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading records...
              </div>
            ) : leftTab === "cards" ? (
              context?.cards.items.length ? (
                context.cards.items.map((card) => {
                  const active = selectedCard?.id === card.id;
                  const latestPhys = card.physicalCards[0] ?? null;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setSelectedCardId(card.id);
                        setSelectedPhysicalCardId(card.physicalCards[0]?.id ?? null);
                        setSelectedJobId(null);
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-[#0B8A83] bg-[#0B8A83]/5 ring-1 ring-[#0B8A83]/40"
                          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-900">
                            {card.displayName}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {card.company || card.title || card.user.email}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            card.subscriptionStatus === "ACTIVE"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                          }`}
                        >
                          {card.subscriptionStatus}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">
                          /{card.slug}
                        </span>
                        {latestPhys ? (
                          <span
                            className={`rounded border px-1.5 py-0.5 font-semibold ${
                              describeVerification(latestPhys.verificationStatus).badgeClass
                            }`}
                          >
                            {latestPhys.serialNumber} · {describeVerification(latestPhys.verificationStatus).label}
                          </span>
                        ) : (
                          <span className="text-slate-400">No physical card assigned</span>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No digital cards matched your search.
                </div>
              )
            ) : leftTab === "customers" ? (
              context?.customers.items.length ? (
                context.customers.items.map((cust) => (
                  <button
                    key={cust.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId(cust.id);
                      setLeftTab("cards");
                      setCardPage(1);
                    }}
                    className="w-full rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#0B8A83] hover:bg-slate-50"
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      {cust.name || cust.email}
                    </div>
                    <div className="text-xs text-slate-500">{cust.email}</div>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-600">
                      <span>{cust._count.digitalBusinessCards} digital card(s)</span>
                      <span>·</span>
                      <span>{cust._count.physicalCardsCustomer} physical card(s)</span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No customers found.
                </div>
              )
            ) : context?.jobs.items.length ? (
              context.jobs.items.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => {
                    setSelectedCardId(job.digitalCard.id);
                    setSelectedPhysicalCardId(job.physicalCard?.id ?? null);
                    setSelectedJobId(job.id);
                    if (job.sku?.id) setSelectedSkuId(job.sku.id);
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selectedJobId === job.id
                      ? "border-[#0B8A83] bg-[#0B8A83]/5"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900">{job.jobCode}</span>
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                      {job.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-800">
                    {job.digitalCard.displayName}
                  </div>
                  {job.instructions ? (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{job.instructions}</p>
                  ) : null}
                </button>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                Pending production queue is empty. Select a digital card to start ad-hoc production.
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {context ? (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <span>
                {leftTab === "cards"
                  ? `Page ${context.cards.page}/${context.cards.pages} (${context.cards.total})`
                  : leftTab === "customers"
                    ? `Page ${context.customers.page}/${context.customers.pages}`
                    : `Page ${context.jobs.page}/${context.jobs.pages}`}
              </span>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (leftTab === "cards") setCardPage((p) => Math.max(1, p - 1));
                    else if (leftTab === "customers") setCustomerPage((p) => Math.max(1, p - 1));
                    else setJobPage((p) => Math.max(1, p - 1));
                  }}
                  disabled={
                    leftTab === "cards"
                      ? cardPage <= 1
                      : leftTab === "customers"
                        ? customerPage <= 1
                        : jobPage <= 1
                  }
                >
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (leftTab === "cards") setCardPage((p) => p + 1);
                    else if (leftTab === "customers") setCustomerPage((p) => p + 1);
                    else setJobPage((p) => p + 1);
                  }}
                  disabled={
                    leftTab === "cards"
                      ? context.cards.page >= context.cards.pages
                      : leftTab === "customers"
                        ? context.customers.page >= context.customers.pages
                        : context.jobs.page >= context.jobs.pages
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}

          {/* Product SKU & Chip Selection */}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
            <label className="text-xs text-slate-600">
              <span className="mb-1 block font-medium">Product SKU</span>
              <select
                value={selectedSkuId}
                onChange={(e) => setSelectedSkuId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {context?.skus.map((sku) => (
                  <option key={sku.id} value={sku.id}>
                    {sku.skuCode} · {sku.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600">
              <span className="mb-1 block font-medium">Target NFC Chip</span>
              <select
                value={selectedChip}
                onChange={(e) => setSelectedChip(e.target.value as ChipTechnology)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {CHIP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* CENTER PANEL: Live Digital & ID-1 Physical Card Preview (4 cols) */}
        <section
          aria-label="Live Digital and Physical Card Preview"
          className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">2. Live Card &amp; Destination Preview</h2>
              <p className="text-xs text-slate-500">ID-1 Ref: 85.60 × 53.98 mm</p>
            </div>
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  { id: "digital", label: "Digital" },
                  { id: "front", label: "Front" },
                  { id: "back", label: "Back + QR" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreviewMode(m.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    previewMode === m.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {selectedCard ? (
            <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
              {/* Preview Surface */}
              <div className="rounded-xl bg-slate-50 p-3">
                {previewMode === "digital" ? (
                  <div className="mx-auto max-w-[340px]">
                    <DigitalCardFace
                      themeId={selectedCard.themeId}
                      displayName={selectedCard.displayName}
                      title={selectedCard.title}
                      company={selectedCard.company}
                      avatarUrl={selectedCard.avatarUrl}
                      qrSrc={qrDataUrl}
                      qrHref={publicCardUrl}
                    />
                  </div>
                ) : previewMode === "front" ? (
                  <div
                    className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-[14px] border border-slate-300 bg-gradient-to-br from-slate-950 via-slate-900 to-[#0B8A83]/90 p-5 text-white shadow-lg"
                    style={{ aspectRatio: "85.6 / 53.98" }}
                  >
                    {showPrintGuides ? (
                      <div className="pointer-events-none absolute inset-[8px] rounded-[10px] border border-dashed border-white/30" />
                    ) : null}
                    <div className="flex h-full flex-col justify-between">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#35D0C6]">
                            CeleYou Smart Card
                          </div>
                          <div className="mt-2 text-lg font-bold leading-tight">
                            {selectedCard.displayName}
                          </div>
                          {selectedCard.title ? (
                            <div className="text-xs text-slate-200">{selectedCard.title}</div>
                          ) : null}
                          {selectedCard.company ? (
                            <div className="mt-0.5 text-[11px] font-medium text-[#7FE8DF]">
                              {selectedCard.company}
                            </div>
                          ) : null}
                        </div>
                        {selectedCard.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={selectedCard.avatarUrl}
                            alt={selectedCard.displayName}
                            className="h-12 w-12 rounded-full border border-white/30 object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-300">
                        <span>{activePhysicalCard?.serialNumber ?? "UNASSIGNED SERIAL"}</span>
                        <span className="inline-flex items-center gap-1">
                          <Nfc className="h-3.5 w-3.5 text-[#35D0C6]" /> NFC
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-[14px] border border-slate-300 bg-white p-5 text-slate-900 shadow-lg"
                    style={{ aspectRatio: "85.6 / 53.98" }}
                  >
                    {showPrintGuides ? (
                      <div className="pointer-events-none absolute inset-[8px] rounded-[10px] border border-dashed border-slate-300" />
                    ) : null}
                    <div className="flex h-full items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0B8A83]">
                          Scan or Tap
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900">
                          {selectedCard.displayName}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Tap NFC phone or scan QR to open verified CeleYou card.
                        </p>
                        <div className="mt-3 font-mono text-[10px] text-slate-500">
                          {activePhysicalCard?.serialNumber ?? "Pending assignment"}
                        </div>
                      </div>
                      <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5">
                        {qrDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={qrDataUrl} alt="Card QR code" className="h-24 w-24" />
                        ) : (
                          <div className="flex h-24 w-24 items-center justify-center text-slate-400">
                            <QrCode className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {previewMode !== "digital" ? (
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={showPrintGuides}
                        onChange={(e) => setShowPrintGuides(e.target.checked)}
                      />
                      Show 3 mm safe margin guide
                    </label>
                    <span className="text-emerald-700 font-medium">QR preserves /c/{selectedCard.publicToken.slice(0, 8)}…</span>
                  </div>
                ) : null}
              </div>

              {/* Metadata & Authoritative URLs */}
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Customer &amp; Subscription</span>
                    <span className="text-slate-500">
                      {selectedCard.isPublished ? "Published" : "Draft"} ·{" "}
                      {selectedCard.nfcEnabled ? "NFC Enabled" : "NFC Paused"}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-600">
                    {selectedCard.user.name || selectedCard.user.email} · Plan:{" "}
                    <strong>{selectedCard.subscriptionStatus}</strong>
                    {selectedCard.subscriptionExpiresAt
                      ? ` (exp. ${new Date(selectedCard.subscriptionExpiresAt).toLocaleDateString()})`
                      : ""}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Public Digital URL</span>
                    {publicCardUrl ? (
                      <button
                        type="button"
                        onClick={() => void copyToClipboard(publicCardUrl, "Public URL")}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B8A83] hover:underline"
                      >
                        <ClipboardCopy className="h-3 w-3" /> Copy
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-slate-600">
                    {publicCardUrl}
                  </div>
                </div>

                <div className="rounded-xl border border-[#0B8A83]/30 bg-[#0B8A83]/5 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      Permanent Physical NFC URL
                    </span>
                    {physicalNfcUrl ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void copyToClipboard(physicalNfcUrl, "Permanent NFC URL")}
                          className="inline-flex items-center gap-1 font-semibold text-[#0B8A83] hover:underline"
                        >
                          <ClipboardCopy className="h-3 w-3" /> Copy
                        </button>
                        <a
                          href={physicalNfcUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" /> Test
                        </a>
                      </div>
                    ) : null}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-slate-800">
                    {physicalNfcUrl ?? "Assign a physical card record to mint permanent /n/{token}"}
                  </div>
                  {ndefAnalysis ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#0B8A83]/20 pt-2 text-[11px]">
                      <span>
                        NDEF TLV Footprint: <strong>{ndefAnalysis.footprint.tlvBytes} bytes</strong>
                      </span>
                      {ndefAnalysis.capacity.usableBytes === null ? (
                        <span className="font-semibold text-rose-700">
                          {selectedChip} does not support standard NDEF
                        </span>
                      ) : ndefAnalysis.capacity.fits ? (
                        <span className="font-semibold text-emerald-700">
                          Fits {selectedChip} ({ndefAnalysis.capacity.usableBytes} B capacity)
                        </span>
                      ) : (
                        <span className="font-semibold text-rose-700">
                          Insufficient memory ({ndefAnalysis.capacity.usableBytes} B)
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center py-16 text-sm text-slate-500">
              Select a digital card from the left panel to preview.
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Hardware, Encoding Console & Actions (4 cols) */}
        <section
          aria-label="Hardware and Encoding Console"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-4"
        >
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">3. Hardware &amp; Encoding Console</h2>
              <p className="text-xs text-slate-500">
                Truthful reader status, physical card state &amp; verified encoding
              </p>
            </div>

            {/* Honest Workstation & Hardware Connection Card */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">CeleYou Connect Workstation</span>
                {onlineWorkstation ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" /> Workstation online ({onlineWorkstation.code})
                  </span>
                ) : !context ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" /> Checking workstation…
                  </span>
                ) : !anyRegisteredWorkstation || !anyActiveWorkstation ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    <WifiOff className="h-3 w-3" /> Workstation not paired
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                    <WifiOff className="h-3 w-3" /> Connect application unavailable
                  </span>
                )}
              </div>

              {onlineHardwareReader ? (
                <div className="mt-2 space-y-1.5 text-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-600">Reader connected</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        readerSupportsWrite
                          ? "bg-emerald-100 text-emerald-800"
                          : readerSupportsRead
                            ? "bg-sky-100 text-sky-800"
                            : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {readerClassificationLabel}
                    </span>
                  </div>
                  {onlineWorkstation && onlineWorkstation.devices.length > 1 ? (
                    <select
                      aria-label="Select connected reader"
                      value={onlineHardwareReader.id}
                      onChange={(e) => setSelectedReaderId(e.target.value)}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                    >
                      {onlineWorkstation.devices.map((dev) => (
                        <option key={dev.id} value={dev.id}>
                          {dev.manufacturer} {dev.model} ({dev.adapterType} · {dev.compatibilityStatus})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div>
                      Reader: <strong>{onlineHardwareReader.manufacturer} {onlineHardwareReader.model}</strong>
                    </div>
                  )}
                  <div>
                    VID:PID{" "}
                    <span className="font-mono font-semibold">
                      {onlineHardwareReader.vendorId ?? "—"}:{onlineHardwareReader.productId ?? "—"}
                    </span>
                    {onlineHardwareReader.serialNumber ? (
                      <> · Serial: <span className="font-mono">{onlineHardwareReader.serialNumber}</span></>
                    ) : null}
                  </div>
                  <div>
                    Adapter: {onlineHardwareReader.adapterType} · Compatibility:{" "}
                    <strong>{onlineHardwareReader.compatibilityStatus}</strong> · Write:{" "}
                    <strong>{readerCaps.writeNdef ?? "UNKNOWN"}</strong> · Read:{" "}
                    <strong>{readerCaps.readNdef ?? "UNKNOWN"}</strong>
                  </div>
                  {readerSupportsWrite ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900">
                      {busyAction?.startsWith("cmd_")
                        ? "Hardware operation dispatched — awaiting physical card readback..."
                        : activePhysicalCard
                          ? `Waiting for physical card — place card ${activePhysicalCard.serialNumber} on reader and click Read Card or Write & Verify.`
                          : "Compatible NFC writer ready — assign a physical card serial, then place physical card on reader."}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      <AlertTriangle className="mr-1 inline h-3 w-3" />
                      <strong>
                        {onlineHardwareReader.compatibilityStatus === "READ_ONLY" || (readerSupportsRead && !readerSupportsWrite)
                          ? "Read-Only Reader:"
                          : `Unsupported Reader (${onlineHardwareReader.compatibilityStatus}):`}
                      </strong>{" "}
                      {typeof readerDiag.driverGuidance === "string" && readerDiag.driverGuidance
                        ? readerDiag.driverGuidance
                        : "Connected device cannot write standard NDEF URLs. Use a verified PC/SC CCID writer or Manual Fallback."}
                    </div>
                  )}
                </div>
              ) : onlineWorkstation ? (
                <div className="mt-2 space-y-1.5 text-slate-600">
                  <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800">
                    No reader connected — <strong>{onlineWorkstation.code}</strong> is online and waiting for a USB RFID/NFC reader.
                  </div>
                  <p className="text-[11px]">
                    Direct USB read/write stays disabled until a verified reader is attached (never simulated).{" "}
                    <Link href="/admin/celeyou/production/devices" className="font-semibold text-[#0B8A83] hover:underline">
                      View hardware compatibility →
                    </Link>
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-slate-600">
                  {!context
                    ? "Checking workstation status… Hardware actions stay disabled until it is known."
                    : !anyRegisteredWorkstation || !anyActiveWorkstation
                    ? "Workstation not paired yet. Generate a single-use pairing code in Workstations and pair CeleYou Connect."
                    : "CeleYou Connect application unavailable (no recent heartbeat). Ensure CeleYou Connect is running on the encoding workstation."}{" "}
                  Direct USB read/write remains disabled — never simulated as connected.{" "}
                  <Link href="/admin/celeyou/production/workstations" className="font-semibold text-[#0B8A83] hover:underline">
                    Manage workstations →
                  </Link>
                </p>
              )}

              {latestHardwareFailure ? (
                <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-900">
                  <div className="flex items-center justify-between gap-2">
                    <strong>
                      Hardware communication failure ({latestHardwareFailure.status})
                    </strong>
                    <button
                      type="button"
                      onClick={() => {
                        setReconcileOp(latestHardwareFailure);
                        setReconcileObservedUrl(latestHardwareFailure.expectedUrl ?? "");
                      }}
                      className="font-semibold underline"
                    >
                      Reconcile
                    </button>
                  </div>
                  <div className="mt-0.5 text-rose-800">
                    {latestHardwareFailure.errorMessage ||
                      latestHardwareFailure.reconciliationNotes ||
                      latestHardwareFailure.errorCode ||
                      "Hardware operation did not complete with verified readback."}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Selected Physical Card Records for this Digital Card */}
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">Physical Card Assignment</span>
                {selectedCard && selectedCard.physicalCards.length > 1 ? (
                  <select
                    value={activePhysicalCard?.id ?? ""}
                    onChange={(e) => setSelectedPhysicalCardId(e.target.value)}
                    className="rounded border border-slate-200 px-2 py-0.5 text-[11px]"
                  >
                    {selectedCard.physicalCards.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.serialNumber} ({describeVerification(pc.verificationStatus).label})
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              {activePhysicalCard ? (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Serial</dt>
                    <dd className="font-mono font-semibold text-slate-900">{activePhysicalCard.serialNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lifecycle</dt>
                    <dd className="font-semibold text-slate-900">{activePhysicalCard.lifecycleStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Encoding Status</dt>
                    <dd className="font-semibold text-slate-900">{activePhysicalCard.encodingStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Verification</dt>
                    <dd>
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          describeVerification(activePhysicalCard.verificationStatus).badgeClass
                        }`}
                      >
                        {describeVerification(activePhysicalCard.verificationStatus).label}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Chip / UID</dt>
                    <dd className="font-mono text-slate-800">
                      {activePhysicalCard.chipTechnology ?? "Pending"} {activePhysicalCard.nfcUid ? `(${activePhysicalCard.nfcUid})` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Method / Device</dt>
                    <dd className="truncate text-slate-800">
                      {activePhysicalCard.deviceModel ?? activePhysicalCard.adapterUsed ?? "—"}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-slate-500">
                  No physical card serial assigned yet for this digital card.
                </p>
              )}
            </div>

            {/* Action Bar (Gated strictly by state & real hardware presence) */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">Production Action Bar</div>
              {/* Panel 3 is narrow: let labels wrap instead of being clipped. */}
              <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2 [&>button]:h-auto [&>button]:min-h-8 [&>button]:whitespace-normal [&>button]:px-2 [&>button]:py-1.5 [&>button]:text-center [&>button]:leading-tight">
                <Button
                  size="sm"
                  onClick={() => void handleAssignPhysicalCard()}
                  disabled={!selectedCard || busyAction !== null}
                  className="bg-[#0B8A83] text-white hover:bg-[#09736D]"
                >
                  {busyAction === "assign" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Layers className="mr-1.5 h-3.5 w-3.5" />}
                  Assign New Card
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleHardwareCommand("WRITE")}
                  disabled={!onlineHardwareReader || !readerSupportsWrite || !activePhysicalCard || busyAction !== null}
                  title={
                    !onlineHardwareReader
                      ? "Hardware write unavailable: no USB reader connected"
                      : !readerSupportsWrite
                        ? `Device ${onlineHardwareReader.compatibilityStatus} does not support NDEF writes`
                        : "Write NDEF URI and read back verify on connected reader"
                  }
                >
                  <Nfc className="mr-1.5 h-3.5 w-3.5" />
                  Write &amp; Verify
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setManualReadbackUrl(physicalNfcUrl ?? "");
                    setShowManualFallback((v) => !v);
                  }}
                  disabled={!activePhysicalCard || busyAction !== null}
                >
                  <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                  Manual Fallback
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleVerifyQr()}
                  disabled={!activePhysicalCard || !qrDestinationUrl || busyAction !== null}
                >
                  <QrCode className="mr-1.5 h-3.5 w-3.5" />
                  Verify QR
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleHardwareCommand("READ")}
                  disabled={!onlineHardwareReader || !readerSupportsRead || !activePhysicalCard || busyAction !== null}
                  title={
                    !onlineHardwareReader
                      ? "Requires connected CeleYou Connect hardware reader"
                      : !readerSupportsRead
                        ? "Connected device does not support NDEF reading"
                        : "Read NDEF content from card on connected reader"
                  }
                >
                  <Cpu className="mr-1.5 h-3.5 w-3.5" />
                  Read Card
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (physicalNfcUrl) {
                      window.open(physicalNfcUrl, "_blank", "noopener,noreferrer");
                    }
                  }}
                  disabled={!physicalNfcUrl}
                >
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Test Destination
                </Button>
              </div>
              {activePhysicalCard ? (
                <div className="pt-1 text-right">
                  <Link
                    href={`/admin/celeyou/production/registry`}
                    className="text-xs font-medium text-[#0B8A83] hover:underline"
                  >
                    Open Card in Registry →
                  </Link>
                </div>
              ) : null}
            </div>

            {/* Manual Encoding Fallback Form (§31) */}
            {showManualFallback && activePhysicalCard ? (
              <form
                onSubmit={(e) => void handleManualAttestSubmit(e)}
                className="space-y-2.5 rounded-xl border border-[#0B8A83]/40 bg-[#0B8A83]/5 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    Manual Encoding Fallback &amp; Attestation
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowManualFallback(false)}
                    className="text-slate-500 hover:text-slate-800"
                    aria-label="Close manual fallback"
                  >
                    <XCircle className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-600">
                  1. Copy <strong>{activePhysicalCard.nfcDestinationUrl}</strong>.{" "}
                  2. Encode as an NDEF URI record using NXP TagWriter, NFC Tools, or manufacturer utility.{" "}
                  3. Tap on phone &amp; paste verified readback URL below. Saved as{" "}
                  <strong>OPERATOR_ATTESTED</strong> (never AUTO_VERIFIED).
                </p>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">External Tool / App Used</label>
                  <Input
                    value={manualTool}
                    onChange={(e) => setManualTool(e.target.value)}
                    required
                    className="h-8 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Readback URL Observed on Tap</label>
                  <Input
                    value={manualReadbackUrl}
                    onChange={(e) => setManualReadbackUrl(e.target.value)}
                    placeholder="https://www.celeventic.com/n/..."
                    required
                    className="h-8 bg-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">Optional Chip UID (Hex)</label>
                  <Input
                    value={manualUid}
                    onChange={(e) => setManualUid(e.target.value)}
                    placeholder="04:A2:31:..."
                    className="h-8 bg-white font-mono text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-700">
                  <input
                    type="checkbox"
                    checked={manualQrVerified}
                    onChange={(e) => setManualQrVerified(e.target.checked)}
                  />
                  Printed QR code scanned and confirmed matching
                </label>
                <label className="flex items-start gap-2 text-[11px] font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={manualConfirmed}
                    onChange={(e) => setManualConfirmed(e.target.checked)}
                    required
                    className="mt-0.5"
                  />
                  I attest I tapped the physical card, confirmed exact URL readback, and verified the digital card opened.
                </label>
                <Input
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Optional inspection notes..."
                  className="h-8 bg-white text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowManualFallback(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={busyAction !== null || !manualConfirmed}>
                    {busyAction === "manual" ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" /> : null}
                    Save Attested Verification
                  </Button>
                </div>
              </form>
            ) : null}
          </div>

          {/* Shortcut Legend */}
          <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            Shortcuts: <kbd className="rounded border px-1">Ctrl/Cmd+K</kbd> Search ·{" "}
            <kbd className="rounded border px-1">Alt+C</kbd> Copy NFC URL ·{" "}
            <kbd className="rounded border px-1">Alt+T</kbd> Test URL ·{" "}
            <kbd className="rounded border px-1">Esc</kbd> Close dialogs
          </div>
        </section>
      </div>

      {/* Durable Operation Journal & Reconciliation Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Durable Encoding Operation Journal</h2>
            <p className="text-xs text-slate-500">
              Audit-grade record of automated and operator-attested encoding operations. Operations with uncertain outcomes require physical inspection before retry.
            </p>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Started</th>
                <th className="py-2 pr-3 font-medium">Serial / Card</th>
                <th className="py-2 pr-3 font-medium">Operation</th>
                <th className="py-2 pr-3 font-medium">Adapter / Tool</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Notes / Error</th>
                <th className="py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {context?.operations.items.length ? (
                context.operations.items.map((op) => (
                  <tr key={op.id}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-500">
                      {new Date(op.startedAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-mono font-semibold text-slate-900">
                        {op.physicalCard.serialNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {op.physicalCard.digitalCard?.displayName ?? "—"}
                      </div>
                    </td>
                    <td className="py-2 pr-3 font-medium">{op.operationType}</td>
                    <td className="py-2 pr-3 text-slate-600">
                      {op.adapterType}
                      {op.adapterVersion ? ` (${op.adapterVersion})` : ""}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          op.status === "SUCCEEDED"
                            ? "bg-emerald-50 text-emerald-700"
                            : op.status === "RECONCILIATION_REQUIRED"
                              ? "bg-amber-100 text-amber-900"
                              : op.status === "FAILED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {op.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 max-w-xs truncate text-slate-600">
                      {op.errorMessage || op.reconciliationNotes || "—"}
                    </td>
                    <td className="py-2 text-right">
                      {op.status === "RECONCILIATION_REQUIRED" || op.status === "FAILED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReconcileOp(op);
                            setReconcileObservedUrl(op.expectedUrl ?? "");
                          }}
                        >
                          <Wrench className="mr-1 h-3 w-3" /> Reconcile
                        </Button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No encoding operations recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Uncertain Write Reconciliation Modal (§15) */}
      {reconcileOp ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reconcile-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <form
            onSubmit={(e) => void handleReconcileSubmit(e)}
            className="w-full max-w-lg space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="reconcile-dialog-title" className="text-base font-semibold text-slate-900">
                  Reconcile Uncertain Encoding Operation
                </h3>
                <p className="text-xs text-slate-500">
                  Inspect the physical card ({reconcileOp.physicalCard.serialNumber}) before resolving. Never blindly retry a partial write.
                </p>
              </div>
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
              <div>
                Expected destination: <span className="font-mono">{reconcileOp.expectedUrl}</span>
              </div>
            </div>

            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-700">Observed Physical Tag State</span>
              <select
                value={reconcileState}
                onChange={(e) => setReconcileState(e.target.value as TagContentState)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
              >
                <option value="ENCODED_MATCHING">ENCODED_MATCHING (Expected URL read back)</option>
                <option value="ENCODED_CONFLICTING">ENCODED_CONFLICTING (Wrong/partial URL)</option>
                <option value="BLANK">BLANK / Unwritten</option>
                <option value="LOCKED">LOCKED / Read-Only</option>
                <option value="DAMAGED">DAMAGED / Unreadable</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-700">Observed NDEF URL (if readable)</span>
              <Input
                value={reconcileObservedUrl}
                onChange={(e) => setReconcileObservedUrl(e.target.value)}
                placeholder="https://www.celeventic.com/n/..."
                className="font-mono text-xs"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-700">Observed Chip UID (optional)</span>
              <Input
                value={reconcileUid}
                onChange={(e) => setReconcileUid(e.target.value)}
                placeholder="04:..."
                className="font-mono text-xs"
              />
            </label>

            <label className="block text-xs">
              <span className="mb-1 block font-medium text-slate-700">Inspection Notes (required)</span>
              <Input
                value={reconcileNotes}
                onChange={(e) => setReconcileNotes(e.target.value)}
                required
                minLength={5}
                placeholder="Tested card readback after network recovery..."
                className="text-xs"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={reconcileQuarantine}
                onChange={(e) => setReconcileQuarantine(e.target.checked)}
              />
              Quarantine physical card if readback mismatches
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setReconcileOp(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={busyAction !== null}>
                Confirm Reconciliation
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </ProductionHubShell>
  );
}
