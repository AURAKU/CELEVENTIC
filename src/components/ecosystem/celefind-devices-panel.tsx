"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type DeviceItem = {
  id: string;
  displayName: string;
  deviceClass: string;
  classLabel: string;
  tracking: string;
  locationReason: string;
};

type ClassOption = {
  id: string;
  label: string;
  tracking: string;
};

type Labels = {
  registerDevice: string;
  removeDevice: string;
  deviceNameLabel: string;
  deviceClassLabel: string;
  recipientLabel: string;
  previewTransfer: string;
  confirmTransfer: string;
  transferPreview: string;
  transferDone: string;
  deviceSaveFailed: string;
  trustedLabel: string;
  previewShare: string;
  confirmShare: string;
  revokeShare: string;
  sharePreview: string;
  shareDone: string;
  shareRevoked: string;
};

const controlClass =
  "mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

/** Register, remove, and transfer controls. Buttons stay at least 44px. No map is rendered. */
export function CeleFindDevicesPanel({
  devices,
  classes,
  labels,
}: {
  devices: DeviceItem[];
  classes: ClassOption[];
  labels: Labels;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [deviceClass, setDeviceClass] = useState(classes[0]?.id ?? "CELEYOU_STANDARD");
  const [recipients, setRecipients] = useState<Record<string, string>>({});
  const [trusted, setTrusted] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function register(event: FormEvent) {
    event.preventDefault();
    setPending("register");
    setError(null);
    setNotice(null);
    const response = await fetch("/api/v2/celefind/devices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceClass, displayName: name }),
    });
    setPending(null);
    if (!response.ok) {
      setError(labels.deviceSaveFailed);
      return;
    }
    setName("");
    router.refresh();
  }

  async function remove(deviceId: string) {
    setPending(`${deviceId}:remove`);
    setError(null);
    setNotice(null);
    const response = await fetch("/api/v2/celefind/devices/remove", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceId }),
    });
    setPending(null);
    if (!response.ok) {
      setError(labels.deviceSaveFailed);
      return;
    }
    router.refresh();
  }

  async function transfer(deviceId: string, confirm: boolean) {
    setPending(`${deviceId}:${confirm ? "confirm" : "preview"}`);
    setError(null);
    setNotice(null);
    const response = await fetch("/api/v2/celefind/devices/transfer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        deviceId,
        recipientUserId: recipients[deviceId] ?? "",
        confirm,
      }),
    });
    const payload = (await response.json().catch(() => null)) as {
      data?: { preview?: boolean; persisted?: boolean };
    } | null;
    setPending(null);
    if (!response.ok) {
      setError(labels.deviceSaveFailed);
      return;
    }
    if (payload?.data?.preview) {
      setNotice(labels.transferPreview);
      return;
    }
    if (payload?.data?.persisted) {
      setNotice(labels.transferDone);
      router.refresh();
    }
  }

  async function share(deviceId: string, confirm: boolean, revoke = false) {
    setPending(`${deviceId}:${revoke ? "revoke" : confirm ? "share" : "share-preview"}`);
    setError(null);
    setNotice(null);
    const response = await fetch("/api/v2/celefind/devices/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        deviceId,
        trustedUserId: trusted[deviceId] ?? "",
        confirm,
        revoke,
      }),
    });
    const payload = (await response.json().catch(() => null)) as {
      data?: { preview?: boolean; persisted?: boolean };
    } | null;
    setPending(null);
    if (!response.ok) {
      setError(labels.deviceSaveFailed);
      return;
    }
    if (revoke && payload?.data?.persisted) {
      setNotice(labels.shareRevoked);
      return;
    }
    if (payload?.data?.preview) {
      setNotice(labels.sharePreview);
      return;
    }
    if (payload?.data?.persisted) {
      setNotice(labels.shareDone);
    }
  }

  return (
    <div className="mt-3 space-y-4">
      <form className="space-y-3" onSubmit={register}>
        <label className="block text-sm font-medium text-slate-800 dark:text-slate-100">
          {labels.deviceNameLabel}
          <input
            className={controlClass}
            value={name}
            maxLength={200}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-800 dark:text-slate-100">
          {labels.deviceClassLabel}
          <select
            className={controlClass}
            value={deviceClass}
            onChange={(event) => setDeviceClass(event.target.value)}
          >
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} ({item.tracking})
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" className="min-h-11 min-w-11" disabled={pending !== null}>
          {labels.registerDevice}
        </Button>
      </form>
      {devices.length > 0 ? (
        <ul className="space-y-3">
          {devices.map((device) => (
            <li
              key={device.id}
              className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
            >
              <p className="font-semibold text-slate-900 dark:text-white">{device.displayName}</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {device.classLabel}: {device.tracking}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{device.locationReason}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => remove(device.id)}
                >
                  {labels.removeDevice}
                </Button>
              </div>
              <label className="mt-3 block text-sm font-medium text-slate-800 dark:text-slate-100">
                {labels.recipientLabel}
                <input
                  className={controlClass}
                  value={recipients[device.id] ?? ""}
                  maxLength={200}
                  onChange={(event) =>
                    setRecipients((current) => ({ ...current, [device.id]: event.target.value }))
                  }
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => transfer(device.id, false)}
                >
                  {labels.previewTransfer}
                </Button>
                <Button
                  type="button"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => transfer(device.id, true)}
                >
                  {labels.confirmTransfer}
                </Button>
              </div>
              <label className="mt-3 block text-sm font-medium text-slate-800 dark:text-slate-100">
                {labels.trustedLabel}
                <input
                  className={controlClass}
                  value={trusted[device.id] ?? ""}
                  maxLength={200}
                  onChange={(event) =>
                    setTrusted((current) => ({ ...current, [device.id]: event.target.value }))
                  }
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => share(device.id, false)}
                >
                  {labels.previewShare}
                </Button>
                <Button
                  type="button"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => share(device.id, true)}
                >
                  {labels.confirmShare}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-11"
                  disabled={pending !== null}
                  onClick={() => share(device.id, true, true)}
                >
                  {labels.revokeShare}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {notice ? (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
