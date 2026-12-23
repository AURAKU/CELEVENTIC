# Assignment 18 Addendum A — provider capability and dependency matrix

**Captured:** 2026-12-23T11:42Z

| Provider | Auth method | Capabilities | Depends on | Failover | Product consumers |
|---|---|---|---|---|---|
| PAYSTACK | Secret + public key; webhook HMAC | Card, MoMo, bank, refunds/webhooks | `ENCRYPTION_KEY` or env secret; webhook URL | **No automatic financial failover** | CelePay, gifts, tickets, shop |
| STRIPE | Secret + webhook secret | Alipay, WeChat Pay | Stripe merchant approval | None | Checkout methods |
| RESEND | API key | Transactional email | From-domain config | Platform default email only; no second live adapter | Invitations, receipts, reminders |
| SMS | API key + endpoint | Gateway send | Safe public HTTPS endpoint | Platform default SMS | Invitations, reminders |
| WHATSAPP | Token + phone number id | Template/session messages | Meta approval | Platform default WhatsApp | Guest messaging |
| OPENAI | API key | Planner, invitation copy, Guide assistant | Registry enable + secret | Falls back to retrieval/templates, not another AI vendor | CelePocket-adjacent, Invitation Studio, Guide |
| AWS_S3 | Access key pair + bucket/region | Object storage, optional CloudFront | Bucket policy / CDN | Local disk fallback when S3 unresolved | Media, invitations, Memory Vault |
| GOOGLE_OAUTH | Client id/secret | Organizer Google sign-in | Restart after credential change | Email/password remains | Auth |
| REDIS | URL | Cache, rate limit | Reachable Redis | In-memory/local limits where coded | Auth limits, queues |
| CUSTOM_* | API key / URL | Connectivity probe only | Approved adapter for real product use | None | None until adapter exists |

## Payment / identity / security switching rules

- New checkouts may use the platform default payment provider only when that provider is enabled **and** credentialed.
- Historical payments stay bound to the originating provider. This pass does **not** retry an uncertain charge through another provider.
- Disabling Paystack stops new Paystack enablement checks; it does not rewrite journals.

## Infrastructure restart requirements

| Setting | Restart required? |
|---|---|
| Admin Paystack / Resend / SMS / WhatsApp / OpenAI / S3 secrets | No for request-path consumers that call `getProviderCredentials` |
| Google OAuth client id/secret | **Yes** — NextAuth providers built at boot |
| Redis URL used by process-wide client | **Yes** |
| `ENCRYPTION_KEY` | **Yes** — required to decrypt stored secrets |
| Worker cwd / env | **Yes** at Gate B |

## Products named in Addendum A §12

Product-specific routing beyond payments/email/SMS/WhatsApp defaults is **NOT IMPLEMENTED**. Platform defaults live in `admin_settings.platform.defaultProviders`. Tenant overrides are **NOT IMPLEMENTED**.
