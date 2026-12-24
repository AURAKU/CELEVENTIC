"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plug, Trash2, Pencil, Zap, ExternalLink, Copy, Check, Key, Globe,
  Webhook, Shield, AlertCircle,
} from "lucide-react";
import { AdminToolbar } from "@/components/admin/admin-toolbar";
import { AdminQrBrandingCard } from "@/components/admin/admin-qr-branding-card";
import { AdminProviderConnectCard } from "@/components/admin/admin-provider-connect-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { customerShareOrigin } from "@/lib/app-url";
import { useLocale } from "@/components/i18n/locale-provider";
import { INTEGRATION_CATEGORIES, type IntegrationCatalogEntry } from "@/lib/integrations/integration-catalog";
import {
  deriveIntegrationOperationalStatus,
  integrationOperationalLabel,
  integrationOperationalTone,
} from "@/lib/integrations/operational-status";
import { PaginatedSection } from "@/components/ui/paginated-section";

interface IntegrationRow {
  id: string;
  provider: string;
  label: string;
  category: string;
  description: string | null;
  isEnabled: boolean;
  hasSecret: boolean;
  hasEnvFallback: boolean;
  publicKey: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  isCustom: boolean;
  docsUrl: string | null;
  webhookPath: string | null;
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

const EMPTY_FORM = {
  label: "",
  category: "custom",
  description: "",
  secret: "",
  publicKey: "",
  webhookUrl: "",
  endpoint: "",
  isEnabled: false,
};

export function AdminIntegrationsClient() {
  const { t } = useLocale();
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([]);
  const [catalog, setCatalog] = useState<IntegrationCatalogEntry[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    liveCheckoutRefusal?: string | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState<"catalog" | "custom">("catalog");
  const [addCatalogProvider, setAddCatalogProvider] = useState("");
  const [addForm, setAddForm] = useState({ ...EMPTY_FORM });
  const [copied, setCopied] = useState(false);
  const [defaults, setDefaults] = useState({
    payments: "PAYSTACK",
    email: "RESEND",
    sms: "SMS",
    whatsapp: "WHATSAPP",
  });
  const [defaultsStatus, setDefaultsStatus] = useState<Record<string, { provider: string; enabled: boolean }>>({});
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [envStorageHealth, setEnvStorageHealth] = useState<{
    environment?: { status: string; message: string; details?: string[] };
    storage?: { status: string; message: string; details?: string[] };
  }>({});

  const load = useCallback(async () => {
    setLoading(true);
    const [res, defaultsRes, healthRes] = await Promise.all([
      fetch("/api/admin/integrations"),
      fetch("/api/admin/integrations/defaults"),
      fetch("/api/admin/system-health"),
    ]);
    const d = await res.json();
    if (d.success) {
      setIntegrations(d.data.integrations);
      setCatalog(d.data.catalog);
    }
    const dd = await defaultsRes.json();
    if (dd.success) {
      setDefaults(dd.data.defaults);
      setDefaultsStatus(dd.data.status);
    }
    const health = await healthRes.json();
    if (health.success && Array.isArray(health.data?.services)) {
      const services = health.data.services as {
        id: string;
        status: string;
        message: string;
        details?: string[];
      }[];
      const environment = services.find((s) => s.id === "environment");
      const storage = services.find((s) => s.id === "storage");
      setEnvStorageHealth({
        environment: environment
          ? { status: environment.status, message: environment.message, details: environment.details }
          : undefined,
        storage: storage
          ? { status: storage.status, message: storage.message, details: storage.details }
          : undefined,
      });
    }
    setLoading(false);
  }, []);

  async function saveDefaults() {
    setSavingDefaults(true);
    setError("");
    const res = await fetch("/api/admin/integrations/defaults", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(defaults),
    });
    const d = await res.json();
    setSavingDefaults(false);
    if (!d.success) {
      setError(d.error || "Failed to save default providers");
      return;
    }
    setDefaults(d.data);
    await load();
  }

  useEffect(() => { load(); }, [load]);

  const selected = integrations.find((i) => i.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    return integrations.filter((i) => {
      const matchCat = category === "all" || i.category === category;
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        i.label.toLowerCase().includes(q) ||
        i.provider.toLowerCase().includes(q) ||
        (i.description?.toLowerCase().includes(q) ?? false);
      return matchCat && matchSearch;
    });
  }, [integrations, category, search]);

  const availableCatalog = useMemo(() => {
    const existing = new Set(integrations.map((i) => i.provider));
    return catalog.filter((c) => !existing.has(c.provider));
  }, [catalog, integrations]);

  function openEdit(row: IntegrationRow) {
    setSelectedId(row.id);
    setEditForm({
      label: row.label,
      category: row.category,
      description: row.description ?? "",
      secret: "",
      publicKey: row.publicKey ?? "",
      webhookUrl: row.webhookUrl ?? "",
      endpoint: typeof row.config?.endpoint === "string" ? String(row.config.endpoint) : "",
      isEnabled: row.isEnabled,
    });
    setTestResult(null);
    setError("");
  }

  async function saveEdit() {
    if (!selectedId || !selected) return;
    setSaving(true);
    setError("");
    const nextConfig = {
      ...(selected.config ?? {}),
      ...(editForm.endpoint.trim() ? { endpoint: editForm.endpoint.trim() } : {}),
    };
    if (!editForm.endpoint.trim() && "endpoint" in nextConfig) {
      delete nextConfig.endpoint;
    }
    const res = await fetch(`/api/admin/integrations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: editForm.label,
        category: editForm.category,
        description: editForm.description,
        secret: editForm.secret || undefined,
        publicKey: editForm.publicKey,
        webhookUrl: editForm.webhookUrl,
        isEnabled: editForm.isEnabled,
        config: nextConfig,
      }),
    });
    const d = await res.json();
    setSaving(false);
    if (!d.success) {
      setError(d.error || "Save failed");
      return;
    }
    setEditForm((f) => ({ ...f, secret: "" }));
    await load();
    setSelectedId(d.data.id);
  }

  async function toggleEnabled(row: IntegrationRow) {
    await fetch(`/api/admin/integrations/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled: !row.isEnabled }),
    });
    load();
  }

  async function removeIntegration(row: IntegrationRow) {
    if (!row.isCustom) {
      setError("Built-in integrations cannot be deleted. Disable them instead.");
      return;
    }
    if (!confirm(`Delete integration "${row.label}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/integrations/${row.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!d.success) {
      setError(d.error || "Delete failed");
      return;
    }
    if (selectedId === row.id) setSelectedId(null);
    load();
  }

  async function clearSecret() {
    if (!selectedId || !confirm("Remove stored API secret? Env fallback will be used if configured.")) return;
    await fetch(`/api/admin/integrations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearSecret: true }),
    });
    load();
  }

  async function testConnection() {
    if (!selectedId) return;
    setTesting(true);
    setTestResult(null);
    const res = await fetch(`/api/admin/integrations/${selectedId}/test`, { method: "POST" });
    const d = await res.json();
    setTesting(false);
    if (d.data && typeof d.data.ok === "boolean") setTestResult(d.data);
    else setTestResult({ ok: false, message: d.error || "Test failed" });
    load();
  }

  async function createIntegration(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload =
      addMode === "catalog"
        ? {
            fromCatalog: addCatalogProvider,
            isEnabled: addForm.isEnabled,
            secret: addForm.secret || undefined,
            publicKey: addForm.publicKey || undefined,
          }
        : {
            label: addForm.label,
            category: addForm.category,
            description: addForm.description,
            secret: addForm.secret || undefined,
            publicKey: addForm.publicKey || undefined,
            webhookUrl: addForm.webhookUrl || undefined,
            isEnabled: addForm.isEnabled,
            config: addForm.endpoint.trim()
              ? { endpoint: addForm.endpoint.trim() }
              : undefined,
          };

    const res = await fetch("/api/admin/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    setSaving(false);
    if (!d.success) {
      setError(d.error || "Create failed");
      return;
    }
    setShowAdd(false);
    setAddForm({ ...EMPTY_FORM });
    setAddCatalogProvider("");
    await load();
    openEdit(d.data);
  }

  function copyWebhook(pathOrUrl: string | null) {
    if (!pathOrUrl) return;
    const text = /^https?:\/\//i.test(pathOrUrl)
      ? pathOrUrl
      : `${customerShareOrigin(typeof window !== "undefined" ? window.location.origin : "")}${pathOrUrl}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const statusRows = useMemo(
    () =>
      integrations.map((i) => ({
        ...i,
        operationalStatus: deriveIntegrationOperationalStatus(i),
      })),
    [integrations]
  );
  const operationalCount = statusRows.filter(
    (i) =>
      i.operationalStatus === "operational" || i.operationalStatus === "configured_via_env"
  ).length;
  const envOperationalCount = statusRows.filter(
    (i) => i.operationalStatus === "configured_via_env"
  ).length;
  const notConfiguredCount = statusRows.filter(
    (i) => i.operationalStatus === "not_configured"
  ).length;
  const dbToggleOnCount = integrations.filter((i) => i.isEnabled).length;

  return (
    <div className="space-y-6">
      <AdminToolbar
        title={t("admin.integrations_title")}
        subtitle={t("admin.integrations_subtitle")}
        count={integrations.length}
        search={search}
        onSearchChange={setSearch}
        onRefresh={load}
        onAdd={() => { setShowAdd(!showAdd); setError(""); }}
        addLabel={t("admin.integrations_add")}
      >
        <Badge variant="success">{operationalCount} operational</Badge>
        {envOperationalCount > 0 ? (
          <Badge variant="warning">{envOperationalCount} via env</Badge>
        ) : null}
        <Badge variant="outline">{notConfiguredCount} not configured</Badge>
        <Badge variant="secondary">{dbToggleOnCount} DB toggle on</Badge>
      </AdminToolbar>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminProviderConnectCard
          provider="PAYSTACK"
          title="Quick connect · Paystack"
          description="Public key + secret key for Ghana checkout (card, MoMo, bank)."
          publicKeyLabel="Public Key"
          secretLabel="Secret Key"
          publicKeyPlaceholder="pk_test_… or pk_live_…"
          secretPlaceholder="sk_test_… or sk_live_…"
          requirePublicKey
        />
        <AdminProviderConnectCard
          provider="RESEND"
          title="Quick connect · Resend email"
          description="API key for invitation and receipt email. No public key required."
          publicKeyLabel="From domain (optional note)"
          secretLabel="Resend API Key"
          secretPlaceholder="re_…"
          requirePublicKey={false}
        />
      </div>

      {(envStorageHealth.environment || envStorageHealth.storage) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {envStorageHealth.environment && (
            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#0B8A83]" />
                    Environment
                  </span>
                  <Badge
                    variant={
                      envStorageHealth.environment.status === "healthy"
                        ? "success"
                        : envStorageHealth.environment.status === "critical"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {envStorageHealth.environment.status === "healthy"
                      ? "Healthy"
                      : envStorageHealth.environment.status === "critical"
                        ? "Failed"
                        : "Degraded"}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <p className="text-sm text-slate-700">{envStorageHealth.environment.message}</p>
                {envStorageHealth.environment.details?.slice(0, 3).map((line) => (
                  <p key={line} className="text-xs text-slate-500">
                    {line}
                  </p>
                ))}
                <p className="text-xs text-slate-500 pt-1">
                  Configure via <code className="text-[11px]">.env</code>, secrets never shown here.
                </p>
              </CardContent>
            </Card>
          )}
          {envStorageHealth.storage && (
            <Card className="border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#0B8A83]" />
                    Storage (AWS S3)
                  </span>
                  <Badge
                    variant={
                      envStorageHealth.storage.status === "healthy"
                        ? "success"
                        : envStorageHealth.storage.status === "critical"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {envStorageHealth.storage.status === "healthy"
                      ? "Healthy"
                      : envStorageHealth.storage.status === "critical"
                        ? "Failed"
                        : "Degraded"}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <p className="text-sm text-slate-700">{envStorageHealth.storage.message}</p>
                {envStorageHealth.storage.details?.slice(0, 3).map((line) => (
                  <p key={line} className="text-xs text-slate-500">
                    {line}
                  </p>
                ))}
                <p className="text-xs text-slate-500 pt-1">
                  Wire keys in <code className="text-[11px]">.env</code> or enable the AWS S3 provider below.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card className="border-teal-200/80 bg-gradient-to-br from-teal-50/40 to-white">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4 text-teal-700" />
            Platform default providers
          </CardTitle>
          <p className="text-sm text-slate-600">
            Checkouts, emails, SMS, and WhatsApp use these defaults when a request does not specify a provider.
            Enable and store secrets below first, disabled providers are never used.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { key: "payments" as const, label: "Payments", options: ["PAYSTACK"] },
              { key: "email" as const, label: "Email", options: ["RESEND"] },
              { key: "sms" as const, label: "SMS", options: ["SMS"] },
              { key: "whatsapp" as const, label: "WhatsApp", options: ["WHATSAPP"] },
            ] as const
          ).map((field) => (
            <div key={field.key} className="space-y-2">
              <Label>{field.label}</Label>
              <Select
                value={defaults[field.key]}
                onValueChange={(v) => setDefaults((prev) => ({ ...prev, [field.key]: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {field.options.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                  {/* Allow selecting any enabled integration of matching category */}
                  {integrations
                    .filter((i) => {
                      if (field.key === "payments") return i.category === "payments";
                      if (field.key === "email") return i.provider === "RESEND" || i.category === "communications";
                      if (field.key === "sms") return i.provider === "SMS" || i.provider === "HUBTEL";
                      return i.provider === "WHATSAPP";
                    })
                    .filter((i) => !field.options.includes(i.provider as never))
                    .map((i) => (
                      <SelectItem key={i.provider} value={i.provider}>
                        {i.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-slate-500">
                {defaultsStatus[field.key]?.enabled ? (
                  <span className="text-emerald-700">Connected & enabled</span>
                ) : field.key === "email" ? (
                  <span className="text-amber-700">
                    Email notifications unavailable until Resend is configured.
                  </span>
                ) : (
                  <span className="text-amber-700">Not enabled, configure below</span>
                )}
              </p>
            </div>
          ))}
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="button" onClick={saveDefaults} disabled={savingDefaults}>
              {savingDefaults ? "Saving…" : "Save defaults"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showAdd && (
        <Card className="border-brand-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Plug className="h-4 w-4 text-brand-600" />
              Add Integration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 mb-4">
              <Button
                type="button"
                size="sm"
                variant={addMode === "catalog" ? "default" : "outline"}
                onClick={() => setAddMode("catalog")}
              >
                From catalog
              </Button>
              <Button
                type="button"
                size="sm"
                variant={addMode === "custom" ? "default" : "outline"}
                onClick={() => setAddMode("custom")}
              >
                Custom API
              </Button>
            </div>
            <form onSubmit={createIntegration} className="space-y-4">
              {addMode === "catalog" ? (
                <div className="space-y-4">
                  <div>
                    <Label>Provider</Label>
                    <Select value={addCatalogProvider} onValueChange={setAddCatalogProvider} required>
                      <SelectTrigger><SelectValue placeholder="Select provider..." /></SelectTrigger>
                      <SelectContent>
                        {availableCatalog.map((c) => (
                          <SelectItem key={c.provider} value={c.provider}>
                            {c.label}, {c.category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {availableCatalog.length === 0 && (
                      <p className="text-xs text-slate-500 mt-1">All catalog providers are already added.</p>
                    )}
                  </div>
                  {(() => {
                    const entry = catalog.find((c) => c.provider === addCatalogProvider);
                    if (!entry) return null;
                    return (
                      <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                        {entry.publicKeyLabel ? (
                          <div>
                            <Label>{entry.publicKeyLabel}</Label>
                            <Input
                              value={addForm.publicKey}
                              onChange={(e) => setAddForm({ ...addForm, publicKey: e.target.value })}
                              placeholder={entry.provider === "PAYSTACK" ? "pk_test_… / pk_live_…" : undefined}
                              className="font-mono text-xs"
                              autoComplete="off"
                            />
                          </div>
                        ) : null}
                        <div className={entry.publicKeyLabel ? "" : "sm:col-span-2"}>
                          <Label>{entry.secretFieldLabel ?? "API Secret / Key"}</Label>
                          <Input
                            type="password"
                            value={addForm.secret}
                            onChange={(e) => setAddForm({ ...addForm, secret: e.target.value })}
                            placeholder={entry.provider === "PAYSTACK" ? "sk_test_… / sk_live_…" : "Encrypted when saved"}
                            className="font-mono text-xs"
                            autoComplete="new-password"
                          />
                        </div>
                        <p className="sm:col-span-2 text-[11px] text-slate-500">
                          Paste keys here — no .env or server access needed. Secrets are encrypted at rest.
                        </p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Name</Label>
                    <Input
                      value={addForm.label}
                      onChange={(e) => setAddForm({ ...addForm, label: e.target.value })}
                      placeholder="My Webhook API"
                      required
                    />
                  </div>
                  <div>
                    <Label>Category</Label>
                    <Select
                      value={addForm.category}
                      onValueChange={(v) => setAddForm({ ...addForm, category: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {INTEGRATION_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea
                      value={addForm.description}
                      onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label>API Secret / Key</Label>
                    <Input
                      type="password"
                      value={addForm.secret}
                      onChange={(e) => setAddForm({ ...addForm, secret: e.target.value })}
                      placeholder="Optional, encrypted when saved"
                    />
                  </div>
                  <div>
                    <Label>Public Key / Client ID</Label>
                    <Input
                      value={addForm.publicKey}
                      onChange={(e) => setAddForm({ ...addForm, publicKey: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>API base URL (for connection test)</Label>
                    <Input
                      value={addForm.endpoint}
                      onChange={(e) => setAddForm({ ...addForm, endpoint: e.target.value })}
                      placeholder="https://api.example.com/health"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Saved as config.endpoint. Test connection will GET this URL with your secret as Bearer token.
                    </p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Switch
                  checked={addForm.isEnabled}
                  onCheckedChange={(v) => setAddForm({ ...addForm, isEnabled: v })}
                />
                <Label>Enable immediately</Label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving || (addMode === "catalog" && !addCatalogProvider)}>
                  {saving ? "Adding..." : "Add Integration"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <Tabs value={category} onValueChange={setCategory}>
            <TabsList className="flex-wrap h-auto gap-1">
              <TabsTrigger value="all">All</TabsTrigger>
              {INTEGRATION_CATEGORIES.map((c) => (
                <TabsTrigger key={c.id} value={c.id}>{c.label}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={category} className="mt-4">
              {loading ? (
                <p className="text-sm text-slate-500 py-8 text-center">Loading integrations...</p>
              ) : filtered.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No integrations match your filters.</p>
              ) : (
                <PaginatedSection
                  items={filtered}
                  limit={12}
                  keyFor={(row) => row.id}
                  listClassName="grid sm:grid-cols-2 gap-3"
                  renderItem={(row) => {
                    const operationalStatus = deriveIntegrationOperationalStatus(row);
                    const statusLabel = row.paystack?.label ?? integrationOperationalLabel(operationalStatus);
                    const statusTone = row.paystack
                      ? row.paystack.primary === "degraded"
                        ? "warning"
                        : row.paystack.primary === "checkout_operational" ||
                            row.paystack.primary === "test_mode_operational" ||
                            row.paystack.primary === "live_mode_authorized"
                          ? "success"
                          : row.paystack.primary === "not_configured"
                            ? "outline"
                            : "secondary"
                      : integrationOperationalTone(operationalStatus);
                    return (
                    <Card
                      className={`cursor-pointer transition-all hover:border-brand-300 min-w-0 ${
                        selectedId === row.id ? "ring-2 ring-brand-500 border-brand-300" : ""
                      }`}
                      onClick={() => openEdit(row)}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0">
                            <CardTitle className="text-sm font-semibold truncate">{row.label}</CardTitle>
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">{row.provider}</p>
                          </div>
                          <Badge
                            variant={statusTone}
                            className="shrink-0 max-w-[11rem] whitespace-normal text-center leading-tight"
                          >
                            {statusLabel}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="secondary" className="text-[10px]">{row.category}</Badge>
                          {row.hasSecret && <Badge variant="success" className="text-[10px]">Key stored</Badge>}
                          {row.hasEnvFallback && <Badge variant="warning" className="text-[10px]">Env fallback</Badge>}
                          {row.isCustom && <Badge variant="outline" className="text-[10px]">Custom</Badge>}
                        </div>
                        <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="outline" className="flex-1 h-8 text-xs touch-target" onClick={() => openEdit(row)}>
                            <Pencil className="h-3 w-3" /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs touch-target"
                            onClick={() => toggleEnabled(row)}
                          >
                            {row.isEnabled ? "Disable" : "Enable"}
                          </Button>
                          {row.isCustom && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs text-red-600 hover:text-red-700 touch-target"
                              onClick={() => removeIntegration(row)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                    );
                  }}
                />
              )}
            </TabsContent>
          </Tabs>
        </div>

        <div className="lg:col-span-2">
          {selected ? (
            <Card className="sticky top-4 border-brand-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Key className="h-4 w-4 text-brand-600" />
                  Configure {selected.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={integrationOperationalTone(
                      deriveIntegrationOperationalStatus(selected)
                    )}
                  >
                    {integrationOperationalLabel(
                      deriveIntegrationOperationalStatus(selected)
                    )}
                  </Badge>
                  {selected.hasEnvFallback ? (
                    <p className="text-xs text-amber-800">
                      Environment credentials are already present. Leave the secret blank unless you
                      intend to override them in the database.
                    </p>
                  ) : null}
                </div>
                <div className="grid gap-3">
                  <div>
                    <Label>Display name</Label>
                    <Input
                      value={editForm.label}
                      onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Category</Label>
                    <Select
                      value={editForm.category}
                      onValueChange={(v) => setEditForm({ ...editForm, category: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {INTEGRATION_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1">
                      <Key className="h-3 w-3" />
                      API Secret / Key
                      {selected.hasSecret && (
                        <Badge variant="success" className="ml-1 text-[10px]">configured</Badge>
                      )}
                    </Label>
                    <Input
                      type="password"
                      value={editForm.secret}
                      onChange={(e) => setEditForm({ ...editForm, secret: e.target.value })}
                      placeholder={selected.hasSecret ? "Leave blank to keep current" : "Enter secret key"}
                    />
                    {selected.hasSecret && (
                      <Button type="button" variant="ghost" size="sm" className="mt-1 text-xs text-red-600" onClick={clearSecret}>
                        Remove stored secret
                      </Button>
                    )}
                  </div>
                  <div>
                    <Label className="flex items-center gap-1"><Globe className="h-3 w-3" /> Public Key / Client ID</Label>
                    <Input
                      value={editForm.publicKey}
                      onChange={(e) => setEditForm({ ...editForm, publicKey: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1">
                      <Webhook className="h-3 w-3" />
                      {selected.provider === "PAYSTACK"
                        ? "Stored Paystack dashboard URL"
                        : "Outbound application webhook"}
                    </Label>
                    <Input
                      value={editForm.webhookUrl}
                      onChange={(e) => setEditForm({ ...editForm, webhookUrl: e.target.value })}
                      placeholder={
                        selected.provider === "PAYSTACK"
                          ? "https://www.celeventic.com/api/payments/webhook"
                          : "https://your-service.com/webhook"
                      }
                      className="min-h-11 font-mono text-xs"
                    />
                    {selected.provider === "PAYSTACK" ? (
                      <p className="text-[11px] text-slate-500 mt-1 break-words">
                        Paystack must POST here. Saving Paystack overwrites this with the canonical inbound URL.
                        This is not the customer checkout return URL.
                      </p>
                    ) : null}
                  </div>
                  {(selected.isCustom || selected.provider === "SMS") && (
                    <div>
                      <Label>API endpoint (connection test)</Label>
                      <Input
                        value={editForm.endpoint}
                        onChange={(e) => setEditForm({ ...editForm, endpoint: e.target.value })}
                        placeholder="https://api.example.com/health"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Saved in config. Test Connection GETs this URL with your secret as Bearer token.
                      </p>
                    </div>
                  )}
                  {selected.webhookPath && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2 min-w-0">
                      <p className="text-xs font-medium text-slate-700">Inbound provider webhook</p>
                      <div className="flex items-start gap-2 min-w-0">
                        <code className="text-xs text-brand-700 flex-1 break-all">
                          {selected.paystack?.webhook.canonical ?? selected.webhookPath}
                        </code>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-11 min-w-11 shrink-0"
                          onClick={() =>
                            copyWebhook(selected.paystack?.webhook.canonical ?? selected.webhookPath)
                          }
                        >
                          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      </div>
                      {selected.paystack ? (
                        <>
                          <p className="text-[11px] text-slate-600 break-words">
                            Compatibility alias (same handler, no redirect): {selected.paystack.webhook.alias}
                          </p>
                          <p className="text-[11px] text-slate-600 break-words">{selected.paystack.customerCallbackNote}</p>
                          <p className="text-[11px] text-slate-600 break-words">{selected.paystack.connectivityProbeNote}</p>
                          {selected.paystack.webhook.issue ? (
                            <p className="text-[11px] text-amber-800 break-words">{selected.paystack.webhook.issue}</p>
                          ) : null}
                          {selected.paystack.liveCheckoutRefusal ? (
                            <p className="text-[11px] text-amber-800 break-words">{selected.paystack.liveCheckoutRefusal}</p>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  )}
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-medium">Enabled</p>
                      <p className="text-xs text-slate-500">Use this integration in production flows</p>
                    </div>
                    <Switch
                      checked={editForm.isEnabled}
                      onCheckedChange={(v) => setEditForm({ ...editForm, isEnabled: v })}
                    />
                  </div>
                </div>

                {testResult && (
                  <div
                    className={`rounded-lg p-3 text-sm ${
                      testResult.ok && !testResult.liveCheckoutRefusal
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : testResult.ok
                          ? "bg-amber-50 text-amber-900 border border-amber-200"
                          : "bg-red-50 text-red-800 border border-red-200"
                    }`}
                  >
                    {testResult.message}
                  </div>
                )}

                {(selected.config as { lastTestedAt?: string; lastTestMessage?: string }).lastTestedAt && !testResult && (
                  <p className="text-xs text-slate-500">
                    Last tested: {new Date((selected.config as { lastTestedAt: string }).lastTestedAt).toLocaleString()}
                    {(selected.config as { lastTestMessage?: string }).lastTestMessage && (
                      <>, {(selected.config as { lastTestMessage: string }).lastTestMessage}</>
                    )}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button onClick={saveEdit} disabled={saving}>
                    {saving ? "Saving..." : "Save changes"}
                  </Button>
                  <Button variant="outline" onClick={testConnection} disabled={testing}>
                    <Zap className="h-4 w-4" />
                    {testing ? "Testing..." : "Test connection"}
                  </Button>
                  {selected.docsUrl && (
                    <Button variant="outline" asChild>
                      <a href={selected.docsUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" /> Docs
                      </a>
                    </Button>
                  )}
                </div>

                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 flex gap-2">
                  <Shield className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Secrets are AES-256 encrypted. Environment keys fill gaps only while this provider is enabled. Disable is authoritative.
                    Custom URLs are connectivity probes only; they do not create a new Celeventic adapter.
                    {!selected.isCustom && " Built-in providers cannot be deleted; disable or archive by turning them off."}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-sm text-slate-500">
                <Plug className="h-8 w-8 mx-auto mb-3 text-slate-300" />
                Select an integration to configure API keys, webhooks, and enable/disable services.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <AdminQrBrandingCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">System management quick links</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { href: "/admin/services", label: "Platform Services" },
            { href: "/admin/modules", label: "EventOS Modules" },
            { href: "/admin/payments", label: "Payment Logs" },
            { href: "/admin/security", label: "Security" },
            { href: "/admin/audit-logs", label: "Audit Logs" },
            { href: "/admin/contact", label: "Contact Settings" },
            { href: "/admin/translations", label: "Languages" },
            { href: "/admin/commerce", label: "Commerce" },
          ].map((link) => (
            <Button key={link.href} variant="outline" size="sm" asChild className="justify-start">
              <a href={link.href}>{link.label}</a>
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
