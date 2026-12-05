# AWS-0 & MOB-0 — Infrastructure Inventory and Mobile Architecture Report

**Status:** DISCOVERY & ARCHITECTURE ONLY — **awaiting operator approval**  
**Date:** 5 December 2026  
**Branch:** `feature/celeventic-unified-ecosystem` @ `e23a7759`  
**Authority:** Celeventic Global Infrastructure and Mobile Transformation directive  
**Non-actions in this phase:** No AWS provisioning, no DNS changes, no production migration, no main merge, no Phase 10.3 implementation, no Cursor DB mutation, no paid subscriptions.

---

## Executive summary

Celeventic today is a **Hostinger VPS + SQLite + PM2** web platform with an **isolated PostgreSQL 16 CeleWallet sandbox ledger**, optional **S3/CloudFront media**, and **Redis-backed high-risk rate limiting**. Local MacBook storage (~7 GiB free; Cursor DB ~102 GiB) blocks Phase 10.2G regression completion.

This report authorizes **planning only** for:

1. **AWS Infrastructure Transformation** (dev → staging → production).  
2. **Native Mobile Application Transformation** (React Native + Expo preferred).

Hostinger remains live until AWS production acceptance. CeleWallet remains the single authoritative ledger. One CeleID / one customer account across web, mobile, desktop, and admin.

---

## 1. Current infrastructure inventory (AWS-0 discovery)

Evidence sources: repository deploy scripts, ops docs, Prisma schemas, `.env.example`, `ecosystem.config.js`. **No live VPS SSH and no secrets are reproduced here.**

### 1.1 Hostinger production (as documented)

| Item | Evidence |
|---|---|
| Public site | `https://www.celeventic.com` |
| App directory | `/var/www/CELEVENTIC` |
| Process manager | PM2 — `celeventic` (Next.js, fork, **1 instance**, PORT **3001**), `celeventic-video-worker` |
| Deploy | `scripts/deploy-vps.sh`, `scripts/deploy-production-sqlite.sh` (ff-only `main`, SQLite backup, `.next` rollback trap) |
| Health | `http://127.0.0.1:3001/api/health`, public `/api/health` |
| Constraint | **Never** `pm2 restart all` (co-tenant apps on same daemon) |
| Node | Target ≥ 24.15.0 (TransformStream race mitigation) |

### 1.2 Nginx / SSL / static media

| Item | Evidence |
|---|---|
| Reverse proxy | Nginx → `127.0.0.1:3001` (documented; proxy buffer sizing for RSC streaming) |
| Uploads | `docs/ops/nginx-uploads.conf` — `alias /var/www/CELEVENTIC/public/uploads/` with Range support |
| SSL | Terminated at Nginx on VPS (cert details not inspected in this session) |

### 1.3 Domains / DNS (from configuration examples)

| Domain / origin | Role |
|---|---|
| `celeventic.com` / `www` | Primary app |
| `celeventic.org`, `celeventic.online` | Documented alternate app hosts |
| `media.celeventic.com` | Intended CloudFront / media origin |

**Live DNS registry not pulled in this discovery** — operator must export current records before Route 53 cutover design is finalized.

### 1.4 Application database (product)

| Item | Status |
|---|---|
| Provider | **SQLite** (`prisma/schema.prisma` `provider = "sqlite"`) |
| Production path | `prisma/production.db` (+ WAL/SHM) |
| Models | **263** Prisma models (~8k lines schema) |
| Runtime guards | Single-writer; `CELEVENTIC_WEB_INSTANCES` must stay 1 |
| Migrations | Prisma migrate deploy on VPS; lockfile sqlite |
| Backups | Deploy-time `sqlite3 .backup`; drills `test:recovery`, `test:recovery:populated` |

### 1.5 Financial ledger database (sandbox)

| Item | Status |
|---|---|
| Provider | **PostgreSQL 16** (`prisma/celewallet-pg`) |
| Connection | `CELEWALLET_DATABASE_URL` (local sandbox historically `:55432`) |
| Scope | CeleWallet double-entry; **not** the main product DB |
| Acceptance | Phase 10.2 gate `8c7fe139`; 10.2G lightweight @ `e23a7759` |

### 1.6 Redis

| Item | Status |
|---|---|
| Client | `ioredis` lazyConnect (`src/lib/redis.ts`) |
| Uses | Cache, SSE/realtime fan-out, **high-risk rate limits (fail-closed in production)** |
| Local | Optional; financial PIN/transfer paths require Redis for production-safe RL |

### 1.7 Media & filesystem

| Path | Behavior |
|---|---|
| Local | `public/uploads` / `UPLOAD_DIR`; dual-read with S3 |
| S3-ready | `storeUploadFile` prefers S3 when credentials ready; env defaults `AWS_REGION=eu-west-2`, bucket name example `celeventic-production-media` |
| Video | Multipart S3 pipeline **or** VPS FFmpeg fallback; PM2 video worker drains job queue |
| Private media | Signed ecosystem private-media contracts (must not become public S3 objects) |

### 1.8 Background work

| Worker | Queues / duties |
|---|---|
| `celeventic-video-worker` | `video-process`, inspiration, campaign-send, CeleYou Connect, abandoned multipart cleanup, stalled recovery |
| Persistence | Application job tables (not yet Amazon SQS) |
| Outbox | `EcosystemOutboxEvent` + CeleWallet outbox for durable events |

### 1.9 Auth, sessions, external services (names only)

| Area | Stack |
|---|---|
| Auth | NextAuth / CeleID sessions; `NEXTAUTH_*`; OAuth linking policy hardened |
| Payments (tickets/gifts) | Paystack keys in env schema; Hubtel referenced historically; **live CeleWallet rails OFF** |
| Email | SES contemplated; current transactional path env-driven (no secrets listed) |
| CeleYou Connect | `apps/celeyou-connect/{desktop,agent}` — **`node_modules` removed**; restore via `npm ci` from lockfiles before hardware acceptance |

### 1.10 CI / Git

| Item | Status |
|---|---|
| Workflow | `.github/workflows/ci.yml` present |
| Remote | Documented as incomplete / private GitHub still an ops gap |
| Branch of record | `feature/celeventic-unified-ecosystem` |

### 1.11 Local workstation blockers

| Constraint | Impact |
|---|---|
| ~6–7 GiB free | Blocks G2 regression, large builds, Playwright matrix |
| Cursor `state.vscdb` ~102 GiB | External operator archive only — **do not** prune from agent |
| 8 GB class RAM pressure | Concurrent PG + Redis + Next + browser unreliable |

---

## 2. AWS architecture proposal (incremental)

```
                    ┌──────────────┐
   Users / Mobile ──┤ CloudFront   ├── WAF / Shield Standard
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │     ALB      │
                    └──────┬───────┘
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         ECS Fargate   ECS worker    (future)
         (Next.js API) (jobs/video)
              │            │
      ┌───────┴───┬────────┴───┐
      ▼           ▼            ▼
  RDS Postgres  ElastiCache   S3 (+ KMS)
  (app + later  Redis         public/private
   CW ledger)                 prefixes
      │
  Secrets Manager / IAM / CloudWatch / AWS Backup / ECR
```

**Environments (strictly separated accounts or at least separated VPCs + IAM):**

| Env | Purpose |
|---|---|
| **dev** | Remote engineering, sandbox DBs, experimental flags |
| **staging** | Integration, security, mobile, migration rehearsal |
| **production** | Live customers — cut over only after acceptance |

**Hostinger** stays authoritative for production traffic until AWS-5.

**Provider independence retained** for AI models, maps, PSPs, and messaging where contracts require it (Bedrock/Location optional).

---

## 3. Remote development environment specification (AWS-1 candidate)

### 3.1 Proposed starting shape (not purchasing authorization)

| Spec | Proposal | Rationale |
|---|---|---|
| Compute | EC2 **4 vCPU / 16 GB RAM** (or equivalent) | Next production builds, Playwright, PG concurrency |
| Disk | **150–200 GB** encrypted **gp3** | Node modules, `.next`, artifacts, evidence |
| OS | Ubuntu LTS + Node ≥ 24.15 | Align with TransformStream fix |
| PostgreSQL 16 | Docker or local service **private only** | App migration rehearsal + CeleWallet sandbox |
| Redis | Docker **private only** | Fail-closed RL parity |
| Access | SSM Session Manager or SSH via bastion + key | No public DB/Redis ports |
| IAM | Dedicated least-privilege role; no prod secrets | Budget alerts + optional auto-stop |
| Cost band | Planning **$60–180 / month** | Verify before provision |

### 3.2 Capabilities required

Remote Cursor/SSH, `npm` builds, browser automation, financial concurrency tests, mobile backend API work, workers, benchmarks, Git, isolated sandbox DBs, preservation of Phase 10.2 acceptance evidence via Git + artifact sync.

### 3.3 MacBook role after AWS-1

Workstation for editing, lightweight review, and Cursor UI — **not** the machine of record for heavy builds or G2.

**Note:** AWS-1 does **not** reclaim the 102 GiB Cursor DB on the MacBook; that remains a separate operator archive action.

---

## 4. Region comparison (evaluate before lock)

| Criterion | **eu-west-1 (Ireland)** | **eu-west-2 (London)** | **af-south-1 (Cape Town)** |
|---|---|---|---|
| Latency to Ghana | Often competitive via EU peering — **measure** | Similar to Ireland — **measure** | Geographically closer — **measure** (not guaranteed better) |
| Service breadth | Broadest of the three | Broad; current `.env.example` defaults here | Some services lag / higher prices historically |
| Data protection | GDPR-oriented EU | UK GDPR-aligned | Local residency narrative for Africa |
| Cost | Baseline EU | Often similar/slightly higher | Often premium |
| Continuity with current media config | Easy if already using London S3 | **Default in `.env.example`** | Requires bucket/region migration plan |

**Decision rule:** Pick after **measured Ghana RTT**, feature checklist (RDS, ElastiCache, SES, MediaConvert if used), and 12-month cost model — not distance alone.

**Recommended next measurement:** Operator runs `curl`/mtr style probes from Ghana ISPs to representative endpoints in all three regions; record p50/p95.

---

## 5. Itemized cost estimate (planning allowances — not quotations)

| Stage | Compute | RDS | Redis | S3/CDN/egress | Observability/backup/security | **Planning total / mo** |
|---|---|---|---|---|---|---|
| Remote dev only | $40–120 | $0–40 (small) | $0–15 (self-host Redis on same box preferred initially) | $5–20 | $5–15 | **$60–180** |
| Dev + staging | $80–200 | $40–120 | $15–40 | $15–50 | $20–50 | **$120–350** |
| Initial managed prod | $100–250 | $80–250 | $30–80 | $40–150 | $40–100 | **$250–700** |
| Growing ecosystem | Scales with media, logs, HA | Multi-AZ | Cluster | Egress-dominant | Full | **$700–2,500+** |

**Mandatory vs optional**

- **Mandatory early:** compute, private Postgres, Redis, secrets, backups, basic CloudWatch, S3 for media migration path.  
- **Optional early:** Bedrock, Location Service, MediaConvert (FFmpeg worker may suffice), multi-AZ HA, WAF advanced rulesets.

**Do not provision without approved spending limits and budget alarms.**

---

## 6. PostgreSQL migration assessment (AWS-3)

### 6.1 Dual-database reality

| Store | Today | Target |
|---|---|---|
| Product app | SQLite `production.db` | RDS PostgreSQL 16 |
| CeleWallet | PG16 sandbox | Same engine family on staging/prod (isolated DB/schema); **never merge ledgers into app tables carelessly** |

### 6.2 Must preserve

Customer identities, auth, public profile URLs, usernames/aliases, digital cards/QR tokens, events, invitations/RSVP, tickets/admission history, event-wallet books, CeleWallet journals/balances, merchants/vendors, templates/assets, audits, privacy/lifecycle records.

### 6.3 Technical risks (SQLite → Postgres)

| Risk | Mitigation |
|---|---|
| SQL dialect / JSON defaults / `JSONB` | Full query audit; Prisma provider switch rehearsal on clones |
| Concurrency semantics | Re-run ticket stampede & gift tests under Postgres |
| Single-writer assumptions | Remove SQLite-only process caps carefully; introduce proper locking |
| Raw SQL / `$queryRaw` | Inventory and rewrite |
| CeleWallet already PG | Keep financial migration path **separate** with reconciliation gates |
| Split-brain during cutover | Freeze writers; single primary; dual-write **forbidden** for financial posts |

### 6.4 Required gates (before any prod migration)

1. Staging restore of anonymized or encrypted production clone.  
2. Row counts + referential integrity.  
3. Checksums / hash samples for critical tables.  
4. Financial reconciliation (event wallets + CeleWallet if present).  
5. Rollback restore drill timed and documented.  
6. **Explicit written authorization** — never silent.

---

## 7. Native mobile architecture (MOB-0)

### 7.1 Recommendation

**React Native + Expo (development builds)** as the shared iOS/Android foundation.

| Why | Why not alternatives yet |
|---|---|
| TypeScript/React alignment with Next.js | Flutter: second language/ecosystem |
| Shared contracts, zod, API clients, tokens | Pure native: 2× cost at this stage |
| Expo modules + custom Swift/Kotlin for NFC/BLE | Capacitor wrap of web: fails “super app” bar |

Compare alternatives only when a capability is blocked (e.g., niche NFC reader modes → native module).

### 7.2 Experience principles

- Premium mobile-first UX; **do not** embed the website in a WebView as the product.  
- Five tabs: **Home · Discover · Scan · Messages · You**.  
- Scan = universal classifier (tickets, invites, cards, pay requests, recovery) — **never** silent debit.  
- Pagination / virtualization everywhere.  
- Biometrics wrap PIN; **server-side** transaction-bound auth remains mandatory.  
- Sandbox financial first; live rails gated.

### 7.3 Capability classification (initial)

| Capability | Class |
|---|---|
| Camera QR, secure storage, biometrics, push, haptics, sharing, deep links | **Target verified** via Expo + native config |
| NFC (CeleYou / payments) | **Unverified until hardware + OS entitlement tests** |
| BLE CeleFind | **Capability-driven; no fabricated tracking** |
| Wallet passes / widgets / background sync | **Unverified / OS-permission gated** |
| Contacts / location / mic | **Permission-gated; least privilege** |

---

## 8. Repository integration strategy

**Preferred evolutionary monorepo layout** (do **not** restructure until migration plan approved):

```
apps/web                 # existing Next.js (current root → gradual move)
apps/mobile              # Expo RN app (new)
apps/celeyou-connect     # existing desktop/agent (already present)
packages/api-client
packages/contracts       # zod / DTO / financial contracts
packages/design-tokens
packages/domain
packages/security
```

**Near-term (MOB-0 → MOB-1):** add `apps/mobile` beside current root **without** moving Next.js until tooling (pnpm/nx/turbo) decision is approved.

**Share:** domain contracts, validation, API types, QR namespace enums, design tokens.  
**Do not share:** DOM-heavy web components as native UI.

**Backend:** one versioned `/api/v2/*` surface; mobile uses same CeleID, ledger, outbox, audit.

---

## 9. Security and threat assessment (condensed)

| Threat | Control direction |
|---|---|
| Public DB/Redis exposure | Private subnets; SG deny-all public; SSM only |
| Secret sprawl | Secrets Manager + KMS; no prod creds on MacBook/dev |
| Financial fraud / recipient substitution | Existing CeleWallet PIN tokens + fail-closed RL |
| Media leakage | Private buckets; signed GET; no ACL-public for messages/docs |
| Migration split-brain | Single writer cutover; job drain freeze |
| Mobile token theft | Keychain/Keystore; short-lived access; device registry/revocation |
| Deep-link abuse | Signed/allowlisted routes; confirm before money actions |
| Supply chain | Lockfiles; ECR scanning; least-privilege CI OIDC |
| Co-tenant Hostinger risk | Retain until AWS acceptance; isolate processes |

Live financial operations remain **disabled** until regulatory + engineering gates pass.

---

## 10. Infrastructure-as-code recommendation

| Option | Pros | Cons |
|---|---|---|
| **Terraform** | Mature multi-cloud patterns; large hiring pool | State mgmt discipline required |
| **AWS CDK (TypeScript)** | Aligns with TS codebase; constructs | AWS-only bias |

**Recommendation:** **Terraform** for long-term multi-account clarity **or** **CDK** if the team wants typed constructs faster — **ADR required before AWS-1 provision**.  
Either way: remote state, plan review, environment workspaces/accounts, no click-ops production.

---

## 11. Migration and rollback plan (outline)

### 11.1 Hostinger → AWS (application)

1. AWS-1 remote dev green (10.2G G2 resumes).  
2. AWS-2 staging: ECS/EC2 + RDS clone path + Redis + S3.  
3. AWS-3 DB rehearsal (row counts, integrity, financial reconcile).  
4. AWS-4 media dual-read → S3 authoritative; URL compatibility.  
5. AWS-4 rehearsal cutover (DNS not switched).  
6. AWS-5 controlled DNS cutover with freeze window.  
7. Parallel run / watch CloudWatch; Hostinger cold standby.  
8. Decommission Hostinger only after sign-off.

### 11.2 Rollback criteria (examples)

- Error budget breach, failed health, reconciliation mismatch, webhook storm, inability to process auth/tickets.  
- Rollback: revert DNS TTL-low records to Hostinger; restore last known SQLite/PG snapshot if data wrote to AWS incorrectly (**prefer freeze over dual-write**).

### 11.3 Financial safety

- CeleWallet **sandbox-only** on new infra until explicit live authorization.  
- Prevent duplicate outbox consumers across Hostinger + AWS.

---

## 12. Updated requirements traceability (program rows)

Canonical matrix files also updated:

- `docs/architecture/PHASE1_REQUIREMENTS_TRACEABILITY_MATRIX.md`  
- `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md`

| ID | Deliverable | Status |
|---|---|---|
| AWS-0 | Infrastructure inventory + architecture report | **COMPLETE — THIS DOCUMENT** |
| AWS-1 | Remote dev env design | **SPEC COMPLETE — PROVISION BLOCKED** |
| AWS-2 | Staging/prod architecture | **SPEC COMPLETE — BUILD BLOCKED** |
| AWS-3 | Postgres migration assessment | **ASSESSMENT COMPLETE — EXECUTION BLOCKED** |
| AWS-4/5 | Media + production cutover | **NOT STARTED** |
| MOB-0 | Native mobile architecture | **COMPLETE — THIS DOCUMENT** |
| MOB-1+ | Design system, CeleID native, store release | **NOT STARTED** |
| 10.2G | Financial acceptance on adequate infra | **PARTIAL — awaiting AWS-1 or storage recovery** |
| 10.3 | CelePay implementation | **LOCKED — spec only** |

---

## 13. Dependency and blocker register

| ID | Blocker | Owner | Severity |
|---|---|---|---|
| B1 | MacBook free space ~7 GiB; Cursor DB ~102 GiB | Operator (external SSD archive) | **P0** |
| B2 | No AWS account spend limit / IaC ADR approved | Operator | **P0** |
| B3 | Live DNS inventory export missing from this session | Operator | **P0** |
| B4 | SQLite→Postgres not rehearsed | Engineering (post AWS-1) | **P0** |
| B5 | CeleYou Connect `node_modules` removed | Engineering before hardware | **P1** |
| B6 | Apple/Google developer accounts not purchased | Operator (approval gated) | **P1** |
| B7 | Private GitHub remote / CI on Celeventic org incomplete | Ops | **P1** |
| B8 | Phase 10.3 implementation unauthorized | Governance | **P1** |
| B9 | Live financial / BoG-PSP rails | Regulatory | **P0 for live money** |
| B10 | Region latency measurements from Ghana not yet recorded | Operator | **P1** |

---

## 14. Phased implementation roadmap (aligned)

| Phase | Workstream | Priority | Depends on |
|---|---|---|---|
| AWS-0 | Inventory + architecture (this report) | P0 | — |
| MOB-0 | Mobile architecture (this report) | P0 | — |
| **Operator** | External SSD Cursor archive **and/or** AWS-1 approval | P0 | Budget |
| AWS-1 | Provision remote dev | P0 | Approval + spend cap |
| 10.2G | Complete G2 on remote/dev with storage | P0 | AWS-1 or local recovery |
| AWS-2 | Staging | P0 | AWS-1 |
| AWS-3 | Postgres migration rehearsals | P0 | AWS-2 |
| MOB-1 | Mobile design system + CeleID | P1 | MOB-0 |
| 10.3 | CelePay (after clearance) | P1 | 10.2G + auth |
| MOB-2 | Wallet/Pay mobile | P1 | 10.3 + MOB-1 |
| AWS-4/5 | Media + Hostinger cutover | P1 | AWS-3 |
| MOB-3/4 | Full ecosystem + TestFlight/Play | P2 | MOB-2 |
| 10.7 / 10.9 | Live rails / pilot | P2 | Regulatory + AWS-5 |

---

## 15. Exact next operator actions

1. **Approve or amend** this AWS-0 / MOB-0 report (especially RN+Expo, Terraform vs CDK, 16 GB remote size, region shortlist).  
2. **Attach ≥150 GiB free external SSD** and archive Cursor `state.vscdb` with verified checksum **or** accept that MacBook remains storage-blocked while AWS-1 proceeds.  
3. **Create/confirm AWS account** with billing alerts; **do not** provision until spend cap written.  
4. **Export live DNS** for `celeventic.com` / `org` / `online` / `media` (screenshot or zone file).  
5. **Confirm** Hostinger VPS size, disk usage, Node version, Redis presence, and whether S3 is already live for media (yes/no without pasting keys).  
6. **Decide** IaC: Terraform **or** CDK.  
7. **Authorize AWS-1** in writing (“provision remote development environment APPROVED”) with monthly cap.  
8. After AWS-1 is up: sync `feature/celeventic-unified-ecosystem`, restore acceptance evidence, run `scripts/phase10_2g-deferred-regression.sh`.  
9. Restore CeleYou Connect via `npm ci` in `apps/celeyou-connect/{desktop,agent}` before hardware work.  
10. **Do not** authorize Phase 10.3 implementation, DNS cutover, or production DB migration yet.

---

## Verdict

| Program | Verdict |
|---|---|
| AWS-0 discovery | **COMPLETE — READY FOR APPROVAL** |
| MOB-0 architecture | **COMPLETE — READY FOR APPROVAL** |
| AWS-1+ provisioning | **BLOCKED — awaiting approval & budget** |
| Production | **Hostinger remains operational** |
| Phase 10.3 code | **NOT AUTHORIZED** |

**Stop point:** Submit this report for approval. No paid resources provisioned in this phase.
