"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startRegistration,
} from "@simplewebauthn/browser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";

type PasskeyRow = {
  id: string;
  nickname: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
};

type DeviceRow = {
  id: string;
  label: string;
  lastSeenAt: string;
};

export function SecurityCentre() {
  const { t } = useLocale();
  const [supported, setSupported] = useState(false);
  const [platform, setPlatform] = useState(false);
  const [passkeys, setPasskeys] = useState<PasskeyRow[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; kind: string; detail: string; createdAt: string }>>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyHasMore, setHistoryHasMore] = useState(false);

  async function refresh(page = 1) {
    const [credRes, histRes, deviceRes] = await Promise.all([
      fetch("/api/v2/security/webauthn/credentials"),
      fetch(`/api/v2/security/history?page=${page}`),
      fetch("/api/v2/security/devices"),
    ]);
    const creds = await credRes.json();
    const hist = await histRes.json();
    const deviceBody = await deviceRes.json();
    if (creds.success) setPasskeys(creds.data.items ?? []);
    if (hist.success) {
      setHistory(hist.data.items ?? []);
      setHistoryPage(hist.data.page ?? page);
      setHistoryHasMore(Boolean(hist.data.hasMore));
    }
    if (deviceBody.success) setDevices(deviceBody.data.items ?? []);
  }

  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
    void platformAuthenticatorIsAvailable().then(setPlatform).catch(() => setPlatform(false));
    void refresh();
  }, []);

  async function enroll() {
    setBusy(true);
    setMessage("");
    try {
      const optionsRes = await fetch("/api/v2/security/webauthn/register/options", { method: "POST" });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) throw new Error(optionsBody.error || t("security.passkey_unavailable"));
      const attestation = await startRegistration({ optionsJSON: optionsBody.data });
      const verifyRes = await fetch("/api/v2/security/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: attestation,
          expectedChallenge: optionsBody.data.challenge,
          nickname: nickname || t("security.passkey_default_name"),
        }),
      });
      const verifyBody = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyBody.error || t("security.passkey_unavailable"));
      setNickname("");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("security.passkey_unavailable"));
    } finally {
      setBusy(false);
    }
  }

  async function rename(id: string, current: string) {
    const next = window.prompt(t("security.passkey_name"), current);
    if (!next) return;
    setBusy(true);
    await fetch("/api/v2/security/webauthn/credentials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, nickname: next }),
    });
    await refresh();
    setBusy(false);
  }

  async function revoke(id: string) {
    setBusy(true);
    await fetch(`/api/v2/security/webauthn/credentials?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh();
    setBusy(false);
  }

  async function revokeDevice(id: string) {
    setBusy(true);
    await fetch(`/api/v2/security/devices?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh();
    setBusy(false);
  }

  async function revokeSessions() {
    setBusy(true);
    await fetch("/api/v2/security/sessions/revoke", { method: "POST" });
    window.location.assign("/auth/login");
  }

  return (
    <div className="space-y-4">
      <Card className="border-slate-200/80">
        <CardHeader>
          <CardTitle className="text-base">{t("security.centre_title")}</CardTitle>
          <CardDescription>{t("security.centre_body")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-600">
          <p>{supported ? t("security.webauthn_supported") : t("security.webauthn_unsupported")}</p>
          {supported && platform ? <p>{t("security.platform_authenticator")}</p> : null}
          {supported ? (
            <div className="space-y-2">
              <Label htmlFor="passkey-name">{t("security.passkey_name")}</Label>
              <Input
                id="passkey-name"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                placeholder={t("security.passkey_default_name")}
              />
              <Button type="button" onClick={() => void enroll()} disabled={busy}>
                {t("security.add_passkey")}
              </Button>
            </div>
          ) : null}
          <ul className="space-y-2">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
                <span>
                  {passkey.nickname}
                  {passkey.backedUp ? ` · ${t("security.passkey_synced")}` : ""}
                </span>
                <span className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => void rename(passkey.id, passkey.nickname)} disabled={busy}>
                    {t("security.rename_passkey")}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => void revoke(passkey.id)} disabled={busy}>
                    {t("security.revoke_passkey")}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            <p className="font-medium text-slate-800">{t("security.devices_title")}</p>
            {devices.length === 0 ? <p>{t("security.devices_empty")}</p> : null}
            {devices.map((device) => (
              <div key={device.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
                <span>{device.label}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => void revokeDevice(device.id)} disabled={busy}>
                  {t("security.revoke_device")}
                </Button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/dashboard/celepay">{t("security.manage_pin")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/celeid/celepalm">{t("security.manage_celepalm")}</Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => void revokeSessions()} disabled={busy}>
              {t("security.revoke_sessions")}
            </Button>
          </div>
          {message ? <p className="text-sm text-slate-700">{message}</p> : null}
        </CardContent>
      </Card>
      <Card className="border-slate-200/80">
        <CardHeader>
          <CardTitle className="text-base">{t("security.history_title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-600">
          {history.length === 0 ? <p>{t("security.history_empty")}</p> : null}
          {history.map((event) => (
            <p key={event.id}>
              {event.kind}: {event.detail}
            </p>
          ))}
          {historyHasMore ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void refresh(historyPage + 1)}>
              {t("security.history_more")}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
