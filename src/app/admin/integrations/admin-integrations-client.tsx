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
  integrationOperationalLabelKey,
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
  hasWebhookSecret?: boolean;
  publicKey: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  isCustom: boolean;
  docsUrl: string | null;
  webhookPath: string | null;
}

const EMPTY_FORM = {
  label: "",
  category: "custom",
  description: "",
  secret: "",
  publicKey: "",
  webhookUrl: "",
  webhookSecret: "",
  endpoint: "",
  region: "",
  bucket: "",
  cdn: "",
  senderId: "",
  isEnabled: false,
};

const CATEGORY_KEYS: Record<string, string> = {
  payments: "admin.integrations_cat_payments",
  communications: "admin.integrations_cat_communications",
  ai: "admin.integrations_cat_ai",
  storage: "admin.integrations_cat_storage",
  auth: "admin.integrations_cat_auth",
  infrastructure: "admin.integrations_cat_infrastructure",
  custom: "admin.integrations_cat_custom",
};

async function readJson(res: Response) {
  return res.json().catch(() => ({})) as Promise<{
    success?: boolean;
    error?: string;
    data?: Record<string, unknown>;
  }>;
}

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
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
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
    const d = await readJson(res);
    if (res.ok && d.success && d.data) {
      setIntegrations((d.data.integrations as IntegrationRow[]) ?? []);
      setCatalog((d.data.catalog as IntegrationCatalogEntry[]) ?? []);
    } else {
      setError((d.error as string) || t("admin.integrations_load_failed"));
    }
    const dd = await readJson(defaultsRes);
    if (defaultsRes.ok && dd.success && dd.data) {
      setDefaults(dd.data.defaults as typeof defaults);
      setDefaultsStatus(dd.data.status as typeof defaultsStatus);
    }
    const health = await readJson(healthRes);
    if (healthRes.ok && health.success && Array.isArray(health.data?.services)) {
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
  }, [t]);

  async function saveDefaults() {
    setSavingDefaults(true);
    setError("");
    const res = await fetch("/api/admin/integrations/defaults", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(defaults),
    });
    const d = await readJson(res);
    setSavingDefaults(false);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_defaults_failed"));
      return;
    }
    if (d.data) {
      setDefaults({
        payments: String(d.data.payments ?? defaults.payments),
        email: String(d.data.email ?? defaults.email),
        sms: String(d.data.sms ?? defaults.sms),
        whatsapp: String(d.data.whatsapp ?? defaults.whatsapp),
      });
    }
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

  function categoryLabel(id: string) {
    return t(CATEGORY_KEYS[id] ?? "admin.integrations_cat_custom");
  }

  function openEdit(row: IntegrationRow) {
    setSelectedId(row.id);
    setEditForm({
      label: row.label,
      category: row.category,
      description: row.description ?? "",
      secret: "",
      publicKey: row.publicKey ?? "",
      webhookUrl: row.webhookUrl ?? "",
      webhookSecret: "",
      endpoint: typeof row.config?.endpoint === "string" ? String(row.config.endpoint) : "",
      region: typeof row.config?.region === "string" ? String(row.config.region) : "",
      bucket: typeof row.config?.bucket === "string" ? String(row.config.bucket) : "",
      cdn:
        typeof row.config?.cloudFrontUrl === "string"
          ? String(row.config.cloudFrontUrl)
          : typeof row.config?.publicBaseUrl === "string"
            ? String(row.config.publicBaseUrl)
            : "",
      senderId: typeof row.config?.senderId === "string" ? String(row.config.senderId) : "",
      isEnabled: row.isEnabled,
    });
    setTestResult(null);
    setError("");
  }

  async function saveEdit() {
    if (!selectedId || !selected) return;
    setSaving(true);
    setError("");
    const nextConfig: Record<string, unknown> = {
      ...(selected.config ?? {}),
      ...(editForm.endpoint.trim() ? { endpoint: editForm.endpoint.trim() } : {}),
    };
    if (!editForm.endpoint.trim() && "endpoint" in nextConfig) {
      delete nextConfig.endpoint;
    }
    if (selected.provider === "AWS_S3") {
      if (editForm.region.trim()) nextConfig.region = editForm.region.trim();
      else delete nextConfig.region;
      if (editForm.bucket.trim()) nextConfig.bucket = editForm.bucket.trim();
      else delete nextConfig.bucket;
      if (editForm.cdn.trim()) nextConfig.cloudFrontUrl = editForm.cdn.trim();
      else {
        delete nextConfig.cloudFrontUrl;
        delete nextConfig.publicBaseUrl;
      }
    }
    if (selected.provider === "SMS") {
      if (editForm.senderId.trim()) nextConfig.senderId = editForm.senderId.trim();
      else delete nextConfig.senderId;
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
        webhookSecret: editForm.webhookSecret || undefined,
        isEnabled: editForm.isEnabled,
        config: nextConfig,
      }),
    });
    const d = await readJson(res);
    setSaving(false);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_save_failed"));
      return;
    }
    setEditForm((f) => ({ ...f, secret: "", webhookSecret: "" }));
    await load();
    if (typeof d.data?.id === "string") setSelectedId(d.data.id);
  }

  async function toggleEnabled(row: IntegrationRow) {
    setError("");
    const res = await fetch(`/api/admin/integrations/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isEnabled: !row.isEnabled }),
    });
    const d = await readJson(res);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_toggle_failed"));
      return;
    }
    await load();
  }

  async function removeIntegration(row: IntegrationRow) {
    if (!row.isCustom) {
      setError(t("admin.integrations_builtin_no_delete"));
      return;
    }
    if (!confirm(t("admin.integrations_delete_confirm", { name: row.label }))) return;
    const res = await fetch(`/api/admin/integrations/${row.id}`, { method: "DELETE" });
    const d = await readJson(res);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_delete_failed"));
      return;
    }
    if (selectedId === row.id) setSelectedId(null);
    await load();
  }

  async function clearSecret() {
    if (!selectedId || !confirm(t("admin.integrations_remove_secret_confirm"))) return;
    const res = await fetch(`/api/admin/integrations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearSecret: true }),
    });
    const d = await readJson(res);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_toggle_failed"));
      return;
    }
    await load();
  }

  async function testConnection() {
    if (!selectedId) return;
    setTesting(true);
    setTestResult(null);
    const res = await fetch(`/api/admin/integrations/${selectedId}/test`, { method: "POST" });
    const d = await readJson(res);
    setTesting(false);
    if (!res.ok) {
      setTestResult({ ok: false, message: (d.error as string) || t("admin.integrations_test_failed") });
      await load();
      return;
    }
    if (d.data && typeof d.data.ok === "boolean") {
      setTestResult({ ok: d.data.ok, message: String(d.data.message ?? "") });
    } else {
      setTestResult({ ok: false, message: (d.error as string) || t("admin.integrations_test_failed") });
    }
    await load();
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
            webhookSecret: addForm.webhookSecret || undefined,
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
    const d = await readJson(res);
    setSaving(false);
    if (!res.ok || !d.success) {
      setError((d.error as string) || t("admin.integrations_create_failed"));
      return;
    }
    setShowAdd(false);
    setAddForm({ ...EMPTY_FORM });
    setAddCatalogProvider("");
    await load();
    if (d.data && typeof d.data.id === "string") openEdit(d.data as unknown as IntegrationRow);
  }

  function copyWebhook(path: string | null) {
    if (!path) return;
    const origin = customerShareOrigin(typeof window !== "undefined" ? window.location.origin : "");
    navigator.clipboard.writeText(`${origin}${path}`);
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

  function healthBadge(status: string) {
    if (status === "healthy") return t("admin.integrations_health_healthy");
    if (status === "critical") return t("admin.integrations_health_failed");
    return t("admin.integrations_health_degraded");
  }

  return (
    <div className="space-y-6">
      <AdminToolbar
        title={t("admin.integrations_title")}
        subtitle={t("admin.integrations_subtitle")}
        count={integrations.length}
        countLabel={t("admin.integrations_count", { count: integrations.length })}
        search={search}
        onSearchChange={setSearch}
        onRefresh={load}
        onAdd={() => { setShowAdd(!showAdd); setError(""); }}
        addLabel={t("admin.integrations_add")}
        refreshLabel={t("admin.integrations_refresh")}
        searchPlaceholder={t("admin.integrations_search")}
      >
        <Badge variant="success">{t("admin.integrations_operational", { count: operationalCount })}</Badge>
        {envOperationalCount > 0 ? (
          <Badge variant="warning">{t("admin.integrations_via_env", { count: envOperationalCount })}</Badge>
        ) : null}
        <Badge variant="outline">{t("admin.integrations_not_configured", { count: notConfiguredCount })}</Badge>
        <Badge variant="secondary">{t("admin.integrations_db_toggle", { count: dbToggleOnCount })}</Badge>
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
          title={t("admin.integrations_quick_paystack")}
          description={t("admin.integrations_quick_paystack_desc")}
          publicKeyLabel={t("admin.integrations_public_key")}
          secretLabel={t("admin.integrations_secret_key")}
          publicKeyPlaceholder={t("admin.integrations_pk_placeholder")}
          secretPlaceholder={t("admin.integrations_sk_placeholder")}
          requirePublicKey
          onConnected={() => void load()}
        />
        <AdminProviderConnectCard
          provider="RESEND"
          title={t("admin.integrations_quick_resend")}
          description={t("admin.integrations_quick_resend_desc")}
          publicKeyLabel={t("admin.integrations_resend_from")}
          secretLabel={t("admin.integrations_resend_key")}
          publicKeyPlaceholder={t("admin.integrations_from_placeholder")}
          secretPlaceholder={t("admin.integrations_re_placeholder")}
          requirePublicKey={false}
          onConnected={() => void load()}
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
                    {t("admin.integrations_environment")}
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
                    {healthBadge(envStorageHealth.environment.status)}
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
                  {t("admin.integrations_env_help")}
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
                    {t("admin.integrations_storage_s3")}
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
                    {healthBadge(envStorageHealth.storage.status)}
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
                  {t("admin.integrations_storage_help")}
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
            {t("admin.integrations_defaults_title")}
          </CardTitle>
          <p className="text-sm text-slate-600">
            {t("admin.integrations_defaults_help")}
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { key: "payments" as const, label: t("admin.integrations_payments"), options: ["PAYSTACK"] },
              { key: "email" as const, label: t("admin.integrations_email"), options: ["RESEND"] },
              { key: "sms" as const, label: t("admin.integrations_sms"), options: ["SMS"] },
              { key: "whatsapp" as const, label: t("admin.integrations_whatsapp"), options: ["WHATSAPP"] },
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
                  <span className="text-emerald-700">{t("admin.integrations_connected")}</span>
                ) : field.key === "email" ? (
                  <span className="text-amber-700">
                    {t("admin.integrations_email_unavailable")}
                  </span>
                ) : (
                  <span className="text-amber-700">{t("admin.integrations_not_enabled")}</span>
                )}
              </p>
            </div>
          ))}
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="button" onClick={saveDefaults} disabled={savingDefaults}>
              {savingDefaults ? t("admin.integrations_saving") : t("admin.integrations_save_defaults")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showAdd && (
        <Card className="border-brand-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Plug className="h-4 w-4 text-brand-600" />
              {t("admin.integrations_add")}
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
                {t("admin.integrations_from_catalog")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={addMode === "custom" ? "default" : "outline"}
                onClick={() => setAddMode("custom")}
              >
                {t("admin.integrations_custom_api")}
              </Button>
            </div>
            <form onSubmit={createIntegration} className="space-y-4">
              {addMode === "catalog" ? (
                <div className="space-y-4">
                  <div>
                    <Label>{t("admin.integrations_provider")}</Label>
                    <Select value={addCatalogProvider} onValueChange={setAddCatalogProvider} required>
                      <SelectTrigger><SelectValue placeholder={t("admin.integrations_select_provider")} /></SelectTrigger>
                      <SelectContent>
                        {availableCatalog.map((c) => (
                          <SelectItem key={c.provider} value={c.provider}>
                            {c.label}, {categoryLabel(c.category)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {availableCatalog.length === 0 && (
                      <p className="text-xs text-slate-500 mt-1">{t("admin.integrations_all_added")}</p>
                    )}
                  </div>
                  {(() => {
                    const entry = catalog.find((c) => c.provider === addCatalogProvider);
                    if (!entry) return null;
                    return (
                      <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                        {entry.publicKeyLabel ? (
                          <div>
                            <Label>
                              {entry.provider === "RESEND"
                                ? t("admin.integrations_resend_from")
                                : entry.provider === "PAYSTACK"
                                  ? t("admin.integrations_public_key")
                                  : entry.provider === "WHATSAPP"
                                    ? t("admin.integrations_public_client")
                                    : entry.provider === "AWS_S3" || entry.provider === "GOOGLE_OAUTH"
                                      ? t("admin.integrations_public_client")
                                      : entry.publicKeyLabel}
                            </Label>
                            <Input
                              value={addForm.publicKey}
                              onChange={(e) => setAddForm({ ...addForm, publicKey: e.target.value })}
                              placeholder={entry.provider === "PAYSTACK" ? t("admin.integrations_pk_placeholder") : undefined}
                              className="font-mono text-xs"
                              autoComplete="off"
                            />
                          </div>
                        ) : null}
                        <div className={entry.publicKeyLabel ? "" : "sm:col-span-2"}>
                          <Label>
                            {entry.provider === "PAYSTACK"
                              ? t("admin.integrations_secret_key")
                              : entry.provider === "RESEND"
                                ? t("admin.integrations_resend_key")
                                : t("admin.integrations_api_secret")}
                          </Label>
                          <Input
                            type="password"
                            value={addForm.secret}
                            onChange={(e) => setAddForm({ ...addForm, secret: e.target.value })}
                            placeholder={entry.provider === "PAYSTACK" ? t("admin.integrations_sk_placeholder") : t("admin.integrations_encrypted_when_saved")}
                            className="font-mono text-xs"
                            autoComplete="new-password"
                          />
                        </div>
                        <p className="sm:col-span-2 text-[11px] text-slate-500">
                          {t("admin.integrations_paste_help")}
                        </p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label>{t("admin.integrations_name")}</Label>
                    <Input
                      value={addForm.label}
                      onChange={(e) => setAddForm({ ...addForm, label: e.target.value })}
                      placeholder={t("admin.integrations_name_placeholder")}
                      required
                    />
                  </div>
                  <div>
                    <Label>{t("admin.integrations_category")}</Label>
                    <Select
                      value={addForm.category}
                      onValueChange={(v) => setAddForm({ ...addForm, category: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {INTEGRATION_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{categoryLabel(c.id)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Label>{t("admin.integrations_description")}</Label>
                    <Textarea
                      value={addForm.description}
                      onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label>{t("admin.integrations_api_secret")}</Label>
                    <Input
                      type="password"
                      value={addForm.secret}
                      onChange={(e) => setAddForm({ ...addForm, secret: e.target.value })}
                      placeholder={t("admin.integrations_optional_encrypted")}
                    />
                  </div>
                  <div>
                    <Label>{t("admin.integrations_public_client")}</Label>
                    <Input
                      value={addForm.publicKey}
                      onChange={(e) => setAddForm({ ...addForm, publicKey: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>{t("admin.integrations_api_base_url")}</Label>
                    <Input
                      value={addForm.endpoint}
                      onChange={(e) => setAddForm({ ...addForm, endpoint: e.target.value })}
                      placeholder="https://api.example.com/health"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {t("admin.integrations_endpoint_help")}
                    </p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Switch
                  checked={addForm.isEnabled}
                  onCheckedChange={(v) => setAddForm({ ...addForm, isEnabled: v })}
                />
                <Label>{t("admin.integrations_enable_now")}</Label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={saving || (addMode === "catalog" && !addCatalogProvider)}>
                  {saving ? t("admin.integrations_adding") : t("admin.integrations_add")}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>{t("admin.integrations_cancel")}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-4">
          <Tabs value={category} onValueChange={setCategory}>
            <TabsList className="flex-wrap h-auto gap-1">
              <TabsTrigger value="all">{t("admin.integrations_all")}</TabsTrigger>
              {INTEGRATION_CATEGORIES.map((c) => (
                <TabsTrigger key={c.id} value={c.id}>{categoryLabel(c.id)}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value={category} className="mt-4">
              {loading ? (
                <p className="text-sm text-slate-500 py-8 text-center">{t("admin.integrations_loading")}</p>
              ) : filtered.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">{t("admin.integrations_empty")}</p>
              ) : (
                <PaginatedSection
                  items={filtered}
                  limit={12}
                  keyFor={(row) => row.id}
                  listClassName="grid sm:grid-cols-2 gap-3"
                  renderItem={(row) => {
                    const operationalStatus = deriveIntegrationOperationalStatus(row);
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
                            variant={integrationOperationalTone(operationalStatus)}
                            className="shrink-0 max-w-[9.5rem] whitespace-normal text-center leading-tight"
                          >
                            {t(integrationOperationalLabelKey(operationalStatus))}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="secondary" className="text-[10px]">{categoryLabel(row.category)}</Badge>
                          {row.hasSecret && <Badge variant="success" className="text-[10px]">{t("admin.integrations_key_stored")}</Badge>}
                          {row.hasEnvFallback && <Badge variant="warning" className="text-[10px]">{t("admin.integrations_env_fallback")}</Badge>}
                          {row.isCustom && <Badge variant="outline" className="text-[10px]">{t("admin.integrations_custom")}</Badge>}
                        </div>
                        <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="outline" className="flex-1 h-8 text-xs touch-target" onClick={() => openEdit(row)}>
                            <Pencil className="h-3 w-3" /> {t("admin.integrations_edit")}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs touch-target"
                            onClick={() => toggleEnabled(row)}
                          >
                            {row.isEnabled ? t("admin.integrations_disable") : t("admin.integrations_enable")}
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
                  {t("admin.integrations_configure", { name: selected.label })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={integrationOperationalTone(
                      deriveIntegrationOperationalStatus(selected)
                    )}
                  >
                    {t(integrationOperationalLabelKey(deriveIntegrationOperationalStatus(selected)))}
                  </Badge>
                  {selected.hasEnvFallback ? (
                    <p className="text-xs text-amber-800">
                      {t("admin.integrations_env_override_help")}
                    </p>
                  ) : null}
                </div>
                {selected.provider === "GOOGLE_OAUTH" ? (
                  <p className="text-xs text-amber-800 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    {t("admin.integrations_google_restart")}
                  </p>
                ) : null}
                {selected.provider === "REDIS" ? (
                  <p className="text-xs text-slate-600 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {t("admin.integrations_redis_help")}
                  </p>
                ) : null}
                {selected.provider === "RESEND" ? (
                  <p className="text-xs text-slate-600 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {t("admin.integrations_resend_from_help")}
                  </p>
                ) : null}
                <div className="grid gap-3">
                  <div>
                    <Label>{t("admin.integrations_display_name")}</Label>
                    <Input
                      value={editForm.label}
                      onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>{t("admin.integrations_category")}</Label>
                    <Select
                      value={editForm.category}
                      onValueChange={(v) => setEditForm({ ...editForm, category: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {INTEGRATION_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{categoryLabel(c.id)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>{t("admin.integrations_description")}</Label>
                    <Textarea
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1">
                      <Key className="h-3 w-3" />
                      {t("admin.integrations_api_secret")}
                      {selected.hasSecret && (
                        <Badge variant="success" className="ml-1 text-[10px]">{t("admin.integrations_secret_configured")}</Badge>
                      )}
                    </Label>
                    <Input
                      type="password"
                      value={editForm.secret}
                      onChange={(e) => setEditForm({ ...editForm, secret: e.target.value })}
                      placeholder={selected.hasSecret ? t("admin.integrations_keep_secret") : t("admin.integrations_enter_secret")}
                    />
                    {selected.hasSecret && (
                      <Button type="button" variant="ghost" size="sm" className="mt-1 text-xs text-red-600" onClick={clearSecret}>
                        {t("admin.integrations_remove_secret")}
                      </Button>
                    )}
                  </div>
                  <div>
                    <Label className="flex items-center gap-1">
                      <Globe className="h-3 w-3" />
                      {selected.provider === "RESEND"
                        ? t("admin.integrations_resend_from")
                        : t("admin.integrations_public_client")}
                    </Label>
                    <Input
                      value={editForm.publicKey}
                      onChange={(e) => setEditForm({ ...editForm, publicKey: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1"><Webhook className="h-3 w-3" /> {t("admin.integrations_webhook_out")}</Label>
                    <Input
                      value={editForm.webhookUrl}
                      onChange={(e) => setEditForm({ ...editForm, webhookUrl: e.target.value })}
                      placeholder="https://your-service.com/webhook"
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-1">
                      {t("admin.integrations_webhook_secret")}
                      {selected.hasWebhookSecret && (
                        <Badge variant="success" className="ml-1 text-[10px]">{t("admin.integrations_secret_configured")}</Badge>
                      )}
                    </Label>
                    <Input
                      type="password"
                      value={editForm.webhookSecret}
                      onChange={(e) => setEditForm({ ...editForm, webhookSecret: e.target.value })}
                      placeholder={selected.hasWebhookSecret ? t("admin.integrations_keep_secret") : t("admin.integrations_optional_encrypted")}
                    />
                    <p className="text-[11px] text-slate-500 mt-1">{t("admin.integrations_webhook_secret_help")}</p>
                  </div>
                  {selected.provider === "AWS_S3" && (
                    <>
                      <div>
                        <Label>{t("admin.integrations_region")}</Label>
                        <Input
                          value={editForm.region}
                          onChange={(e) => setEditForm({ ...editForm, region: e.target.value })}
                          placeholder="eu-west-2"
                        />
                      </div>
                      <div>
                        <Label>{t("admin.integrations_bucket")}</Label>
                        <Input
                          value={editForm.bucket}
                          onChange={(e) => setEditForm({ ...editForm, bucket: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label>{t("admin.integrations_cdn")}</Label>
                        <Input
                          value={editForm.cdn}
                          onChange={(e) => setEditForm({ ...editForm, cdn: e.target.value })}
                          placeholder="https://cdn.example.com"
                        />
                      </div>
                    </>
                  )}
                  {selected.provider === "SMS" && (
                    <div>
                      <Label>{t("admin.integrations_sender_id")}</Label>
                      <Input
                        value={editForm.senderId}
                        onChange={(e) => setEditForm({ ...editForm, senderId: e.target.value })}
                      />
                    </div>
                  )}
                  {(selected.isCustom || selected.provider === "SMS") && (
                    <div>
                      <Label>{t("admin.integrations_endpoint_test")}</Label>
                      <Input
                        value={editForm.endpoint}
                        onChange={(e) => setEditForm({ ...editForm, endpoint: e.target.value })}
                        placeholder="https://api.example.com/health"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        {t("admin.integrations_endpoint_saved_help")}
                      </p>
                    </div>
                  )}
                  {selected.webhookPath && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                      <p className="text-xs font-medium text-slate-700 mb-1">{t("admin.integrations_inbound_webhook")}</p>
                      <div className="flex items-center gap-2">
                        <code className="text-xs text-brand-700 flex-1 truncate">{selected.webhookPath}</code>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 shrink-0"
                          onClick={() => copyWebhook(selected.webhookPath)}
                        >
                          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                    <div>
                      <p className="text-sm font-medium">{t("admin.integrations_enabled")}</p>
                      <p className="text-xs text-slate-500">{t("admin.integrations_enabled_help")}</p>
                    </div>
                    <Switch
                      checked={editForm.isEnabled}
                      onCheckedChange={(v) => setEditForm({ ...editForm, isEnabled: v })}
                    />
                  </div>
                </div>

                {testResult && (
                  <div className={`rounded-lg p-3 text-sm ${testResult.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
                    {testResult.message}
                  </div>
                )}

                {(selected.config as { lastTestedAt?: string; lastTestMessage?: string }).lastTestedAt && !testResult && (
                  <p className="text-xs text-slate-500">
                    {t("admin.integrations_last_tested", {
                      when: new Date((selected.config as { lastTestedAt: string }).lastTestedAt).toLocaleString(),
                    })}
                    {(selected.config as { lastTestMessage?: string }).lastTestMessage && (
                      <>, {(selected.config as { lastTestMessage: string }).lastTestMessage}</>
                    )}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button onClick={saveEdit} disabled={saving}>
                    {saving ? t("admin.integrations_saving") : t("admin.integrations_save")}
                  </Button>
                  <Button variant="outline" onClick={testConnection} disabled={testing}>
                    <Zap className="h-4 w-4" />
                    {testing ? t("admin.integrations_testing") : t("admin.integrations_test")}
                  </Button>
                  {selected.docsUrl && (
                    <Button variant="outline" asChild>
                      <a href={selected.docsUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" /> {t("admin.integrations_docs")}
                      </a>
                    </Button>
                  )}
                </div>

                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 flex gap-2">
                  <Shield className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {t("admin.integrations_secret_policy")}
                    {!selected.isCustom && ` ${t("admin.integrations_builtin_keep")}`}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-sm text-slate-500">
                <Plug className="h-8 w-8 mx-auto mb-3 text-slate-300" />
                {t("admin.integrations_select")}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <AdminQrBrandingCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("admin.integrations_quick_links")}</CardTitle>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { href: "/admin/services", label: t("admin.integrations_link_services") },
            { href: "/admin/modules", label: t("admin.integrations_link_modules") },
            { href: "/admin/payments", label: t("admin.integrations_link_payments") },
            { href: "/admin/security", label: t("admin.integrations_link_security") },
            { href: "/admin/audit-logs", label: t("admin.integrations_link_audit") },
            { href: "/admin/contact", label: t("admin.integrations_link_contact") },
            { href: "/admin/translations", label: t("admin.integrations_link_languages") },
            { href: "/admin/commerce", label: t("admin.integrations_link_commerce") },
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
