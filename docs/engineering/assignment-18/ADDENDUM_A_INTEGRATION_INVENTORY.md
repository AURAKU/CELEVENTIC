# Assignment 18 Addendum A — API and integration inventory

**Captured:** 2026-12-23T11:42Z  
**Authoritative admin surface:** `/admin/integrations` (`/admin/api-settings` redirects here)  
**Persistence:** existing `api_settings` table — no parallel integration database  
**Live www:** Release A `c1c5b0f6` / `UmflPCxFWV_iMjl7_kGb_` — **not mutated**  
**Published Release B candidate:** `a191961f` — **does not yet contain this Addendum A repair set**

This inventory records actual implementation. A catalog row or admin form is not a live provider.

## Status vocabulary (Addendum A §15)

Configured · Connected · Sandbox verified · Production verified · Degraded · Disabled · Credentials missing · Adapter development required · External approval required

## Catalog providers (runtime adapters exist)

| Provider | Category | Adapter | Admin CRUD | Live test | Runtime consumer | Live www 11:42Z | Preview :3000 |
|---|---|---|---|---|---|---|---|
| PAYSTACK | payments | Yes — `payment.service` | Yes | Live Paystack `/bank` | Checkout, gifts, tickets | **Credentials missing.** DB enabled, no encrypted secret, process env has no Paystack keys. `publicKey` stores a foreign URL host `sparkanddriveautos.com`, not a `pk_` key. Last test **failed** 2026-12-09. `/api/payments/methods` reports Paystack **connected: false** | **Credentials missing** (empty env keys; methods connected false) |
| STRIPE | payments | Yes — Alipay/WeChat path | Yes | Format + secret presence; no live Stripe account probe in this pass | `/api/payments/methods` | **Disabled / credentials missing** | **Disabled / credentials missing** |
| RESEND | communications | Yes — `communication.service` | Yes | Live Resend `/domains` | Invitations, receipts | **Disabled / credentials missing** | **Credentials missing** |
| SMS | communications | Partial — generic HTTP gateway | Yes | Live GET of `config.endpoint` after SSRF check; does not send a message | Invitation SMS | **Disabled / credentials missing** | **Credentials missing** |
| WHATSAPP | communications | Yes — Meta Graph | Yes | Live Graph phone-id GET | Guest WhatsApp | **Disabled / credentials missing** | **Credentials missing** |
| OPENAI | ai | Yes — planner, invitation creator, Guide assistant now resolve via registry | Yes | Live OpenAI `/v1/models` | CelePocket-adjacent AI | **Disabled / credentials missing** | **Credentials missing** |
| AWS_S3 | storage | Yes — `aws-s3.ts` | Yes | HeadBucket after this repair (source only; not live-tested) | Media uploads | DB **enabled**, **no stored secret**, process env **no AWS keys**. Live uses local `UPLOAD_DIR` | Local disk (`MEDIA_STORAGE_PROVIDER=s3` but AWS keys empty) |
| GOOGLE_OAUTH | auth | Partial — NextAuth still reads env at process start; sign-in now blocked when registry says disabled | Yes | Credential presence is **not** treated as Connected | `/auth/login` Google | **Credentials missing.** Journal previously showed `client_id is required` | **Credentials missing** |
| REDIS | infrastructure | Partial — process client still boots from `REDIS_URL`; admin test now PINGs | Yes | Redis `PING` | Cache / rate limits | Process env **REDIS_URL missing** | `REDIS_URL` set; integration DB REDIS enabled |

## Retired / leftover production rows (not in current catalog)

These remain in live `api_settings` and are hidden or force-disabled by `retireDeprecatedProviders()` on catalog seed. They were **not** deleted.

| Provider | Live DB | Disposition |
|---|---|---|
| FLUTTERWAVE, HUBTEL | disabled | Retired payment adapters still present in `payment.service` for historical records |
| ANTHROPIC, GOOGLE_MAPS, SENTRY, POSTHOG, PUSHER, LARAVEL_API | disabled | Retired from product catalog; `.env.example` still lists some leftover keys |
| CLOUDINARY | **enabled**, no secret | Legacy row. No Cloudinary adapter in current `src/`. Treat as **obsolete / unused** until founder archives |

## Addendum categories with no dedicated adapter

| Category | Status | Notes |
|---|---|---|
| Mobile Money / banking / settlement beyond Paystack | **PARTIAL** | Paystack covers MoMo/bank in GHS when credentials exist. No separate settlement-provider admin |
| Push notifications | **NOT IMPLEMENTED** | PUSHER retired |
| Translation / transcription / speech | **NOT IMPLEMENTED** as admin-managed providers | CeleMe transcription stays off |
| Cloud CDN besides CloudFront URL on AWS_S3 | **PARTIAL** | CloudFront is config on S3, not a separate provider |
| Image / video / audio processing | **PARTIAL** | FFmpeg / optional MediaConvert remain env/process settings |
| QR / NFC / admission hardware | **Adapter development required** for third-party devices | First-party QR remains in-product |
| Palm / biometric vendors | **External approval required** | CelePalm matching is not live |
| Maps / geolocation | **Adapter development required** | GOOGLE_MAPS retired; venue maps are embed/static |
| Marketplace external commerce | **NOT IMPLEMENTED** as outbound provider hub | In-product commerce only |
| Analytics / monitoring | **NOT IMPLEMENTED** in hub | SENTRY/POSTHOG retired; leftover `.env.example` keys |
| Search / indexing | **NOT IMPLEMENTED** | |
| Malware scanning | **PARTIAL** | ClamAV via `CLAMD_SOCKET` env, not Admin hub |
| Fraud detection | **PARTIAL** | In-product payment checks; no external fraud SaaS admin |
| Background jobs / queues | **PARTIAL** | Worker processes; not provider-catalog managed |
| Partner / custom APIs | **PARTIAL** | `CUSTOM_*` rows store secrets and may probe a URL. Arbitrary URL ≠ supported adapter |
| Webhooks / automation | **PARTIAL** | Paystack/Stripe inbound signatures exist. Admin webhook URL field is not a full signing-secret manager |

## Duplicate / disconnected management

| Surface | Finding | Status |
|---|---|---|
| `/admin/integrations` | Authoritative hub | **PARTIAL** — CRUD, defaults, test, encrypt |
| `/admin/api-settings` | Redirects to integrations | **VERIFIED** source |
| `/api/admin/api-settings` | Legacy toggle API still calls same `integrationService` | Shortcut preserved |
| Settings hub `/api/settings/integrations` | Read-only status for admins | Convenience, same runtime |
| `.env` / systemd | Live production currently has **no** provider secrets in process env | **BLOCKED** for live provider use |
| D12B-01 configuration engine | Still **NOT IMPLEMENTED** | Draft/publish/version/rollback engine absent |

## Configuration precedence (after this repair, source only)

1. If an Admin `api_settings` row exists, **enable/disable is authoritative**.
2. Stored encrypted secret wins; environment fills gaps only while enabled.
3. If no row exists, environment bootstrap remains so older deploys keep working.
4. Google OAuth client id/secret still require a **controlled process restart** because NextAuth provider objects are created at boot.
5. Redis client used by the running process still binds `REDIS_URL` at boot.

## Hardcoded / env-only leftovers

- NextAuth Google provider construction: env at boot.
- `src/lib/redis.ts`: `REDIS_URL` at boot.
- MediaConvert / FFmpeg / ClamAV: env.
- `.env.example` still documents retired Maps/Sentry/PostHog/Pusher/Laravel keys.
- Live PAYSTACK `publicKey` is not a Paystack public key.

## Candidate vs workspace

Before this pass, the six core integration files **matched** `/tmp/a17-rc-worktree` at `a191961f`. After this pass, the dirty integration workspace contains Addendum A repairs that are **not** on the published candidate. Gate B must not treat `a191961f` as the final Addendum A candidate.
