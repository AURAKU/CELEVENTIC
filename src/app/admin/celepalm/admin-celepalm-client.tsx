"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { celepalmCopy } from "@/lib/celepalm/copy";

type ConsentRow = {
  id: string;
  userId: string;
  policyVersion: string;
  acceptedAt: string;
  withdrawnAt: string | null;
  active: boolean;
};

type Payload = {
  matchingReady: boolean;
  authorizesPayments: boolean;
  templatesStored: boolean;
  policyVersion: string;
  page: number;
  total: number;
  items: ConsentRow[];
  providers?: Array<{ id: string; kind: string; healthy: boolean; matchingEnabled: boolean }>;
  flags?: Record<string, boolean>;
  stats?: {
    preferenceRows: number;
    enrollmentRows: number;
    blockedMatcherRows: number;
    activeCredentialRefs: number;
  };
  retention?: { rawImagesRetained: boolean; templatesStored: boolean; consentMetadataOnly: boolean };
  recentFailures?: Array<{ id: string; userId: string; kind: string; createdAt: string }>;
  terminalPayment?: { biometricPaymentAuthorizationEnabled: boolean };
  cameraCredentialStorageEnabled?: boolean;
};

type TerminalAdmin = {
  terminals: { total: number; active: number; simulators: number; revoked: number; items: unknown[] };
  enrollmentAvailability: { cameraCredentialRows: number; paymentAuthPermissionEnforced: boolean };
};

export function AdminCelePalmClient() {
  const { locale } = useLocale();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Payload | null>(null);
  const [devices, setDevices] = useState<{
    page: number;
    total: number;
    items: Array<{ id: string; ownerUserId: string; label: string; hardwareClass: string; status: string }>;
  } | null>(null);
  const [devicePage, setDevicePage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [terminals, setTerminals] = useState<TerminalAdmin | null>(null);

  useEffect(() => {
    void fetch(`/api/admin/celepalm?page=${page}&limit=20`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as { success?: boolean; data?: Payload; error?: string } | null;
        if (!res.ok || !json?.success || !json.data) {
          setError(json?.error || celepalmCopy("adminLoadFail", locale));
          return;
        }
        setError(null);
        setData(json.data);
      })
      .catch(() => setError(celepalmCopy("adminLoadFail", locale)));
  }, [page, locale]);

  useEffect(() => {
    void fetch("/api/admin/celepalm/terminals")
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          data?: TerminalAdmin;
        } | null;
        if (res.ok && json?.success && json.data) setTerminals(json.data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    void fetch(`/api/admin/celepalm/devices?page=${devicePage}&limit=20`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          data?: { page: number; total: number; items: Array<{ id: string; ownerUserId: string; label: string; hardwareClass: string; status: string }> };
        } | null;
        if (res.ok && json?.success && json.data) setDevices(json.data);
      })
      .catch(() => undefined);
  }, [devicePage]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{celepalmCopy("adminTitle", locale)}</h1>
        <p className="mt-1 text-sm text-slate-600">{celepalmCopy("adminLead", locale)}</p>
      </div>
      {data ? (
        <p className="text-sm text-slate-700">
          {celepalmCopy("adminMatching", locale)}{" "}
          {data.matchingReady ? celepalmCopy("adminReady", locale) : celepalmCopy("adminGated", locale)} ·{" "}
          {celepalmCopy("adminPayments", locale)}{" "}
          {data.authorizesPayments
            ? celepalmCopy("adminAuthorized", locale)
            : celepalmCopy("adminNotAuthorized", locale)}{" "}
          · {celepalmCopy("adminTemplates", locale)}:{" "}
          {data.templatesStored ? celepalmCopy("adminYes", locale) : celepalmCopy("adminNo", locale)} ·{" "}
          {celepalmCopy("adminPolicy", locale)} {data.policyVersion}
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {data?.providers ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold">{celepalmCopy("adminProviders", locale)}</h2>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {data.providers.map((provider) => (
              <li key={provider.id}>
                {provider.kind} · {provider.healthy ? celepalmCopy("adminReady", locale) : celepalmCopy("adminGated", locale)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {data?.flags ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold">{celepalmCopy("adminFlags", locale)}</h2>
          <p className="mt-1 text-xs text-slate-600">
            {Object.entries(data.flags)
              .map(([key, value]) => `${key}: ${value ? "on" : "off"}`)
              .join(" · ")}
          </p>
        </section>
      ) : null}
      {data?.stats ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold">{celepalmCopy("adminStats", locale)}</h2>
          <p className="mt-1 text-xs text-slate-600">
            {data.stats.enrollmentRows} enrollments · {data.stats.blockedMatcherRows} blocked ·{" "}
            {data.stats.activeCredentialRefs} active credential refs
          </p>
        </section>
      ) : null}
      {data?.retention ? (
        <p className="text-xs text-slate-600">
          {celepalmCopy("adminRetention", locale)}: templates {data.retention.templatesStored ? "yes" : "no"}
        </p>
      ) : null}
      {data?.recentFailures?.length ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold">Recent incidents / failures</h2>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-slate-600">
            {data.recentFailures.map((row) => (
              <li key={row.id}>
                {row.createdAt} · {row.kind} · {row.userId.slice(0, 8)}…
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-xs text-slate-600">{celepalmCopy("adminPaymentAuthFlag", locale)}</p>
      {terminals ? (
        <section className="rounded-xl border border-slate-200 p-3 text-sm">
          <h2 className="font-semibold">{celepalmCopy("adminTerminals", locale)}</h2>
          <p className="mt-1 text-xs text-slate-600">
            {terminals.terminals.active} active · {terminals.terminals.simulators} simulators ·{" "}
            {terminals.enrollmentAvailability.cameraCredentialRows} encrypted credential rows
          </p>
        </section>
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">{celepalmCopy("adminUser", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminAccepted", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminWithdrawn", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminActive", locale)}</th>
            </tr>
          </thead>
          <tbody>
            {(data?.items ?? []).map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="px-3 py-2 font-mono text-xs">{row.userId}</td>
                <td className="px-3 py-2">{row.acceptedAt}</td>
                <td className="px-3 py-2">{row.withdrawnAt ?? "—"}</td>
                <td className="px-3 py-2">
                  {row.active ? celepalmCopy("adminYes", locale) : celepalmCopy("adminNo", locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          {celepalmCopy("adminPrevious", locale)}
        </button>
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={!data || page * 20 >= data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          {celepalmCopy("adminNext", locale)}
        </button>
      </div>
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{celepalmCopy("adminDevices", locale)}</h2>
        <p className="mt-1 text-sm text-slate-600">{celepalmCopy("adminDevicesLead", locale)}</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">{celepalmCopy("adminUser", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminDeviceLabel", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminHardware", locale)}</th>
              <th className="px-3 py-2">{celepalmCopy("adminActive", locale)}</th>
            </tr>
          </thead>
          <tbody>
            {(devices?.items ?? []).map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="px-3 py-2 font-mono text-xs">{row.ownerUserId}</td>
                <td className="px-3 py-2">{row.label}</td>
                <td className="px-3 py-2">{row.hardwareClass}</td>
                <td className="px-3 py-2">{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={devicePage <= 1}
          onClick={() => setDevicePage((p) => Math.max(1, p - 1))}
        >
          {celepalmCopy("adminPrevious", locale)}
        </button>
        <button
          type="button"
          className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          disabled={!devices || devicePage * 20 >= devices.total}
          onClick={() => setDevicePage((p) => p + 1)}
        >
          {celepalmCopy("adminNext", locale)}
        </button>
      </div>
    </div>
  );
}
