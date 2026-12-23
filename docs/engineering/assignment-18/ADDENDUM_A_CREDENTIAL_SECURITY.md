# Assignment 18 Addendum A — configuration and credential security

**Captured:** 2026-12-23T11:42Z

## Architecture (existing, reused)

```text
Admin UI → requireAdminSession → Zod validation → integrationService
  → AES-256-GCM encrypt(secrets domain) → api_settings.encryptedKey
  → getProviderCredentials / resolveRuntimeCredentials
  → product adapter → optional live test → audit_logs
```

## Controls

| Control | Status |
|---|---|
| Server-side secret handling | **VERIFIED** source — list APIs expose `hasSecret`, not plaintext |
| Encrypted storage | **PARTIAL** — v2 HKDF AES-GCM. Live process **ENCRYPTION_KEY missing**; production encrypt/decrypt fails closed unless migration fallback is explicitly enabled |
| Masked / write-only secret fields | **VERIFIED** UI password inputs; blank keeps current secret |
| Env isolation | **PARTIAL** — preview and production env files currently lack provider secrets |
| RBAC | **PARTIAL** — `requireAdminSession` + live DB role. Distinct finance/security admin roles remain D12B-05 **NOT IMPLEMENTED** |
| Step-up auth for secret changes | **NOT IMPLEMENTED** |
| Audit trail | **PARTIAL** — generic audit rows; secret values not written by connect path |
| Log redaction | **NOT VERIFIED** this pass |
| SSRF protection | **IMPLEMENTED — VERIFICATION PENDING** — `assertSafeOutboundUrl` on save and custom/SMS probes |
| Signed webhooks | **PARTIAL** — Paystack/Stripe payment webhook signatures |
| Replay protection | **PARTIAL** — payment lifecycle idempotency exists in payment services; not re-tested here |
| No shell/SQL/filesystem admin | **VERIFIED** source of integration APIs |

## Precedence

Documented in inventory. Admin disable must not be overridden by leftover environment keys. Google and Redis boot-time settings still need a controlled restart.

## Production credential facts (no secret values)

- Production `.env` contains only database/auth/runtime identity keys.
- Gate A runtime env file contains no provider secrets.
- Production process environment has no Paystack, Resend, OpenAI, Google, AWS, Redis, or `ENCRYPTION_KEY`.
- Live Paystack methods report `connected: false`.
- Preview `.env` has empty Paystack/Stripe/Resend/SMS/WhatsApp/AWS/OpenAI keys; `ENCRYPTION_KEY` and `REDIS_URL` are set.

Missing credentials are **genuine blockers**. They were not replaced with simulated success.
