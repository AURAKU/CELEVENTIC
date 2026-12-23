# Assignment 18 Addendum A — verification, migration, recovery

**Captured:** 2026-12-23T11:42Z  
**Gate B:** **CLOSED**  
**Live production acceptance:** **NOT APPLICABLE** — deploy not authorized

## Backend tests (workspace source)

| Suite | Result |
|---|---|
| `npm run test:integrations` | **19/19 pass** (includes new precedence + SSRF tests) |
| `locale-catalog.test.ts` | **4/4 pass** after EN/FR/zh hub strings |
| `guide-assistant.test.ts` | **10/10 pass** after OpenAI registry lookup |

## Database / migration

| Item | Result |
|---|---|
| New Prisma migration | **None** — reused `api_settings` |
| Live schema | **42** — unchanged |
| Isolated 42→61 rehearsal | **Not repeated** — Addendum A added no schema |
| Live `api_settings` census | 18 rows; Paystack last test failed 2026-12-09; Cloudinary leftover enabled |

## Connection verification

| Probe | Result |
|---|---|
| Live Paystack methods | `connected: false` |
| Preview Paystack methods | `connected: false` |
| Live/preview admin integrations API without session | 403 |
| Sandbox Paystack/Resend/OpenAI live calls | **NOT RUN** — no sandbox secrets in env |
| Redis PING / S3 HeadBucket | Implemented in source; **NOT VERIFIED** against live providers |

## Failure recovery

| Case | Result |
|---|---|
| Failed quick-connect live probe | Source restores previous `api_settings` snapshot |
| Admin disable vs env | Source precedence tests pass |
| App rollback after Gate B migrate | Unchanged A17 warning |
| Live credential restore | **NOT APPLICABLE** — no live secret write |

## Remaining external requirements

1. Founder-supplied Paystack sandbox and, separately, live keys — stored through Admin, not committed.
2. `ENCRYPTION_KEY` on production before Admin-stored secrets can decrypt.
3. Resend, SMS gateway, WhatsApp, OpenAI, Google OAuth, optional AWS — each requires real credentials and, where relevant, vendor approval.
4. Google authorized redirect URIs and process restart.
5. Do not paste secrets into chat, git, or Guide.

## Exact identities

| Surface | Commit | BUILD_ID | Artifact |
|---|---|---|---|
| Live www | `c1c5b0f6` | `UmflPCxFWV_iMjl7_kGb_` | Gate A runtime |
| Preview | `c1e88f98` | `nJPaPoDUN1DI9keYa-RsZ` | running preview |
| Published RC | `a191961f` | `YYEdFxSit4ujyiLVVq87-` | `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` |
| This Addendum A workspace | `5cbb9bc3` on `integration/post-hetzner-migration` (local; not a Release B candidate BUILD) | **no new candidate BUILD** | **not packaged** |

## Live production acceptance report

**NOT PRODUCED.** Gate B remains closed. After explicit authorization of a **new** CI-green candidate that includes Addendum A repairs, verify `/admin/integrations` on www with non-destructive tests first. Live payment activation needs a separate founder authorization.
