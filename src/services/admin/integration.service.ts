import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";
import type { Prisma } from "@prisma/client";
import {
  getCatalogEntry,
  INTEGRATION_CATALOG,
  isRetiredProvider,
  slugifyProvider,
  type IntegrationCategory,
} from "@/lib/integrations/integration-catalog";
import { assertSafeOutboundUrl } from "@/lib/integrations/endpoint-safety";
import { mergeResendFromConfig } from "@/lib/integrations/resend-from";
import { assertPaystackKeyShapes, describePaystackMode } from "@/lib/integrations/paystack-keys";
import { finalizeProviderTestResult } from "@/lib/integrations/test-connection-policy";
import { getProviderCredentials } from "@/lib/integrations/integration-runtime";
import { invalidateRedisRuntimeCache } from "@/lib/redis";
import {
  redactIntegrationConfig,
  writeWebhookSecretToConfig,
} from "@/lib/integrations/config-secrets";

export interface IntegrationListItem {
  id: string;
  provider: string;
  label: string;
  category: IntegrationCategory;
  description: string | null;
  isEnabled: boolean;
  hasSecret: boolean;
  hasEnvFallback: boolean;
  hasWebhookSecret: boolean;
  publicKey: string | null;
  webhookUrl: string | null;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  isCustom: boolean;
  docsUrl: string | null;
  webhookPath: string | null;
}

export interface CreateIntegrationInput {
  provider?: string;
  label: string;
  category: IntegrationCategory;
  description?: string;
  secret?: string;
  publicKey?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  config?: Record<string, unknown>;
  isEnabled?: boolean;
  fromCatalog?: string;
}

export interface UpdateIntegrationInput {
  label?: string;
  category?: IntegrationCategory;
  description?: string;
  secret?: string;
  publicKey?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  config?: Record<string, unknown>;
  isEnabled?: boolean;
}

function envConfiguredForProvider(provider: string): boolean {
  const entry = getCatalogEntry(provider);
  if (!entry?.envKeys?.length) return false;
  return entry.envKeys.some((k) => !!process.env[k]);
}

function toListItem(row: {
  id: string;
  provider: string;
  label: string | null;
  category: string;
  description: string | null;
  isEnabled: boolean;
  encryptedKey: string | null;
  publicKey: string | null;
  webhookUrl: string | null;
  config: unknown;
  createdAt: Date;
  updatedAt: Date;
}): IntegrationListItem {
  const catalog = getCatalogEntry(row.provider);
  const redacted = redactIntegrationConfig((row.config as Record<string, unknown>) ?? {});
  return {
    id: row.id,
    provider: row.provider,
    label: row.label ?? catalog?.label ?? row.provider,
    category: (row.category as IntegrationCategory) ?? "custom",
    description: row.description ?? catalog?.description ?? null,
    isEnabled: row.isEnabled,
    hasSecret: !!row.encryptedKey,
    hasEnvFallback: envConfiguredForProvider(row.provider),
    hasWebhookSecret: redacted.hasWebhookSecret,
    publicKey: row.publicKey,
    webhookUrl: row.webhookUrl,
    config: redacted.config,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    isCustom: row.provider.startsWith("CUSTOM_"),
    docsUrl: catalog?.docsUrl ?? null,
    webhookPath: catalog?.webhookPath ?? null,
  };
}

export class IntegrationService {
  /** Disable legacy providers removed from the product catalog. */
  async retireDeprecatedProviders() {
    await prisma.apiSetting.updateMany({
      where: {
        provider: {
          in: [
            "FLUTTERWAVE",
            "HUBTEL",
            "ANTHROPIC",
            "GOOGLE_MAPS",
            "SENTRY",
            "POSTHOG",
            "PUSHER",
            "LARAVEL_API",
          ],
        },
        isEnabled: true,
      },
      data: { isEnabled: false },
    });
  }

  async ensureCatalogSeeded() {
    await this.retireDeprecatedProviders();
    for (const entry of INTEGRATION_CATALOG) {
      await prisma.apiSetting.upsert({
        where: { provider: entry.provider },
        create: {
          provider: entry.provider,
          label: entry.label,
          category: entry.category,
          description: entry.description,
          config: {},
          isEnabled: envConfiguredForProvider(entry.provider),
        },
        update: {
          category: entry.category,
        },
      });
    }
  }

  async list(): Promise<IntegrationListItem[]> {
    await this.ensureCatalogSeeded();
    const rows = await prisma.apiSetting.findMany({ orderBy: [{ category: "asc" }, { label: "asc" }] });
    // Hide retired providers from the hub; keep CUSTOM_* and active catalog
    return rows.filter((r) => !isRetiredProvider(r.provider)).map(toListItem);
  }

  async getById(id: string) {
    const row = await prisma.apiSetting.findUnique({ where: { id } });
    if (!row || isRetiredProvider(row.provider)) return null;
    return toListItem(row);
  }

  async create(input: CreateIntegrationInput) {
    let provider = input.fromCatalog ?? input.provider;
    if (input.fromCatalog) {
      const catalog = getCatalogEntry(input.fromCatalog);
      if (!catalog) throw new Error("Unknown catalog provider");
      if (isRetiredProvider(catalog.provider)) {
        throw new Error("This provider has been removed from Celeventic");
      }
      provider = catalog.provider;
    } else {
      if (!input.label?.trim()) throw new Error("Label is required for a custom API");
      provider = slugifyProvider(input.label);
    }

    const existing = await prisma.apiSetting.findUnique({ where: { provider } });
    if (existing) throw new Error("Integration already exists for this provider");

    const catalog = provider ? getCatalogEntry(provider) : undefined;
    const config = writeWebhookSecretToConfig(
      (mergeResendFromConfig(provider!, input.publicKey, { ...(input.config ?? {}) }) ??
        {}) as Record<string, unknown>,
      input.webhookSecret
    );
    await this.assertSafeConfigUrls(input.webhookUrl, config);

    if (provider === "PAYSTACK") {
      assertPaystackKeyShapes(input.publicKey, input.secret);
    }

    const row = await prisma.apiSetting.create({
      data: {
        provider: provider!,
        label: input.label || catalog?.label || provider,
        category: input.category ?? catalog?.category ?? "custom",
        description: input.description ?? catalog?.description,
        publicKey: input.publicKey,
        webhookUrl: input.webhookUrl,
        config: config as Prisma.InputJsonValue,
        isEnabled: input.isEnabled ?? false,
        encryptedKey: input.secret ? encrypt(input.secret) : undefined,
      },
    });

    if (provider === "REDIS") invalidateRedisRuntimeCache();
    return toListItem(row);
  }

  async update(id: string, input: UpdateIntegrationInput) {
    const existing = await prisma.apiSetting.findUnique({ where: { id } });
    if (!existing) throw new Error("Integration not found");

    const data: Parameters<typeof prisma.apiSetting.update>[0]["data"] = {};

    if (input.label !== undefined) data.label = input.label;
    if (input.category !== undefined) data.category = input.category;
    if (input.description !== undefined) data.description = input.description;
    if (input.publicKey !== undefined) data.publicKey = input.publicKey || null;
    if (input.webhookUrl !== undefined) data.webhookUrl = input.webhookUrl || null;
    if (input.isEnabled !== undefined) data.isEnabled = input.isEnabled;
    const nextPublicKey = input.publicKey !== undefined ? input.publicKey : existing.publicKey;
    const baseConfig = {
      ...((existing.config as Record<string, unknown>) ?? {}),
      ...(input.config ?? {}),
    };
    const mergedConfig = mergeResendFromConfig(existing.provider, nextPublicKey, baseConfig) ?? baseConfig;
    if (
      input.config !== undefined ||
      input.webhookSecret !== undefined ||
      (existing.provider === "RESEND" && input.publicKey !== undefined)
    ) {
      data.config = writeWebhookSecretToConfig(mergedConfig, input.webhookSecret) as Prisma.InputJsonValue;
    }
    if (input.secret && input.secret.trim()) {
      data.encryptedKey = encrypt(input.secret.trim());
    }

    if (existing.provider === "PAYSTACK") {
      assertPaystackKeyShapes(nextPublicKey, input.secret?.trim() || undefined);
    }

    await this.assertSafeConfigUrls(
      input.webhookUrl !== undefined ? input.webhookUrl : existing.webhookUrl,
      ((data.config as Record<string, unknown> | undefined) ??
        (existing.config as Record<string, unknown>) ??
        {}) as Record<string, unknown>
    );

    const row = await prisma.apiSetting.update({ where: { id }, data });
    if (existing.provider === "REDIS") invalidateRedisRuntimeCache();
    return toListItem(row);
  }

  /**
   * Admin-friendly connect: upsert a catalog provider by name with public/secret keys.
   * No server shell, .env edit, or raw database access required.
   */
  async connectByProvider(input: {
    provider: string;
    publicKey?: string;
    secret?: string;
    webhookUrl?: string;
    webhookSecret?: string;
    isEnabled?: boolean;
    config?: Record<string, unknown>;
  }) {
    const provider = input.provider.trim().toUpperCase();
    const catalog = getCatalogEntry(provider);
    if (!catalog) {
      throw new Error(`Unknown provider "${provider}". Use Admin → Integrations for custom APIs.`);
    }
    if (isRetiredProvider(provider)) {
      throw new Error("This provider has been removed from Celeventic");
    }

    await this.ensureCatalogSeeded();

    const existing = await prisma.apiSetting.findUnique({ where: { provider } });
    const publicKey = input.publicKey?.trim();
    const secret = input.secret?.trim();
    await this.assertSafeConfigUrls(input.webhookUrl, input.config ?? {});

    if (provider === "PAYSTACK") {
      assertPaystackKeyShapes(publicKey, secret);
      if (!existing?.encryptedKey && !secret && !envConfiguredForProvider("PAYSTACK")) {
        throw new Error("Paste your Paystack Secret Key (sk_…) to connect");
      }
      if (!existing?.publicKey && !publicKey && !process.env.PAYSTACK_PUBLIC_KEY && !process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY) {
        throw new Error("Paste your Paystack Public Key (pk_…) to connect");
      }
    }

    const data: Parameters<typeof prisma.apiSetting.update>[0]["data"] = {
      label: catalog.label,
      category: catalog.category,
      description: catalog.description,
      isEnabled: input.isEnabled ?? true,
    };
    if (publicKey !== undefined) data.publicKey = publicKey || null;
    if (input.webhookUrl !== undefined) data.webhookUrl = input.webhookUrl || null;
    const mergedConfig = mergeResendFromConfig(
      provider,
      publicKey !== undefined ? publicKey : existing?.publicKey,
      (input.config ?? ((existing?.config as Record<string, unknown>) ?? {})) as Record<string, unknown>
    );
    if (mergedConfig !== undefined) {
      data.config = writeWebhookSecretToConfig(mergedConfig, input.webhookSecret) as Prisma.InputJsonValue;
    }
    if (secret) data.encryptedKey = encrypt(secret);

    const row = existing
      ? await prisma.apiSetting.update({ where: { id: existing.id }, data })
      : await prisma.apiSetting.create({
          data: {
            provider,
            label: catalog.label,
            category: catalog.category,
            description: catalog.description,
            publicKey: publicKey || null,
            webhookUrl: input.webhookUrl || null,
            config: writeWebhookSecretToConfig(
              (mergeResendFromConfig(provider, publicKey, (input.config ?? {}) as Record<string, unknown>) ??
                {}) as Record<string, unknown>,
              input.webhookSecret
            ) as Prisma.InputJsonValue,
            isEnabled: input.isEnabled ?? true,
            encryptedKey: secret ? encrypt(secret) : undefined,
          },
        });

    if (provider === "REDIS") invalidateRedisRuntimeCache();
    return toListItem(row);
  }

  async remove(id: string) {
    const existing = await prisma.apiSetting.findUnique({ where: { id } });
    if (!existing) throw new Error("Integration not found");
    if (!existing.provider.startsWith("CUSTOM_")) {
      throw new Error("Built-in integrations cannot be deleted. Disable them instead");
    }
    await prisma.apiSetting.delete({ where: { id } });
    if (existing.provider === "REDIS") invalidateRedisRuntimeCache();
    return { provider: existing.provider };
  }

  async clearSecret(id: string) {
    const row = await prisma.apiSetting.update({
      where: { id },
      data: { encryptedKey: null },
    });
    if (row.provider === "REDIS") invalidateRedisRuntimeCache();
    return toListItem(row);
  }

  async snapshotByProvider(provider: string) {
    return prisma.apiSetting.findUnique({ where: { provider } });
  }

  async restoreSnapshot(
    snapshot: {
      id: string;
      encryptedKey: string | null;
      publicKey: string | null;
      webhookUrl: string | null;
      isEnabled: boolean;
      config: unknown;
    } | null,
    createdId?: string
  ) {
    if (!snapshot) {
      if (createdId) {
        await prisma.apiSetting.update({
          where: { id: createdId },
          data: { isEnabled: false, encryptedKey: null },
        });
      }
      return;
    }
    await prisma.apiSetting.update({
      where: { id: snapshot.id },
      data: {
        encryptedKey: snapshot.encryptedKey,
        publicKey: snapshot.publicKey,
        webhookUrl: snapshot.webhookUrl,
        isEnabled: snapshot.isEnabled,
        config: snapshot.config as Prisma.InputJsonValue,
      },
    });
    invalidateRedisRuntimeCache();
  }

  private async assertSafeConfigUrls(
    webhookUrl: string | undefined | null,
    config: Record<string, unknown>
  ) {
    if (webhookUrl) {
      await assertSafeOutboundUrl(webhookUrl);
    }
    const endpoint = typeof config.endpoint === "string" ? config.endpoint.trim() : "";
    if (endpoint) {
      await assertSafeOutboundUrl(endpoint);
    }
  }

  async testConnection(id: string): Promise<{ ok: boolean; message: string; restoreOnFailure?: boolean }> {
    const row = await prisma.apiSetting.findUnique({ where: { id } });
    if (!row) return { ok: false, message: "Integration not found" };

    const runtime = await getProviderCredentials(row.provider);
    let storedSecret: string | null = null;
    if (row.encryptedKey) {
      try {
        storedSecret = (await import("@/lib/encryption")).decrypt(row.encryptedKey);
      } catch {
        storedSecret = null;
      }
    }

    // Enabled providers use runtime precedence (stored secret wins, env fills gaps).
    // Disabled providers may still be probed with the stored secret only.
    const creds = {
      secret: runtime.enabled ? runtime.secret : storedSecret,
      publicKey: runtime.enabled ? runtime.publicKey ?? row.publicKey : row.publicKey,
      config: ((row.config as Record<string, unknown>) ?? {}) as Record<string, unknown>,
    };

    const catalog = getCatalogEntry(row.provider);

    const finish = (probe: { ok: boolean; message: string; restoreOnFailure?: boolean }) =>
      finalizeProviderTestResult(row.isEnabled, row.provider, probe);

    try {
      switch (row.provider) {
        case "PAYSTACK": {
          const key = creds.secret;
          if (!key) return finish({ ok: false, message: "No secret key configured" });
          const pk = creds.publicKey;
          if (!pk) {
            return finish({
              ok: false,
              message: "Secret accepted path ready, but Public Key (pk_…) is still missing",
            });
          }
          try {
            assertPaystackKeyShapes(pk, key);
          } catch (e) {
            return finish({
              ok: false,
              message: e instanceof Error ? e.message : "Paystack key shape is invalid",
            });
          }
          const res = await fetch("https://api.paystack.co/bank?perPage=1", {
            headers: { Authorization: `Bearer ${key}` },
          });
          const mode = describePaystackMode(pk, key);
          return finish(
            res.ok
              ? {
                  ok: true,
                  message: `Paystack connection verified (${mode} keys). ${
                    mode === "live"
                      ? "Live keys are stored; checkout still requires the provider to accept live charges."
                      : "Test keys are stored; this is not live money."
                  }`,
                }
              : { ok: false, message: `Paystack returned ${res.status} — check the secret key` }
          );
        }
        case "STRIPE": {
          const key = creds.secret;
          if (!key) return finish({ ok: false, message: "No Stripe secret key configured" });
          const res = await fetch("https://api.stripe.com/v1/account", {
            headers: { Authorization: `Bearer ${key}` },
          });
          return finish(
            res.ok
              ? { ok: true, message: "Stripe connection verified" }
              : { ok: false, message: `Stripe returned ${res.status}` }
          );
        }
        case "OPENAI": {
          const key = creds.secret;
          if (!key) return finish({ ok: false, message: "No API key configured" });
          const res = await fetch("https://api.openai.com/v1/models", {
            headers: { Authorization: `Bearer ${key}` },
          });
          return finish(
            res.ok
              ? { ok: true, message: "OpenAI connection verified" }
              : { ok: false, message: `OpenAI returned ${res.status}` }
          );
        }
        case "RESEND": {
          const key = creds.secret;
          if (!key) return finish({ ok: false, message: "No API key configured" });
          const res = await fetch("https://api.resend.com/domains", {
            headers: { Authorization: `Bearer ${key}` },
          });
          const { resolveResendFromAddress } = await import("@/lib/integrations/resend-from");
          const from = resolveResendFromAddress({
            publicKey: creds.publicKey,
            configFrom: creds.config.fromEmail,
            envFrom: process.env.EMAIL_FROM,
          });
          return finish(
            res.ok || res.status === 403
              ? { ok: true, message: `Resend API key accepted. From address in use: ${from}` }
              : { ok: false, message: `Resend returned ${res.status}` }
          );
        }
        case "WHATSAPP": {
          const token = creds.secret;
          const phoneId = creds.publicKey;
          if (!token) return finish({ ok: false, message: "No WhatsApp access token" });
          if (!phoneId) {
            return finish({ ok: false, message: "Phone Number ID required (Public Key field)" });
          }
          const res = await fetch(`https://graph.facebook.com/v19.0/${phoneId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          return finish(
            res.ok
              ? { ok: true, message: "WhatsApp Business connection verified" }
              : { ok: false, message: `WhatsApp Graph API returned ${res.status}` }
          );
        }
        case "SMS": {
          const config = creds.config;
          const endpoint = typeof config.endpoint === "string" ? config.endpoint.trim() : "";
          if (!creds.secret) {
            return finish({ ok: false, message: "No SMS API key configured" });
          }
          if (!endpoint) {
            return finish({
              ok: false,
              message: "SMS credentials stored. Set config.endpoint to run a live gateway probe.",
            });
          }
          await assertSafeOutboundUrl(endpoint);
          const res = await fetch(endpoint, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(8000),
          });
          return finish(
            res.ok || res.status === 401 || res.status === 403 || res.status === 405
              ? { ok: true, message: `SMS gateway reached (HTTP ${res.status}). Sending a message is a separate authorized test.` }
              : { ok: false, message: `SMS gateway returned HTTP ${res.status}` }
          );
        }
        case "AWS_S3": {
          if (!row.isEnabled) {
            return finish({
              ok: false,
              message:
                "AWS S3 is disabled. Enable it after Access Key ID, Secret Access Key, region, and bucket are stored.",
            });
          }
          const { resolveAwsS3Config, getConfiguredS3Client } = await import("@/lib/uploads/aws-s3");
          const cfg = await resolveAwsS3Config();
          if (!cfg) {
            return finish({
              ok: false,
              message:
                "AWS S3 incomplete. Need Access Key ID, Secret Access Key, plus region + bucket (env or config JSON).",
            });
          }
          const ready = await getConfiguredS3Client();
          if (!ready) {
            return finish({ ok: false, message: "AWS S3 client could not be created from the current configuration" });
          }
          const { HeadBucketCommand } = await import("@aws-sdk/client-s3");
          await ready.client.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
          return finish({
            ok: true,
            message: cfg.publicBaseUrl
              ? `S3 bucket reachable (${cfg.bucket} / ${cfg.region}) with CDN`
              : `S3 bucket reachable (${cfg.bucket} / ${cfg.region}). Add CloudFront URL for CDN`,
          });
        }
        case "REDIS": {
          const url = creds.secret;
          if (!url) return finish({ ok: false, message: "No Redis URL configured" });
          const Redis = (await import("ioredis")).default;
          const client = new Redis(url, {
            maxRetriesPerRequest: 1,
            lazyConnect: true,
            enableOfflineQueue: false,
            connectTimeout: 4000,
          });
          try {
            await client.connect();
            const pong = await client.ping();
            return finish(
              pong === "PONG"
                ? { ok: true, message: "Redis PING succeeded" }
                : { ok: false, message: `Redis PING returned ${String(pong)}` }
            );
          } finally {
            client.disconnect();
          }
        }
        case "GOOGLE_OAUTH": {
          const secret = creds.secret;
          const clientId = creds.publicKey;
          if (!secret || !clientId) {
            return finish({ ok: false, message: "Google Client ID and Client Secret required" });
          }
          return finish({
            ok: false,
            restoreOnFailure: false,
            message:
              "Google Client ID and secret are stored. Sign-in reads Admin credentials on the next OAuth request. A live Google callback is still required before this provider is treated as verified.",
          });
        }
        default: {
          const config = creds.config;
          const endpoint = typeof config.endpoint === "string" ? config.endpoint.trim() : "";
          if (endpoint) {
            try {
              await assertSafeOutboundUrl(endpoint);
              const headers: Record<string, string> = { Accept: "application/json" };
              if (creds.secret) headers.Authorization = `Bearer ${creds.secret}`;
              const res = await fetch(endpoint, {
                method: "GET",
                headers,
                signal: AbortSignal.timeout(8000),
              });
              return finish(
                res.ok || res.status === 401 || res.status === 403
                  ? {
                      ok: true,
                      message: `Reached ${endpoint} (HTTP ${res.status}). This is a connectivity probe only; Celeventic does not treat an arbitrary URL as a supported adapter.`,
                    }
                  : { ok: false, message: `Endpoint returned HTTP ${res.status}` }
              );
            } catch (e) {
              return finish({
                ok: false,
                message: e instanceof Error ? e.message : "Could not reach custom endpoint",
              });
            }
          }
          if (creds.secret || creds.publicKey || envConfiguredForProvider(row.provider)) {
            return finish({
              ok: false,
              message: `${row.label ?? row.provider} credentials stored. Add config.endpoint to run a live connectivity test. An arbitrary URL does not make an unknown provider compatible.`,
            });
          }
          return finish({
            ok: false,
            message: `Configure a secret key or set env vars: ${catalog?.envKeys?.join(", ") ?? "N/A"}`,
          });
        }
      }
    } catch (e) {
      return finish({ ok: false, message: e instanceof Error ? e.message : "Connection test failed" });
    }
  }
}

export const integrationService = new IntegrationService();
