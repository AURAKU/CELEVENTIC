# Assignment 18 Addendum A — administrative action acceptance matrix

**Captured:** 2026-12-23T11:42Z  
**Browser admin session:** **NOT VERIFIED** — no founder admin password used  
**Live www mutation:** **not performed**

| # | Requirement | Result | Evidence |
|---|---|---|---|
| 1 | Admin can add a configuration | **IMPLEMENTED — VERIFICATION PENDING** | POST `/api/admin/integrations` exists; authorized browser not run |
| 2 | Required fields validated | **PARTIAL** | Zod on APIs; Paystack key-shape checks; SSRF URL checks added in source |
| 3 | Valid credentials saved securely | **PARTIAL** | AES-256-GCM `encrypt()`; live production **ENCRYPTION_KEY missing** |
| 4 | Invalid credentials rejected safely | **PARTIAL** | Connect now restores previous snapshot when a live probe fails |
| 5 | Connection test performs genuine provider request | **PARTIAL** | Paystack/OpenAI/Resend/WhatsApp already live; Redis PING, S3 HeadBucket, SMS endpoint GET added in source. Google remains restart + OAuth callback |
| 6 | Configuration persists | **IMPLEMENTED — VERIFICATION PENDING** | `api_settings` upsert; no authorized refresh test this pass |
| 7 | Product consumes configured provider | **PARTIAL** | Payments/comms/S3/OpenAI registry. Google/Redis boot env remains |
| 8 | Persist after refresh/restart | **NOT VERIFIED** | Requires authorized admin + process restart on non-prod |
| 9 | Existing configurations editable | **IMPLEMENTED — VERIFICATION PENDING** | PATCH by id |
| 10 | Credentials rotatable | **PARTIAL** | Write-only secret field; rotation audit is generic UPDATE |
| 11 | Enable / disable | **PARTIAL** | Source now makes disable win over env; running preview/www still old bytecode |
| 12 | Compatible providers switchable | **PARTIAL** | Defaults for email/SMS/WhatsApp; payments locked to Paystack |
| 13 | Failed changes preserve previous working config | **IMPLEMENTED — VERIFICATION PENDING** | Connect restore on failed live probe |
| 14 | Historical records intact | **VERIFIED** read-only | Live DB not written; custom delete does not cascade business tables |
| 15 | Unauthorized users blocked | **VERIFIED** | Preview and www `GET /api/admin/integrations` → **403** |
| 16 | Secrets absent from browser responses | **PARTIAL** | List returns `hasSecret`, not ciphertext. `publicKey` is returned (Paystack public / AWS access key id). Authorized payload not re-captured this pass |
| 17 | Concurrent admin changes | **NOT IMPLEMENTED** | No version/concurrency token on `api_settings` |
| 18 | Webhooks verified and idempotent | **PARTIAL** | Paystack/Stripe signature checks exist on payment webhook route; not re-proven live |
| 19 | Provider outage controlled failure | **PARTIAL** | Communications throw provider errors; RSVP email soft-catch tested in unit suite |
| 20 | Audit history | **PARTIAL** | `createAuditLog` on create/update/delete/test/defaults. No dedicated restore UI |

## Control-center features still missing

Draft → Approve lifecycle, primary/fallback beyond four defaults, usage/latency dashboards, quota alerts, step-up authentication, sandbox vs live credential isolation as separate records, paginated server-side history, and product/tenant routing: **NOT IMPLEMENTED**.

## Browser

| Check | Result |
|---|---|
| Unauthenticated `/admin/integrations` www | 307 → `/auth/login` |
| Unauthenticated API preview and www | 403 |
| Authorized admin UI EN/FR/zh | **NOT VERIFIED** |
| Mobile/tablet | **NOT VERIFIED** |
