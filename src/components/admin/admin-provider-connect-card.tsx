"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2, PlugZap, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { customerShareOrigin } from "@/lib/app-url";
import { useLocale } from "@/components/i18n/locale-provider";
import { mergeResendFromConfig } from "@/lib/integrations/resend-from";

export interface ProviderConnectState {
  id: string;
  provider: string;
  label: string;
  isEnabled: boolean;
  hasSecret: boolean;
  hasEnvFallback: boolean;
  publicKey: string | null;
  webhookPath?: string | null;
  docsUrl?: string | null;
}

interface AdminProviderConnectCardProps {
  provider: string;
  title: string;
  description: string;
  publicKeyLabel?: string;
  secretLabel?: string;
  publicKeyPlaceholder?: string;
  secretPlaceholder?: string;
  requirePublicKey?: boolean;
  docsHint?: string;
  onConnected?: () => void;
}

/**
 * Paste public + secret keys and connect without touching .env, servers, or the database.
 */
export function AdminProviderConnectCard({
  provider,
  title,
  description,
  publicKeyLabel,
  secretLabel,
  publicKeyPlaceholder,
  secretPlaceholder,
  requirePublicKey = false,
  docsHint,
  onConnected,
}: AdminProviderConnectCardProps) {
  const { t } = useLocale();
  const [row, setRow] = useState<ProviderConnectState | null>(null);
  const [publicKey, setPublicKey] = useState("");
  const [secret, setSecret] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/integrations");
    const d = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !d.success) {
      setError(d.error || t("admin.integrations_load_failed"));
      return;
    }
    const match = (d.data.integrations as ProviderConnectState[]).find(
      (i) => i.provider === provider
    );
    if (match) {
      setRow(match);
      setPublicKey(match.publicKey ?? "");
      setEnabled(match.isEnabled);
    }
  }

  useEffect(() => {
    setOrigin(customerShareOrigin(window.location.origin));
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  async function connect() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const config =
      provider === "RESEND"
        ? mergeResendFromConfig("RESEND", publicKey.trim() || null, {})
        : undefined;
    const res = await fetch("/api/admin/integrations/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        publicKey: publicKey.trim() || undefined,
        secret: secret.trim() || undefined,
        isEnabled: enabled,
        config,
        test: true,
      }),
    });
    const d = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok || !d.success) {
      setError(d.error || t("admin.integrations_connect_failed"));
      if (d.data?.integration) {
        setRow(d.data.integration);
        setPublicKey(d.data.integration.publicKey ?? publicKey);
      }
      return;
    }
    setSecret("");
    setRow(d.data.integration);
    setPublicKey(d.data.integration.publicKey ?? publicKey);
    const testMsg = d.data.test?.message as string | undefined;
    const testOk = d.data.test?.ok as boolean | undefined;
    setMessage(
      testOk === false
        ? t("admin.integrations_saved_test_failed", { message: testMsg || t("admin.integrations_test_failed") })
        : testMsg || t("admin.integrations_saved_run_test")
    );
    if (testOk === false) setError(testMsg || t("admin.integrations_test_failed"));
    else setError(null);
    onConnected?.();
  }

  const ready =
    Boolean(row?.isEnabled && (row.hasSecret || row.hasEnvFallback)) &&
    (!requirePublicKey || Boolean(row?.publicKey || publicKey.trim()));

  return (
    <Card className="border-teal-200/80 bg-gradient-to-br from-teal-50/50 to-white dark:from-teal-950/20 dark:to-slate-950 dark:text-slate-100">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex flex-wrap items-center gap-2 dark:text-slate-100">
          <KeyRound className="h-4 w-4 text-[#0B8A83]" />
          {title}
          {ready ? (
            <Badge variant="success">{t("admin.integrations_connect_configured")}</Badge>
          ) : (
            <Badge variant="outline">{t("admin.integrations_connect_not_ready")}</Badge>
          )}
          {row?.hasEnvFallback ? (
            <Badge variant="secondary">{t("admin.integrations_env_fallback")}</Badge>
          ) : null}
        </CardTitle>
        <p className="text-sm text-slate-700 dark:text-slate-300">{description}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-700 dark:text-slate-300">{t("admin.integrations_loading")}</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${provider}-pk`}>
                  {publicKeyLabel || t("admin.integrations_public_key")}
                </Label>
                <Input
                  id={`${provider}-pk`}
                  value={publicKey}
                  onChange={(e) => setPublicKey(e.target.value)}
                  placeholder={publicKeyPlaceholder}
                  className="min-h-[44px] font-mono text-xs"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${provider}-sk`}>
                  {secretLabel || t("admin.integrations_secret_key")}
                </Label>
                <Input
                  id={`${provider}-sk`}
                  type="password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={
                    row?.hasSecret || row?.hasEnvFallback
                      ? t("admin.integrations_connect_keep")
                      : secretPlaceholder
                  }
                  className="min-h-[44px] font-mono text-xs"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Switch checked={enabled} onCheckedChange={setEnabled} id={`${provider}-on`} />
                <Label htmlFor={`${provider}-on`}>{t("admin.integrations_connect_enable")}</Label>
              </div>
              <Button type="button" className="min-h-[44px]" disabled={saving} onClick={() => void connect()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
                {saving ? t("admin.integrations_connect_saving") : t("admin.integrations_connect_save")}
              </Button>
              <Button type="button" variant="outline" className="min-h-[44px]" asChild>
                <Link href="/admin/integrations">{t("admin.integrations_all_link")}</Link>
              </Button>
            </div>
            {row?.webhookPath ? (
              <p className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-1.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                {t("admin.integrations_webhook_path")}: <code className="text-[11px]">{row.webhookPath}</code>
                {origin ? ` → ${origin}${row.webhookPath}` : ""}
              </p>
            ) : null}
            {docsHint ? <p className="text-xs text-slate-700 dark:text-slate-300">{docsHint}</p> : null}
            {message ? <p className="text-sm text-teal-800 dark:text-teal-300">{message}</p> : null}
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
