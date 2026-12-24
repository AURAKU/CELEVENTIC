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
  checkout?: {
    credentialsSaved: boolean;
    enabled: boolean;
    connectionVerified: boolean;
    liveTransactionsAuthorized: boolean;
    availableForCheckout: boolean;
  };
  paystack?: {
    primary: string;
    label: string;
    webhookVerified: boolean;
    liveCheckoutRefusal: string | null;
    webhook: {
      stored: string | null;
      canonical: string;
      alias: string;
      matchesCanonical: boolean;
      issue: string | null;
    };
    customerCallbackNote: string;
    connectivityProbeNote: string;
  };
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
}

/**
 * Paste public + secret keys and connect without touching .env, servers, or the database.
 */
export function AdminProviderConnectCard({
  provider,
  title,
  description,
  publicKeyLabel = "Public Key",
  secretLabel = "Secret Key",
  publicKeyPlaceholder,
  secretPlaceholder,
  requirePublicKey = false,
  docsHint,
}: AdminProviderConnectCardProps) {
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
    const d = await res.json();
    setLoading(false);
    if (!d.success) {
      setError(d.error || "Unable to load integrations");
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
    const res = await fetch("/api/admin/integrations/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        publicKey: publicKey.trim() || undefined,
        secret: secret.trim() || undefined,
        isEnabled: enabled,
        test: true,
      }),
    });
    const d = await res.json();
    setSaving(false);
    if (!d.success) {
      setError(d.error || "Connect failed");
      return;
    }
    setSecret("");
    setRow(d.data.integration);
    setPublicKey(d.data.integration.publicKey ?? publicKey);
    const testMsg = d.data.test?.message as string | undefined;
    const testOk = d.data.test?.ok as boolean | undefined;
    setMessage(
      testOk === false
        ? `Saved, but test failed: ${testMsg}`
        : testMsg || "Saved. Run Test connection to verify the provider."
    );
    if (testOk === false) setError(testMsg || "Connection test failed");
    else setError(null);
  }

  const credentialsReady =
    Boolean(row?.isEnabled && (row.hasSecret || row.hasEnvFallback)) &&
    (!requirePublicKey || Boolean(row?.publicKey || publicKey.trim()));
  const liveReady = row?.checkout?.availableForCheckout === true;
  const ready = credentialsReady;

  return (
    <Card className="border-teal-200/80 bg-gradient-to-br from-teal-50/50 to-white dark:from-teal-950/20 dark:to-slate-950 dark:text-slate-100">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex flex-wrap items-center gap-2 dark:text-slate-100">
          <KeyRound className="h-4 w-4 text-[#0B8A83]" />
          {title}
          {row?.paystack ? (
            <Badge
              variant={
                row.paystack.primary === "checkout_operational" || row.paystack.primary === "test_mode_operational"
                  ? "success"
                  : row.paystack.primary === "degraded"
                    ? "warning"
                    : "secondary"
              }
            >
              {row.paystack.label}
            </Badge>
          ) : liveReady ? (
            <Badge variant="success">Live checkout ready</Badge>
          ) : ready ? (
            <Badge variant="secondary">Credentials configured</Badge>
          ) : (
            <Badge variant="outline">Not configured</Badge>
          )}
          {row?.paystack?.webhookVerified ? <Badge variant="success">Webhook verified</Badge> : null}
          {row?.hasEnvFallback ? <Badge variant="secondary">Env fallback</Badge> : null}
        </CardTitle>
        <p className="text-sm text-slate-700 dark:text-slate-300">{description}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <p className="text-sm text-slate-700 dark:text-slate-300">Loading…</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${provider}-pk`}>{publicKeyLabel}</Label>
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
                <Label htmlFor={`${provider}-sk`}>{secretLabel}</Label>
                <Input
                  id={`${provider}-sk`}
                  type="password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder={
                    row?.hasSecret || row?.hasEnvFallback
                      ? "Leave blank to keep existing secret"
                      : secretPlaceholder
                  }
                  className="min-h-[44px] font-mono text-xs"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex min-h-11 items-center gap-2">
                <Switch checked={enabled} onCheckedChange={setEnabled} id={`${provider}-on`} />
                <Label htmlFor={`${provider}-on`}>Enable for checkouts / runtime</Label>
              </div>
              <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={saving} onClick={() => void connect()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
                {saving ? "Connecting…" : "Save & authenticate secret"}
              </Button>
              <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" asChild>
                <Link href="/admin/integrations">All integrations</Link>
              </Button>
            </div>
            {row?.paystack ? (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs text-slate-700 dark:text-slate-300">
                <p className="flex items-start gap-1.5 min-w-0">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                  <span className="min-w-0 break-all">
                    Inbound Paystack webhook: {row.paystack.webhook.canonical}
                  </span>
                </p>
                <p className="break-all">Compatibility alias: {row.paystack.webhook.alias}</p>
                <p className="break-words">{row.paystack.customerCallbackNote}</p>
                <p className="break-words">{row.paystack.connectivityProbeNote}</p>
                {row.paystack.webhook.issue ? (
                  <p className="break-words text-amber-800">{row.paystack.webhook.issue}</p>
                ) : null}
                {row.paystack.liveCheckoutRefusal ? (
                  <p className="break-words text-amber-800">{row.paystack.liveCheckoutRefusal}</p>
                ) : null}
              </div>
            ) : row?.webhookPath ? (
              <p className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-1.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                Webhook path: <code className="text-[11px] break-all">{row.webhookPath}</code>
                {origin ? ` → ${origin}${row.webhookPath}` : ""}
              </p>
            ) : null}
            {docsHint ? <p className="text-xs text-slate-700 dark:text-slate-300">{docsHint}</p> : null}
            {message ? (
              <p
                className={
                  row?.paystack?.liveCheckoutRefusal
                    ? "text-sm text-amber-800 dark:text-amber-300"
                    : "text-sm text-teal-800 dark:text-teal-300"
                }
              >
                {message}
              </p>
            ) : null}
            {error ? <p className="text-sm text-red-700">{error}</p> : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
