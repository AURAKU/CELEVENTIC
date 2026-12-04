"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Globe,
  HardDrive,
  RefreshCw,
  Search,
  ShieldAlert,
  Usb,
} from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeReaderStatus } from "@/lib/celeyou-production/reader-classification";
import {
  detectBrowserHardwareCapabilities,
  type BrowserHardwareCapabilities,
} from "@/lib/celeyou-production/browser-hardware";

type CompatibilityProfile = {
  id: string;
  manufacturer: string;
  model: string;
  vendorId: string | null;
  productId: string | null;
  connectionProtocol: string;
  adapterType: string;
  driverRequirements: string | null;
  osSupport: string[];
  supportedChips: string[];
  canRead: boolean;
  canWrite: boolean;
  canNdef: boolean;
  canFormat: boolean;
  canLock: boolean;
  testedAdapterVersion: string | null;
  compatibilityStatus: string;
  lastVerifiedAt: string | null;
  knownLimitations: string | null;
};

type AttachedDevice = {
  id: string;
  adapterType: string;
  manufacturer: string;
  model: string;
  vendorId: string | null;
  productId: string | null;
  serialNumber: string | null;
  compatibilityStatus: string;
  capabilities: Record<string, string>;
  diagnostics?: {
    connectionProtocol?: string | null;
    driverGuidance?: string | null;
    driverStatus?: string | null;
    interfaces?: string[];
    compatibleAdapters?: string[];
    knownChipCompatibility?: string[];
    missingDriversOrSdks?: string[];
  };
  compatibility?: {
    knownLimitations: string | null;
    driverRequirements: string | null;
  } | null;
  isConnected: boolean;
  lastSeenAt: string | null;
  workstation: { id: string; code: string; name: string; status: string };
};

const STATUS_PILL: Record<string, string> = {
  VERIFIED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PARTIALLY_SUPPORTED: "bg-teal-50 text-teal-800 border-teal-200",
  READ_ONLY: "bg-amber-50 text-amber-800 border-amber-200",
  DRIVER_REQUIRED: "bg-sky-50 text-sky-800 border-sky-200",
  SDK_REQUIRED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  UNTESTED: "bg-slate-100 text-slate-700 border-slate-200",
  UNSUPPORTED: "bg-rose-50 text-rose-700 border-rose-200",
  INCOMPATIBLE: "bg-rose-100 text-rose-900 border-rose-300",
};

export function DevicesClient() {
  const [profiles, setProfiles] = useState<CompatibilityProfile[]>([]);
  const [devices, setDevices] = useState<AttachedDevice[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [browserCaps, setBrowserCaps] = useState<BrowserHardwareCapabilities | null>(null);

  // Unknown USB Triage state
  const [triageVid, setTriageVid] = useState("");
  const [triagePid, setTriagePid] = useState("");
  const [triageIface, setTriageIface] = useState("CCID_0x0B");
  const [triageResult, setTriageResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    setBrowserCaps(detectBrowserHardwareCapabilities());
  }, []);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "20",
        status: statusFilter,
      });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/admin/celeyou/production/hardware?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load hardware registry.");
      setProfiles(json.data.compatibility.items);
      setTotalPages(json.data.compatibility.pages);
      setDevices(json.data.connectedDevices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load hardware registry.");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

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

  async function handleTriage(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/celeyou/production/hardware/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId: triageVid.trim() || null,
        productId: triagePid.trim() || null,
        exposedInterfaces: [triageIface],
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Triage failed.");
      return;
    }
    setTriageResult(json.data as Record<string, unknown>);
  }

  return (
    <ProductionHubShell
      title="Device Management & Hardware Compatibility Registry"
      subtitle="Verified hardware profiles, read-only/125 kHz exclusions, connected workstation readers, browser Web API diagnostics, and non-destructive unknown USB device triage."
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

      {/* Browser Hardware Runtime APIs (Adapter F) */}
      {browserCaps ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Globe className="h-4 w-4 text-[#0B8A83]" />
              Adapter F: Current Browser Hardware API Runtime Capabilities
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5">
                Web NFC: <strong>{browserCaps.webNfcAvailable ? "Available" : "Unavailable"}</strong>
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5">
                WebUSB: <strong>{browserCaps.webUsbAvailable ? "Available" : "Unavailable"}</strong>
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5">
                WebHID: <strong>{browserCaps.webHidAvailable ? "Available" : "Unavailable"}</strong>
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5">
                Web Serial: <strong>{browserCaps.webSerialAvailable ? "Available" : "Unavailable"}</strong>
              </span>
            </div>
          </div>
          <p className="mt-2 text-slate-600">{browserCaps.guidance}</p>
        </div>
      ) : null}

      {/* Unknown USB Device Triage (§7) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldAlert className="h-4 w-4 text-[#0B8A83]" />
          Non-Destructive Unknown USB Reader Triage
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Enter USB Vendor/Product IDs or interface class to determine safe adapter routing without issuing undocumented write commands.
        </p>
        <form onSubmit={(e) => void handleTriage(e)} className="mt-3 flex flex-wrap items-end gap-3 text-xs">
          <label>
            <span className="mb-1 block font-medium text-slate-700">USB Vendor ID (hex)</span>
            <Input
              value={triageVid}
              onChange={(e) => setTriageVid(e.target.value)}
              placeholder="072f"
              className="w-28 font-mono text-xs"
            />
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">USB Product ID (hex)</span>
            <Input
              value={triagePid}
              onChange={(e) => setTriagePid(e.target.value)}
              placeholder="223b"
              className="w-28 font-mono text-xs"
            />
          </label>
          <label>
            <span className="mb-1 block font-medium text-slate-700">Exposed USB Interface</span>
            <select
              value={triageIface}
              onChange={(e) => setTriageIface(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            >
              <option value="CCID_0x0B">USB CCID Smart Card (0x0B)</option>
              <option value="HID_KEYBOARD">USB HID Keyboard Wedge</option>
              <option value="USB_SERIAL">USB Serial (CDC/UART)</option>
              <option value="VENDOR_0xFF">Proprietary Vendor Interface (0xFF)</option>
            </select>
          </label>
          <Button type="submit" size="sm" className="bg-[#0B8A83] text-white">
            Inspect Safe Capabilities
          </Button>
        </form>

        {triageResult ? (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center justify-between">
              <div>
                Recommended Adapter: <strong>{String(triageResult.recommendedAdapter)}</strong> ·{" "}
                Driver Guidance: <span>{String(triageResult.driverGuidance)}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(triageResult.redactedDiagnosticBundle, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `usb-triage-${Date.now()}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download className="mr-1 h-3 w-3" /> Export Bundle
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Connected Hardware Inventory Across Workstations */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Usb className="h-4 w-4 text-[#0B8A83]" />
          Connected Workstation Hardware ({devices.filter((d) => d.isConnected).length})
        </div>
        {devices.some((d) => d.isConnected) ? (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {devices.filter((d) => d.isConnected).map((d) => {
              const diag = d.diagnostics ?? {};
              const canWrite = d.capabilities?.writeNdef === "SUPPORTED";
              return (
                <div key={d.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {d.manufacturer} {d.model}
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        d.isConnected
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {d.isConnected ? "CONNECTED" : "DISCONNECTED"}
                    </span>
                  </div>
                  <div className="mt-1 space-y-0.5 text-[11px] text-slate-600">
                    <div>
                      Bench: <strong>{d.workstation.code}</strong> · VID:PID{" "}
                      <span className="font-mono font-semibold">
                        {d.vendorId || "—"}:{d.productId || "—"}
                      </span>
                      {d.serialNumber ? <> · Serial: <span className="font-mono">{d.serialNumber}</span></> : null}
                    </div>
                    <div>
                      Adapter: <strong>{d.adapterType}</strong> · Compatibility:{" "}
                      <strong>{d.compatibilityStatus}</strong> · Write:{" "}
                      <strong>{d.capabilities?.writeNdef ?? "UNKNOWN"}</strong> · Read:{" "}
                      <strong>{d.capabilities?.readNdef ?? "UNKNOWN"}</strong>
                    </div>
                    {diag.driverStatus ? <div>Driver: {diag.driverStatus}</div> : null}
                    {Array.isArray(diag.interfaces) && diag.interfaces.length > 0 ? (
                      <div>Interfaces: {diag.interfaces.join(", ")}</div>
                    ) : null}
                    {diag.connectionProtocol ? (
                      <div>Protocol: {diag.connectionProtocol}</div>
                    ) : null}
                    {Array.isArray(diag.compatibleAdapters) && diag.compatibleAdapters.length > 0 ? (
                      <div>Adapters: {diag.compatibleAdapters.join(" · ")}</div>
                    ) : null}
                    {Array.isArray(diag.knownChipCompatibility) && diag.knownChipCompatibility.length > 0 ? (
                      <div>Known Chips: {diag.knownChipCompatibility.join(" · ")}</div>
                    ) : null}
                    {Array.isArray(diag.missingDriversOrSdks) && diag.missingDriversOrSdks.length > 0 ? (
                      <div>Missing Drivers / SDKs: {diag.missingDriversOrSdks.join(" · ")}</div>
                    ) : null}
                    {!canWrite ? (
                      <div className="mt-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-900">
                        ⚠ {describeReaderStatus(d.compatibilityStatus).label}:{" "}
                        {describeReaderStatus(d.compatibilityStatus).detail ||
                          diag.driverGuidance ||
                          d.compatibility?.knownLimitations ||
                          "Device is not verified or ready to write NDEF URLs."}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">
            {devices.length
              ? "No hardware reader is currently connected. Previously seen devices are listed below."
              : "No USB hardware readers have connected through CeleYou Connect yet."}
          </p>
        )}
        {devices.some((d) => !d.isConnected) ? (
          <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <summary className="cursor-pointer font-semibold text-slate-700">
              Previously seen / disconnected ({devices.filter((d) => !d.isConnected).length})
            </summary>
            <ul className="mt-2 space-y-1">
              {devices
                .filter((d) => !d.isConnected)
                .map((d) => (
                  <li key={d.id}>
                    {d.manufacturer} {d.model} · <span className="font-mono">{d.vendorId || "—"}:{d.productId || "—"}</span>{" "}
                    · {d.adapterType} · {d.workstation.code} · last seen{" "}
                    {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : "unknown"}
                  </li>
                ))}
            </ul>
          </details>
        ) : null}
      </div>

      {/* Compatibility Registry Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <HardDrive className="h-4 w-4 text-[#0B8A83]" />
            Hardware Compatibility Registry
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search model, VID, PID..."
                className="h-8 w-52 pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="UNTESTED">UNTESTED</option>
              <option value="PARTIALLY_SUPPORTED">PARTIALLY_SUPPORTED</option>
              <option value="READ_ONLY">READ_ONLY</option>
              <option value="UNSUPPORTED">UNSUPPORTED</option>
              <option value="SDK_REQUIRED">SDK_REQUIRED</option>
            </select>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Manufacturer &amp; Model</th>
                <th className="py-2 pr-3">VID:PID</th>
                <th className="py-2 pr-3">Adapter</th>
                <th className="py-2 pr-3">Read / Write / NDEF / Lock</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Notes &amp; Drivers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">
                      {p.manufacturer} {p.model}
                    </div>
                    <div className="text-[11px] text-slate-500">{p.connectionProtocol}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px]">
                    {p.vendorId || "—"}:{p.productId || "—"}
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{p.adapterType}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      <span className={`rounded px-1.5 py-0.5 ${p.canRead ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        R:{p.canRead ? "Y" : "N"}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 ${p.canWrite ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        W:{p.canWrite ? "Y" : "N"}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 ${p.canNdef ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        NDEF:{p.canNdef ? "Y" : "N"}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 ${p.canLock ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        Lock:{p.canLock ? "Y" : "N"}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_PILL[p.compatibilityStatus] ?? STATUS_PILL.UNTESTED
                      }`}
                    >
                      {p.compatibilityStatus === "VERIFIED" ? <CheckCircle2 className="h-3 w-3" /> : null}
                      {p.compatibilityStatus}
                    </span>
                  </td>
                  <td className="py-2.5 text-[11px] text-slate-600">
                    <div>{p.knownLimitations || "—"}</div>
                    {p.driverRequirements ? (
                      <div className="text-slate-400">Drivers: {p.driverRequirements}</div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              Prev
            </Button>
            <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
              Next
            </Button>
          </div>
        ) : null}
      </div>
    </ProductionHubShell>
  );
}
