"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  KeyRound,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  ShieldOff,
  Usb,
  WifiOff,
} from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type WorkstationDevice = {
  id: string;
  adapterType: string;
  transportId: string;
  manufacturer: string;
  model: string;
  vendorId: string | null;
  productId: string | null;
  serialNumber: string | null;
  firmwareVersion: string | null;
  compatibilityStatus: string;
  capabilities: Record<string, string>;
  diagnostics?: {
    connectionProtocol?: string | null;
    driverGuidance?: string | null;
    driverStatus?: string | null;
    interfaces?: string[];
    supportedProtocols?: string[];
    compatibleAdapters?: string[];
    knownChipCompatibility?: string[];
    missingDriversOrSdks?: string[];
  };
  compatibility?: {
    id: string;
    compatibilityStatus: string;
    knownLimitations: string | null;
    driverRequirements: string | null;
  } | null;
  isConnected: boolean;
  lastSeenAt: string | null;
};

type WorkstationRow = {
  id: string;
  code: string;
  name: string;
  hostname: string | null;
  osPlatform: string | null;
  osArch: string | null;
  appVersion: string | null;
  agentRuntime?: {
    protocolVersion: string | null;
    agentVersion: string | null;
    nodeVersion: string | null;
    electronVersion: string | null;
    abi: string | null;
  } | null;
  status: string;
  online: boolean;
  pairedAt: string | null;
  lastHeartbeatAt: string | null;
  revocationReason: string | null;
  activeSessionsCount: number;
  commandsCount: number;
  devices: WorkstationDevice[];
};

export function WorkstationsClient() {
  const [items, setItems] = useState<WorkstationRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [mintedPairing, setMintedPairing] = useState<{
    code: string;
    pairingCode: string;
    expiresAt: string;
  } | null>(null);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/celeyou/production/workstations?page=${page}&limit=15`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load workstations.");
      }
      setItems(json.data.items);
      setTotalPages(json.data.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workstations.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void load({ silent: true });
    }, 5000);
    return () => clearInterval(id);
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/celeyou/production/workstations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: newCode.trim(), name: newName.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not create workstation.");
      }
      setMintedPairing({
        code: json.data.workstation.code,
        pairingCode: json.data.pairingCode,
        expiresAt: json.data.pairingCodeExpiresAt,
      });
      setNewCode("");
      setNewName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create workstation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRotatePairing(id: string) {
    setError(null);
    const res = await fetch(`/api/admin/celeyou/production/workstations/${id}/rotate-pairing`, {
      method: "POST",
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Could not rotate pairing code.");
      return;
    }
    setMintedPairing({
      code: json.data.code,
      pairingCode: json.data.pairingCode,
      expiresAt: json.data.pairingCodeExpiresAt,
    });
  }

  async function handleRevoke(ws: WorkstationRow) {
    const reason = window.prompt(
      `Enter revocation reason for ${ws.code} (at least 5 characters):`,
      "Workstation retired or rotated"
    );
    if (!reason) return;
    const res = await fetch(`/api/admin/celeyou/production/workstations/${ws.id}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Could not revoke workstation.");
      return;
    }
    await load();
  }

  async function handleDownloadDiagnostics(ws: WorkstationRow) {
    const res = await fetch(`/api/admin/celeyou/production/workstations/${ws.id}/diagnostics`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to export diagnostics.");
      return;
    }
    const blob = new Blob([JSON.stringify(json.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `celeyou-ws-${ws.code.toLowerCase()}-diagnostics.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <ProductionHubShell
      title="Workstation Management & CeleYou Connect"
      subtitle="Register production benches, issue single-use 15-minute pairing codes for CeleYou Connect (macOS/Windows), monitor live USB hardware readers, and revoke compromised credentials."
      actions={
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {mintedPairing ? (
        <div className="rounded-2xl border border-[#0B8A83] bg-[#0B8A83]/5 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-slate-900">
                Single-Use Pairing Code for {mintedPairing.code}
              </div>
              <p className="text-xs text-slate-600">
                Shown once. Enter this code inside the CeleYou Connect desktop app before{" "}
                {new Date(mintedPairing.expiresAt).toLocaleTimeString()}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <code className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-base font-bold tracking-widest text-slate-900">
                {mintedPairing.pairingCode}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void navigator.clipboard.writeText(mintedPairing.pairingCode)}
              >
                <ClipboardCopy className="mr-1 h-3.5 w-3.5" /> Copy
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Register New Workstation */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <label className="text-xs text-slate-600">
          <span className="mb-1 block font-semibold">Workstation Code</span>
          <Input
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="WS-ACCRA-01"
            required
            className="w-44 font-mono text-xs uppercase"
          />
        </label>
        <label className="flex-1 text-xs text-slate-600 min-w-[200px]">
          <span className="mb-1 block font-semibold">Location / Bench Name</span>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Accra HQ Encoding Bench #1"
            required
            className="text-xs"
          />
        </label>
        <Button type="submit" size="sm" disabled={submitting} className="bg-[#0B8A83] text-white">
          {submitting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
          Create &amp; Mint Pairing Code
        </Button>
      </form>

      {/* Workstations List */}
      <div className="space-y-3">
        {items.length ? (
          items.map((ws) => (
            <div key={ws.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Monitor className="h-4 w-4 text-[#0B8A83]" />
                    <span className="font-mono text-sm font-bold text-slate-900">{ws.code}</span>
                    <span className="text-sm font-medium text-slate-700">— {ws.name}</span>
                    {ws.online ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        <WifiOff className="h-3 w-3" /> {ws.status}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    OS: {ws.osPlatform ?? "Not paired"} {ws.osArch ?? ""} · Desktop v{ws.appVersion ?? "—"} · Agent v
                    {ws.agentRuntime?.agentVersion ?? "—"}
                    {ws.agentRuntime?.electronVersion ? ` · Electron ${ws.agentRuntime.electronVersion}` : ""}
                    {ws.agentRuntime?.abi ? ` (ABI ${ws.agentRuntime.abi})` : ""} · Protocol v
                    {ws.agentRuntime?.protocolVersion ?? "—"} ·
                    Last heartbeat: {ws.lastHeartbeatAt ? new Date(ws.lastHeartbeatAt).toLocaleString() : "Never"}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {ws.status !== "REVOKED" ? (
                    <Button size="sm" variant="outline" onClick={() => void handleRotatePairing(ws.id)}>
                      <KeyRound className="mr-1 h-3.5 w-3.5" /> New Pairing Code
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => void handleDownloadDiagnostics(ws)}>
                    <Download className="mr-1 h-3.5 w-3.5" /> Diagnostics
                  </Button>
                  {ws.status !== "REVOKED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleRevoke(ws)}
                      className="text-rose-700 hover:bg-rose-50"
                    >
                      <ShieldOff className="mr-1 h-3.5 w-3.5" /> Revoke
                    </Button>
                  ) : null}
                </div>
              </div>

              {/* Connected Hardware Readers */}
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-700">Attached Readers &amp; Capabilities</div>
                {ws.devices.some((d) => d.isConnected) ? (
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {ws.devices.filter((d) => d.isConnected).map((d) => {
                      const canWrite = d.capabilities.writeNdef === "SUPPORTED";
                      const diag = d.diagnostics ?? {};
                      return (
                        <div
                          key={d.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                              <Usb className="h-3.5 w-3.5 shrink-0 text-[#0B8A83]" />
                              {d.manufacturer} {d.model}
                            </span>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                d.isConnected
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {d.isConnected ? "CONNECTED" : "DISCONNECTED"}
                            </span>
                          </div>
                          <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
                            <div>
                              VID:PID <span className="font-mono font-semibold">{d.vendorId || "—"}:{d.productId || "—"}</span>
                              {d.serialNumber ? <> · Serial: <span className="font-mono">{d.serialNumber}</span></> : null}
                              {" · "}Adapter: <strong>{d.adapterType}</strong> · Compatibility:{" "}
                              <strong>{d.compatibilityStatus}</strong>
                            </div>
                            <div>
                              Read: <strong>{d.capabilities.readNdef ?? "UNKNOWN"}</strong> · Write:{" "}
                              <strong>{d.capabilities.writeNdef ?? "UNKNOWN"}</strong>
                              {diag.connectionProtocol ? <> · Protocol: {diag.connectionProtocol}</> : null}
                            </div>
                            {diag.driverStatus ? (
                              <div>Driver: {diag.driverStatus}</div>
                            ) : null}
                            {Array.isArray(diag.knownChipCompatibility) && diag.knownChipCompatibility.length > 0 ? (
                              <div>Chips: {diag.knownChipCompatibility.join(" · ")}</div>
                            ) : null}
                            {Array.isArray(diag.missingDriversOrSdks) && diag.missingDriversOrSdks.length > 0 ? (
                              <div>Missing Drivers / SDKs: {diag.missingDriversOrSdks.join(" · ")}</div>
                            ) : null}
                            {!canWrite ? (
                              <div className="mt-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-900">
                                ⚠ Compatibility warning ({d.compatibilityStatus}):{" "}
                                {diag.driverGuidance ||
                                  d.compatibility?.knownLimitations ||
                                  "Not verified or lacks NDEF write capability."}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    {ws.devices.length
                      ? "No reader currently connected to this workstation."
                      : "No hardware readers reported by this workstation yet."}
                  </p>
                )}
              </div>
            </div>
          ))
        ) : !loading ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No production workstations registered yet. Create one above to generate a pairing code for CeleYou Connect.
          </div>
        ) : null}
      </div>

      {totalPages > 1 ? (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
            Prev
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
            Next
          </Button>
        </div>
      ) : null}
    </ProductionHubShell>
  );
}
