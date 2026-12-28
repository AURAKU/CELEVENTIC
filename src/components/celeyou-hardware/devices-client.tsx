"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { writeCeleCardNfcUrl } from "@/lib/digital-business-card/nfc-write";

type Device = {
  id: string;
  name: string;
  model: string;
  activation: string;
  officialHardware: boolean;
  nfcDestinationUrl: string;
  digitalCardId: string | null;
  purchaseDate: string | null;
  warrantyExpiresAt: string | null;
  celeFind: { passive: boolean; liveLocation: boolean; reason: string };
};

type Profile = { id: string; displayName: string };

export function CeleYouHardwareDevicesClient() {
  const { t } = useLocale();
  const [devices, setDevices] = useState<Device[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [code, setCode] = useState("");
  const [byoName, setByoName] = useState("");
  const [byoUrl, setByoUrl] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/celeyou/hardware/devices");
    const payload = await res.json();
    if (payload.success) setDevices(payload.data);
    else setMessage(payload.error);
  }

  useEffect(() => {
    void refresh();
    fetch("/api/digital-business-cards?page=1")
      .then((res) => res.json())
      .then((payload) => {
        if (Array.isArray(payload.data)) setProfiles(payload.data);
      })
      .catch(() => undefined);
  }, []);

  async function activate() {
    const res = await fetch("/api/celeyou/hardware/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activate", activationCode: code }),
    });
    const payload = await res.json();
    setMessage(payload.success ? payload.data.name : payload.error);
    await refresh();
  }

  async function registerByo() {
    const token = byoUrl.split("/n/")[1] ?? "";
    const res = await fetch("/api/celeyou/hardware/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "byo",
        name: byoName,
        nfcPublicToken: token,
        nfcDestinationUrl: byoUrl,
      }),
    });
    const payload = await res.json();
    setMessage(payload.success ? t("celeyou.devices_third_party") : payload.error);
    await refresh();
  }

  async function reassign(deviceId: string, digitalCardId: string, name: string) {
    const res = await fetch("/api/celeyou/hardware/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reassign", deviceId, digitalCardId: digitalCardId || null, name }),
    });
    const payload = await res.json();
    setMessage(payload.success ? t("celeyou.devices_reassign") : payload.error);
    await refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <h1 className="font-display text-3xl font-bold">{t("celeyou.devices_title")}</h1>
      <section className="space-y-2 rounded-2xl border p-4">
        <h2 className="font-semibold">{t("celeyou.activate_title")}</h2>
        <p className="text-sm text-slate-600">{t("celeyou.activate_help")}</p>
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("celeyou.activate_title")} />
        <Button type="button" onClick={() => void activate()}>
          {t("celeyou.activate_title")}
        </Button>
      </section>
      <ul className="space-y-3">
        {devices.map((device) => (
          <li key={device.id} className="space-y-2 rounded-2xl border p-4">
            <p className="font-semibold">{device.name}</p>
            <p className="text-sm text-slate-600">{device.model}</p>
            <p className="text-xs uppercase">{device.activation}</p>
            <p className="text-xs">{device.officialHardware ? t("celeyou.devices_official") : t("celeyou.devices_third_party")}</p>
            {device.purchaseDate ? <p className="text-xs">{device.purchaseDate}</p> : null}
            {device.warrantyExpiresAt && device.officialHardware ? (
              <p className="text-xs">{device.warrantyExpiresAt}</p>
            ) : null}
            <p className="text-xs">{device.celeFind.reason}</p>
            <p className="text-xs">{t("celeyou.find_no_location")}</p>
            <div className="flex flex-wrap gap-2">
              <Input
                defaultValue={device.name}
                aria-label={t("celeyou.devices_name")}
                onBlur={(e) => void reassign(device.id, device.digitalCardId ?? "", e.target.value)}
              />
              <select
                className="min-h-11 rounded-xl border px-3 text-sm"
                defaultValue={device.digitalCardId ?? ""}
                onChange={(e) => void reassign(device.id, e.target.value, device.name)}
              >
                <option value="">{t("celeyou.studio_later")}</option>
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.displayName}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void writeCeleCardNfcUrl(device.nfcDestinationUrl).then((result) =>
                    setMessage(result.ok ? device.nfcDestinationUrl : result.reason)
                  )
                }
              >
                NFC
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <section className="space-y-2 rounded-2xl border p-4">
        <h2 className="font-semibold">{t("celeyou.devices_byo")}</h2>
        <p className="text-sm">{t("celeyou.devices_third_party")}</p>
        <Input value={byoName} onChange={(e) => setByoName(e.target.value)} placeholder={t("celeyou.devices_name")} />
        <Input value={byoUrl} onChange={(e) => setByoUrl(e.target.value)} placeholder="https://www.celeventic.com/n/token" />
        <Button type="button" onClick={() => void registerByo()}>
          {t("celeyou.devices_byo")}
        </Button>
      </section>
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );
}
