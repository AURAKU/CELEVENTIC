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
import { paymentProviderReadiness, type PaymentProviderReadiness } from "@/lib/payments/provider-readiness";
import {
  authenticatePaystackSecret,
  paystackAuthenticationMessage,
  paystackKeyPairIssue,
  paystackSecretMode,
} from "@/lib/payments/paystack-connectivity";
import {
  livePaymentNetworkRefusal,
  sanitizeLiveChargeRefusal,
} from "@/lib/payments/live-charge-guard";
import { canonicalPaystackWebhookUrl, describePaystackWebhookUrl } from "@/lib/payments/paystack-webhooks";
import {
  derivePaystackOperationalState,
  paystackOperationalLabel,
  type PaystackOperationalState,
} from "@/lib/payments/paystack-operational-state";

export interface IntegrationListItem {
  id: string;
  provider: string;
  label: string;
  category: IntegrationCategory;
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
  checkout?: PaymentProviderReadiness;
  paystack?: {
    primary: PaystackOperationalState;
    label: string;
    webhookVerified: boolean;
    liveCheckoutRefusal: string | null;
    webhook: ReturnType<typeof describePaystackWebhookUrl>;
    customerCallbackNote: string;
    connectivityProbeNote: string;
  };
}

export interface CreateIntegrationInput {
  provider?: string;
  label: string;
  category: IntegrationCategory;
  description?: string;
  secret?: string;
  publicKey?: string;
  webhookUrl?: string;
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
  return {
    id: row.id,
    provider: row.provider,
    label: row.label ?? catalog?.label ?? row.provider,
    category: (row.category as IntegrationCategory) ?? "custom",
    description: row.description ?? catalog?.description ?? null,
    isEnabled: row.isEnabled,
    hasSecret: !!row.encryptedKey,
    hasEnvFallback: envConfiguredForProvider(row.provider),
    publicKey: row.publicKey,
    webhookUrl: row.webhookUrl,
    config: (row.config as Record<string, unknown>) ?? {},
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    isCustom: row.provider.startsWith("CUSTOM_"),
    docsUrl: catalog?.docsUrl ?? null,
    webhookPath: catalog?.webhookPath ?? null,
    checkout: checkoutReadinessFor(row.provider, row.isEnabled, !!row.encryptedKey || envConfiguredForProvider(row.provider), (row.config as Record<string, unknown>) ?? {}),
    paystack: paystackDiagnostics(row),
  };
}

function paystackDiagnostics(row: {
  provider: string;
  isEnabled: boolean;
  encryptedKey: string | null;
  publicKey: string | null;
  webhookUrl: string | null;
  config: unknown;
}): IntegrationListItem["paystack"] {
  if (row.provider !== "PAYSTACK") return undefined;
  const config = (row.config as Record<string, unknown>) ?? {};
  const credentialsSaved = !!row.encryptedKey || envConfiguredForProvider("PAYSTACK");
  const webhook = describePaystackWebhookUrl(row.webhookUrl);
  const lastTestStatus = typeof config.lastTestStatus === "string" ? config.lastTestStatus : null;
  const lastTestMode =
    config.lastTestMode === "live" || config.lastTestMode === "test" ? config.lastTestMode : null;
  const decryptFailed = config.lastDecryptOk === false;
  const derived = derivePaystackOperationalState({
    enabled: row.isEnabled,
    credentialsSaved,
    decryptOk: decryptFailed ? false : true,
    authenticationVerified: lastTestStatus === "ok",
    keyMode: lastTestMode,
    webhookMatchesCanonical: webhook.matchesCanonical,
  });
  return {
    primary: derived.primary,
    label: paystackOperationalLabel(derived.primary),
    webhookVerified: derived.webhookVerified,
    liveCheckoutRefusal: derived.liveCheckoutRefusal,
    webhook,
    customerCallbackNote:
      "Checkout return URLs are per payment (gift status, tickets, billing). They are not the webhook URL.",
    connectivityProbeNote:
      "Test connection authenticates the stored secret against Paystack /balance. It does not open a charge and does not prove checkout.",
  };
}

function checkoutReadinessFor(
  provider: string,
  isEnabled: boolean,
  credentialsSaved: boolean,
  config: Record<string, unknown>
): PaymentProviderReadiness | undefined {
  if (provider !== "PAYSTACK") return undefined;
  const lastTestStatus = typeof config.lastTestStatus === "string" ? config.lastTestStatus : null;
  return paymentProviderReadiness({
    enabled: isEnabled,
    credentialsSaved,
    lastTestStatus,
  });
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
          label: entry.label,
          category: entry.category,
          description: entry.description,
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
    const config = { ...(input.config ?? {}) } as Record<string, unknown>;
    await this.assertSafeConfigUrls(input.webhookUrl, config);

    const row = await prisma.apiSetting.create({
      data: {
        provider: provider!,
        label: input.label || catalog?.label || provider,
        category: input.category ?? catalog?.category ?? "custom",
        description: input.description ?? catalog?.description,
        publicKey: input.publicKey,
        webhookUrl: provider === "PAYSTACK" ? canonicalPaystackWebhookUrl() : input.webhookUrl,
        config: config as Prisma.InputJsonValue,
        isEnabled: input.isEnabled ?? false,
        encryptedKey: input.secret ? encrypt(input.secret) : undefined,
      },
    });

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
    if (input.webhookUrl !== undefined) {
      data.webhookUrl =
        existing.provider === "PAYSTACK" ? canonicalPaystackWebhookUrl() : input.webhookUrl || null;
    }
    if (input.isEnabled !== undefined) data.isEnabled = input.isEnabled;
    if (input.config !== undefined) data.config = input.config as Prisma.InputJsonValue;
    if (input.secret && input.secret.trim()) {
      data.encryptedKey = encrypt(input.secret.trim());
    }

    await this.assertSafeConfigUrls(
      input.webhookUrl !== undefined ? input.webhookUrl : existing.webhookUrl,
      (input.config ?? (existing.config as Record<string, unknown>) ?? {}) as Record<string, unknown>
    );

    const row = await prisma.apiSetting.update({ where: { id }, data });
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
      if (publicKey && !/^pk_(test|live)_/i.test(publicKey)) {
        throw new Error("Paystack public key should start with pk_test_ or pk_live_");
      }
      if (secret && !/^sk_(test|live)_/i.test(secret)) {
        throw new Error("Paystack secret key should start with sk_test_ or sk_live_");
      }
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
    if (provider === "PAYSTACK") {
      data.webhookUrl = canonicalPaystackWebhookUrl();
    } else if (input.webhookUrl !== undefined) {
      data.webhookUrl = input.webhookUrl || null;
    }
    if (input.config !== undefined) data.config = input.config as Prisma.InputJsonValue;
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
            webhookUrl: provider === "PAYSTACK" ? canonicalPaystackWebhookUrl() : input.webhookUrl || null,
            config: (input.config ?? {}) as Prisma.InputJsonValue,
            isEnabled: input.isEnabled ?? true,
            encryptedKey: secret ? encrypt(secret) : undefined,
          },
        });

    return toListItem(row);
  }

  async remove(id: string) {
    const existing = await prisma.apiSetting.findUnique({ where: { id } });
    if (!existing) throw new Error("Integration not found");
    if (!existing.provider.startsWith("CUSTOM_")) {
      throw new Error("Built-in integrations cannot be deleted. Disable them instead");
    }
    await prisma.apiSetting.delete({ where: { id } });
    return { provider: existing.provider };
  }

  async clearSecret(id: string) {
    const row = await prisma.apiSetting.update({
      where: { id },
      data: { encryptedKey: null },
    });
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

  async recordConnectionTest(
    id: string,
    result: { ok: boolean; message: string; mode?: string; decryptOk?: boolean }
  ) {
    const existing = await prisma.apiSetting.findUnique({ where: { id } });
    if (!existing) return;
    const prevConfig = (existing.config as Record<string, unknown>) ?? {};
    await prisma.apiSetting.update({
      where: { id },
      data: {
        config: {
          ...prevConfig,
          lastTestedAt: new Date().toISOString(),
          lastTestStatus: result.ok ? "ok" : "failed",
          lastTestMessage: result.message,
          ...(result.mode ? { lastTestMode: result.mode } : {}),
          ...(result.decryptOk === undefined ? {} : { lastDecryptOk: result.decryptOk }),
        },
      },
    });
  }

  async testConnection(id: string): Promise<{
    ok: boolean;
    message: string;
    restoreOnFailure?: boolean;
    mode?: string;
    decryptOk?: boolean;
    liveCheckoutRefusal?: string | null;
  }> {
    const row = await prisma.apiSetting.findUnique({ where: { id } });
    if (!row) return { ok: false, message: "Integration not found" };

    let decryptedSecret: string | null = null;
    if (row.encryptedKey) {
      try {
        decryptedSecret = (await import("@/lib/encryption")).decrypt(row.encryptedKey);
      } catch {
        if (row.provider === "PAYSTACK") {
          return {
            ok: false,
            decryptOk: false,
            message: "Stored Paystack secret cannot be decrypted on this host.",
          };
        }
      }
    }
    const creds = { secret: decryptedSecret, publicKey: row.publicKey };

    const catalog = getCatalogEntry(row.provider);

    try {
      switch (row.provider) {
        case "PAYSTACK": {
          let decryptOk = true;
          let key: string | null = null;
          if (row.encryptedKey) {
            try {
              key = (await import("@/lib/encryption")).decrypt(row.encryptedKey);
            } catch {
              decryptOk = false;
            }
          }
          if (!key) key = process.env.PAYSTACK_SECRET_KEY?.trim() || null;
          if (!decryptOk && !key) {
            return {
              ok: false,
              decryptOk: false,
              message: "Stored Paystack secret cannot be decrypted on this host.",
            };
          }
          if (!key) return { ok: false, decryptOk, message: "No secret key configured" };
          const pk =
            creds.publicKey ??
            process.env.PAYSTACK_PUBLIC_KEY ??
            process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ??
            null;
          const pairIssue = paystackKeyPairIssue(key, pk);
          if (pairIssue) return { ok: false, decryptOk, mode: paystackSecretMode(key), message: pairIssue };
          const auth = await authenticatePaystackSecret(key);
          const mode = paystackSecretMode(key);
          const liveCheckoutRefusal =
            mode === "live" ? sanitizeLiveChargeRefusal(livePaymentNetworkRefusal() ?? "") || null : null;
          const refusal = liveCheckoutRefusal || null;
          return {
            ok: auth.ok,
            decryptOk,
            mode,
            liveCheckoutRefusal: refusal,
            message: paystackAuthenticationMessage({
              ok: auth.ok,
              httpStatus: auth.httpStatus,
              mode,
              decryptOk,
              liveCheckoutRefusal: refusal,
            }),
          };
        }
        case "OPENAI": {
          const key = creds.secret ?? process.env.OPENAI_API_KEY;
          if (!key) return { ok: false, message: "No API key configured" };
          const res = await fetch("https://api.openai.com/v1/models", {
            headers: { Authorization: `Bearer ${key}` },
          });
          return res.ok
            ? { ok: true, message: "OpenAI connection verified" }
            : { ok: false, message: `OpenAI returned ${res.status}` };
        }
        case "RESEND": {
          const key = creds.secret ?? process.env.RESEND_API_KEY;
          if (!key) return { ok: false, message: "No API key configured" };
          const res = await fetch("https://api.resend.com/domains", {
            headers: { Authorization: `Bearer ${key}` },
          });
          return res.ok || res.status === 403
            ? { ok: true, message: "Resend API key accepted" }
            : { ok: false, message: `Resend returned ${res.status}` };
        }
        case "WHATSAPP": {
          const token = creds.secret ?? process.env.WHATSAPP_BUSINESS_TOKEN;
          const phoneId =
            creds.publicKey ?? process.env.WHATSAPP_PHONE_NUMBER_ID ?? null;
          if (!token) return { ok: false, message: "No WhatsApp access token" };
          if (!phoneId) {
            return { ok: false, message: "Phone Number ID required (Public Key field)" };
          }
          const res = await fetch(`https://graph.facebook.com/v19.0/${phoneId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          return res.ok
            ? { ok: true, message: "WhatsApp Business connection verified" }
            : { ok: false, message: `WhatsApp Graph API returned ${res.status}` };
        }
        case "SMS": {
          const config = (row.config as Record<string, unknown>) ?? {};
          const endpoint = typeof config.endpoint === "string" ? config.endpoint.trim() : "";
          if (!(creds.secret || envConfiguredForProvider("SMS"))) {
            return { ok: false, message: "No SMS API key configured" };
          }
          if (!endpoint) {
            return {
              ok: false,
              message: "SMS credentials stored. Set config.endpoint to run a live gateway probe.",
            };
          }
          await assertSafeOutboundUrl(endpoint);
          const res = await fetch(endpoint, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(8000),
          });
          return res.ok || res.status === 401 || res.status === 403 || res.status === 405
            ? { ok: true, message: `SMS gateway reached (HTTP ${res.status}). Sending a message is a separate authorized test.` }
            : { ok: false, message: `SMS gateway returned HTTP ${res.status}` };
        }
        case "AWS_S3": {
          const { resolveAwsS3Config, getConfiguredS3Client } = await import("@/lib/uploads/aws-s3");
          const cfg = await resolveAwsS3Config();
          if (!cfg) {
            return {
              ok: false,
              message:
                "AWS S3 incomplete. Need Access Key ID, Secret Access Key, plus region + bucket (env or config JSON).",
            };
          }
          const ready = await getConfiguredS3Client();
          if (!ready) {
            return { ok: false, message: "AWS S3 client could not be created from the current configuration" };
          }
          const { HeadBucketCommand } = await import("@aws-sdk/client-s3");
          await ready.client.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
          return {
            ok: true,
            message: cfg.publicBaseUrl
              ? `S3 bucket reachable (${cfg.bucket} / ${cfg.region}) with CDN`
              : `S3 bucket reachable (${cfg.bucket} / ${cfg.region}). Add CloudFront URL for CDN`,
          };
        }
        case "REDIS": {
          const url = creds.secret ?? process.env.REDIS_URL;
          if (!url) return { ok: false, message: "No Redis URL configured" };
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
            return pong === "PONG"
              ? { ok: true, message: "Redis PING succeeded" }
              : { ok: false, message: `Redis PING returned ${String(pong)}` };
          } finally {
            client.disconnect();
          }
        }
        case "GOOGLE_OAUTH": {
          const secret = creds.secret ?? process.env.GOOGLE_CLIENT_SECRET;
          const clientId = creds.publicKey ?? process.env.GOOGLE_CLIENT_ID;
          if (!secret || !clientId) {
            return { ok: false, message: "Google Client ID and Client Secret required" };
          }
          return {
            ok: false,
            restoreOnFailure: false,
            message:
              "Google Client ID and secret are stored. NextAuth reads Google credentials at process start, so a controlled restart is required. A live OAuth callback is still required before this provider is Connected.",
          };
        }
        default: {
          const config = (row.config as Record<string, unknown>) ?? {};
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
              return res.ok || res.status === 401 || res.status === 403
                ? {
                    ok: true,
                    message: `Reached ${endpoint} (HTTP ${res.status}). This is a connectivity probe only; Celeventic does not treat an arbitrary URL as a supported adapter.`,
                  }
                : { ok: false, message: `Endpoint returned HTTP ${res.status}` };
            } catch (e) {
              return {
                ok: false,
                message: e instanceof Error ? e.message : "Could not reach custom endpoint",
              };
            }
          }
          if (creds.secret || creds.publicKey || envConfiguredForProvider(row.provider)) {
            return {
              ok: false,
              message: `${row.label ?? row.provider} credentials stored. Add config.endpoint to run a live connectivity test. An arbitrary URL does not make an unknown provider compatible.`,
            };
          }
          return {
            ok: false,
            message: `Configure a secret key or set env vars: ${catalog?.envKeys?.join(", ") ?? "N/A"}`,
          };
        }
      }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : "Connection test failed" };
    }
  }
}

export const integrationService = new IntegrationService();
