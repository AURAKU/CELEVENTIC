# Celeventic AWS-0 & MOB-0 — Consolidated Architecture Report

**Status:** ARCHITECTURE COMPLETE — **awaiting operator approval gate**  
**Date:** 5 December 2026  
**Branch:** `feature/celeventic-unified-ecosystem`  
**Baseline commits preserved:** Phase 10.2 gate `8c7fe139` · 10.2G lightweight `e23a7759` · prior AWS-0/MOB-0 draft `4ad22230`  
**Authority:** Global Infrastructure and Mobile Transformation directives  

### Hard stops (this phase)

- No Cursor database analysis, prune, vacuum, or delete.  
- No unnecessary local builds or resource-intensive investigations.  
- No paid AWS provisioning.  
- No production / DNS / customer-data changes.  
- No Phase 10.3 CelePay implementation.  
- No App Store / Play purchases or publishes.  
- Preserve all source, accounts, URLs, cards, QR, financial records, acceptance evidence.

---

## 0. Executive summary

Celeventic is evolving from a **Hostinger-hosted, SQLite-backed web platform** into an **AWS-powered, mobile-first ecosystem** with native iOS/Android apps sharing one CeleID, one API surface, and one CeleWallet ledger.

| Program | Outcome of this report |
|---|---|
| **AWS-0** | Full inventory, remote-dev design (priority), env isolation, IaC, CI/CD, DR, security/cost, Hostinger→AWS plan |
| **MOB-0** | Native RN+Expo architecture (not WebView), CeleID, device caps, product integrations, store release engineering |
| **Immediate priority** | Dedicated **AWS development environment** so Phase **10.2G G2** completes off the MacBook |

**MacBook role:** lightweight editing workstation.  
**Hostinger role:** remains live production until AWS-5 acceptance.  
**Cursor on MacBook:** storage recovery is a separate operator SSD-archive action; AWS-1 does not reclaim Cursor’s ~102 GiB DB.

---

# Part A — AWS-0 Infrastructure Transformation

## A1. Existing Hostinger infrastructure inventory

Evidence: deploy scripts, ops docs, Prisma, `ecosystem.config.js`, `.env.example`. **No live SSH; no secrets.**

### A1.1 Runtime topology

```
Internet → Nginx (TLS) → 127.0.0.1:3001 (PM2: celeventic / Next.js, fork ×1)
                      ↘ static /uploads alias → /var/www/CELEVENTIC/public/uploads/
PM2: celeventic-video-worker → drains BackgroundJob queues (FFmpeg / S3 video pipeline)
```

| Component | Detail |
|---|---|
| Public URL | `https://www.celeventic.com` |
| App root | `/var/www/CELEVENTIC` |
| Node | Target ≥ 24.15.0 (TransformStream race mitigation) |
| Process policy | **Never** `pm2 restart all` (co-tenant PM2 daemon) |
| Deploy | `scripts/deploy-vps.sh` / `deploy-production-sqlite.sh` — ff-only `main`, SQLite `.backup`, `.next` rollback on ERR |
| Health | Local `:3001/api/health` + public `/api/health` |

### A1.2 Data stores

| Store | Technology | Path / env | Notes |
|---|---|---|---|
| Product DB | **SQLite** | `prisma/production.db` (+ WAL/SHM) | 263 models; single-writer mandatory |
| CeleWallet | **PostgreSQL 16** | `CELEWALLET_DATABASE_URL` | Isolated ledger; sandbox accepted |
| Redis | Optional/`REDIS_URL` | Cache, SSE, **high-risk RL fail-closed** | Required for safe financial RL in prod |
| Job queue | App DB tables | Video + Connect + campaigns | Worker is separate process |
| Outbox | `EcosystemOutboxEvent` + CW outbox | Durable events | Idempotent consumers |

### A1.3 Media

| Mode | Behavior |
|---|---|
| Local | Nginx serves `/uploads/` with Range |
| S3-ready | `storeUploadFile` prefers S3 when configured; example region `eu-west-2`, CDN `media.celeventic.com` |
| Video | Multipart S3 **or** VPS FFmpeg fallback via worker |

### A1.4 Auth & integrations (names only)

NextAuth / CeleID; Paystack (and historical Hubtel) for event commerce; live CeleWallet rails **OFF**; CeleYou Connect desktop/agent under `apps/celeyou-connect` (**restore `node_modules` from lockfiles before hardware acceptance**).

### A1.5 Domains (documented)

`celeventic.com` / `www`, `celeventic.org`, `celeventic.online`, `media.celeventic.com`. **Operator must export live DNS before Route 53 design finalization.**

### A1.6 Gaps vs target

No true staging env; CI not proven on Celeventic remote; SQLite blocks horizontal scale; MacBook cannot finish 10.2G G2; media may still be filesystem-primary on VPS.

---

## A2. AWS remote development environment (AWS-1) — **PRIORITY**

Purpose: finish Phase 10.2G regression, Next production builds, Playwright, PG concurrency, Redis fail-closed matrix, mobile API work — **without** MacBook disk/RAM.

### A2.1 Proposed starting specification (not purchasing authorization)

| Resource | Proposal |
|---|---|
| Compute | EC2 (or equivalent) **4 vCPU · 16 GB RAM** |
| Storage | **150–200 GB** encrypted **gp3** |
| OS | Ubuntu LTS |
| Runtime | Node ≥ 24.15, Git, Docker |
| PostgreSQL 16 | Container or local service — **private** |
| Redis | Container — **private** |
| Swap | Modest (4–8 GB) as safety net only |
| Backups | EBS snapshots + Git remotes for code/evidence |
| Planning cost | **$60–180 / month** |

### A2.2 Installed workloads

- Clone `feature/celeventic-unified-ecosystem`  
- Main app SQLite **or** early Postgres clone for migration experiments (separate volumes)  
- CeleWallet PG16 sandbox + Redis  
- Run `scripts/phase10_2g-deferred-regression.sh` (≥30 GiB free gate satisfied on this host)  
- Optional headless Chrome for Playwright  
- Preserve `docs/acceptance-evidence/phase10_2/**`

### A2.3 Network & identity (mandatory)

| Control | Requirement |
|---|---|
| SSH / access | Prefer **AWS Systems Manager Session Manager**; if SSH, key-only + security group from operator IP |
| Public ports | **None** for Postgres/Redis; app bind localhost or private SG |
| IAM | Dedicated role; **no production secrets**; Secrets Manager for env stubs |
| Encryption | EBS encrypted; disk LUKS optional |
| Cost | Budget alarm + optional auto-stop schedule (nights/weekends) |
| Separation | Dev account or at least isolated VPC/subnet from staging/prod |

### A2.4 Acceptance criteria (AWS-1)

1. SSH/SSM login works with MFA-backed IAM user/role.  
2. `npm ci` + `npm run build` completes without ENOSPC.  
3. PG16 CeleWallet 30/30 + GHS100 demo + fail-closed Redis tests pass.  
4. Playwright profile/login checks runnable.  
5. No production credentials present on instance.  
6. Monthly spend within approved cap.

---

## A3. Secure Cursor Remote SSH development workflow

### A3.1 Target workflow

```
MacBook (Cursor UI) --SSH/SSM tunnel--> AWS Dev EC2 (code, builds, DBs, browsers)
         │
         └── Git push/pull only; large artifacts stay on EC2
```

### A3.2 Setup outline (post-approval)

1. Provision AWS-1 with SSM or SSH key in `~/.ssh/`.  
2. Cursor: **Remote - SSH** → `Host celeventic-aws-dev` in SSH config (`ProxyCommand` to SSM if used).  
3. Open remote folder `/home/<user>/CELEVENTIC`.  
4. Use remote Node/npm; **do not** sync `node_modules` or `.next` to MacBook.  
5. Forward only needed ports locally (e.g. `3000`) via SSH — never expose PG/Redis.  
6. Git credentials: SSH deploy key or HTTPS credential helper **scoped to repo**; no prod `.env`.  
7. Optional: separate Cursor remote workspace so MacBook Cursor DB growth slows (still archive local DB separately).

### A3.3 Security rules

- Disable password SSH; deny root login.  
- Fail2ban or SG allowlist.  
- Rotate host keys/IAM access keys on schedule.  
- Never mount production RDS into Cursor remote.  
- Magit/large search indexes stay on remote disk.

---

## A4. AWS region and service comparison

### A4.1 Regions under evaluation

| Region | Strengths | Risks |
|---|---|---|
| **eu-west-1 (Ireland)** | Broadest service catalog; strong EU peering | Not “Africa local” politically |
| **eu-west-2 (London)** | Matches current `.env.example` media default | UK-specific residency; measure vs Ireland |
| **af-south-1 (Cape Town)** | African residency narrative; possible latency win | Higher cost; some service gaps historically |

**Decision rule:** Ghana **measured** RTT p50/p95 + feature checklist (RDS, ElastiCache, SES, ECR, MediaConvert if needed) + 12-month cost — **not distance alone**.

### A4.2 Core services map

| Service | Role | Env priority |
|---|---|---|
| Route 53 | DNS | Staging/prod |
| CloudFront + WAF + Shield Standard | Edge + baseline DDoS | Staging/prod |
| ALB | HTTP routing | Staging/prod |
| ECS Fargate (+ ECR) | App + worker containers | Staging/prod (dev may stay EC2) |
| RDS PostgreSQL 16 | Product DB (post-migration) + CW DB | All (dev can be self-hosted initially) |
| ElastiCache Redis | RL, cache, pub/sub | Staging/prod (Docker on AWS-1) |
| S3 + KMS | Media public/private | All |
| SQS + EventBridge | Jobs / schedules (evolve from DB queues) | Staging+ |
| Secrets Manager | Credentials | All |
| CloudWatch + AWS Backup | Logs, metrics, restore | All |
| SES | Transactional email | Approval-gated |
| Location / Bedrock | CeleFind / CelePocket optional | Optional |

Retain independence for PSPs, AI vendors, and maps where contracts require.

---

## A5. Itemized infrastructure costs (planning — not quotations)

| Stage | Compute | Database | Redis | Storage/CDN/egress | Observability/security/backup | **Monthly band** |
|---|---|---|---|---|---|---|
| **AWS-1 remote dev** | $40–120 | $0–40 | $0–15 (on-box) | $5–20 | $5–15 | **$60–180** |
| Dev + staging | $80–200 | $40–120 | $15–40 | $15–50 | $20–50 | **$120–350** |
| Initial managed prod | $100–250 | $80–250 | $30–80 | $40–150 | $40–100 | **$250–700** |
| Growth | Scales | Multi-AZ | Cluster | Egress-heavy | Full | **$700–2,500+** |

**Mandatory early:** encrypted compute, private Postgres, Redis, Secrets Manager, backups, basic alarms, S3 path.  
**Defer:** Bedrock, Location, MediaConvert (FFmpeg worker OK), multi-AZ until traffic warrants.

**Governance:** written spend cap + budget alarms **before** any provision.

---

## A6. PostgreSQL migration strategy (AWS-3)

### A6.1 Dual-track

| Track | Source | Target |
|---|---|---|
| Product | SQLite `production.db` | RDS PostgreSQL 16 |
| CeleWallet | Existing PG16 sandbox schema | Staging/prod CW database (**separate** from app DB) |

### A6.2 Preserve (non-negotiable)

Identities, auth, public `/u/*` URLs, usernames/aliases, digital cards & QR tokens, events, invitations/RSVP, tickets & admission history, event-wallet books, CeleWallet journals/balances, merchants/vendors, templates/assets, audits, privacy/lifecycle.

### A6.3 Method

1. Inventory all Prisma models, raw SQL, transactions, SQLite-only pragmas.  
2. Provider switch rehearsal on **encrypted clone** in AWS-1/staging — never on live.  
3. Automate ETL or Prisma migrate path with dry-run reports.  
4. Verify: row counts, FK integrity, sampled checksums, ticket concurrency suite, gift/ledger checks, CW reconciliation.  
5. Timed rollback restore drill.  
6. Production cutover only with **explicit written authorization**.

### A6.4 Risks

Dialect/JSON defaults; concurrency differences vs SQLite single-writer; in-process ticket gates insufficient under multi-instance ECS — replace with DB-safe locking before scaling writers.

**Acceptance:** staging parity report signed; zero silent discards; financial reconcile = true.

---

## A7. Media and asset migration strategy (AWS-4)

### A7.1 Classification

| Class | Examples | Storage |
|---|---|---|
| Public | Invitation images, template previews, marketing | S3 public prefix or CloudFront OAC |
| Private | Messages, financial docs, personal media | S3 private + KMS + signed URLs |
| Derived | Thumbnails, transcodes | Lifecycle + versioning |

### A7.2 Migration steps

1. Inventory VPS `public/uploads` (+ any existing S3).  
2. Dual-read already supported in `file-storage.ts` — extend to dual-write during transition.  
3. Batch sync with checksums; multipart for video.  
4. Preserve `/uploads/...` URLs via CloudFront behaviors or app redirects.  
5. Keep crop/resize/preview workflows; move processing to worker on ECS.  
6. Lifecycle: abort abandoned multipart; transition infrequent media to IA/Glacier per policy.  
7. Tenant/ownership checks on every signed URL.

**Forbidden:** public ACL for private messages, KYC, or financial documents.

**Acceptance:** spot checksum match; Range/video playback; private asset denied without auth.

---

## A8. Development, staging, production isolation

| Control | Dev | Staging | Production |
|---|---|---|---|
| AWS account / VPC | Isolated | Isolated | Isolated |
| Data | Synthetic / anonymized | Scrubbed prod clone | Live |
| Secrets | Dev-only | Staging-only | Prod-only (no human laptop) |
| Financial | Sandbox CW only | Sandbox + rehearsal | Live rails **gated** |
| Deploy rights | Engineers | Release managers | Break-glass dual control |
| DNS | `dev.*` optional | `staging.*` | Apex/`www` |
| Blast radius | Destroyable | Resettable | Change-controlled |

No shared Redis/Postgres endpoints across envs. No prod IAM keys on AWS-1.

---

## A9. Infrastructure as code

| Option | Recommendation use |
|---|---|
| **Terraform** | Preferred for multi-account clarity + portable state |
| **AWS CDK (TypeScript)** | Acceptable if team optimizes for TS constructs |

**ADR required before AWS-1** picks one. Requirements either way: remote state locking, plan review PR, workspaces/accounts per env, no click-ops production, `terraform plan` / `cdk diff` in CI.

Bootstrap order: org/account → network → IAM → AWS-1 EC2 → later ECS/RDS modules.

---

## A10. Automated deployment pipelines

### A10.1 Target CI/CD (GitHub Actions + OIDC → AWS)

| Pipeline | Trigger | Actions |
|---|---|---|
| PR CI | Pull request | lint, typecheck, unit/integrity suites (scoped), build |
| Dev deploy | Push to develop / manual | Deploy to AWS-1 or ECS-dev |
| Staging | Tag `staging-*` | Migrate (staging DB), ECS rollout, smoke |
| Production | Manual approval gate | Blue/green or canary; health gates; auto-rollback |

### A10.2 Rules

- OIDC — **no** long-lived AWS keys in GitHub.  
- Separate roles per env.  
- Never deploy SQLite multi-writer.  
- Image scan on ECR.  
- Mobile: EAS Build separate pipeline (see MOB-0).  
- Hostinger scripts remain until AWS-5; do not dual-fire workers.

### A10.3 Acceptance

Green CI on Celeventic remote; staging deploy reproducible from clean checkout; production requires human approval step.

---

## A11. Backup, disaster recovery, rollback

| Layer | Dev | Staging | Production target |
|---|---|---|---|
| Compute | EBS snapshot weekly | Snapshot + AMI | ASG/ECS redeploy from ECR |
| DB | Volume snapshot | RDS snapshot daily | RDS PITR + AWS Backup; tested restore |
| Media | Optional | S3 versioning | Versioning + replication optional |
| Code/evidence | Git | Git | Git + release tags |
| RTO/RPO (initial prod aim) | n/a | n/a | RTO ≤ 4h · RPO ≤ 15–60 min (tune with cost) |

**Rollback:** previous ECS task def; DNS revert to Hostinger during dual-presence window; DB restore only if writes occurred (prefer freeze).  
**Financial:** never dual-primary ledgers; drain outbox consumers on inactive side.

**Acceptance:** documented restore drill with timestamps on staging.

---

## A12. Security, monitoring, cost governance

### A12.1 Security

Private subnets; SG least privilege; WAF on CloudFront; KMS CMKs; Secrets Manager rotation; CW fail-closed RL; admin maker-checker retained; mobile device registry (MOB); audit logs immutable.

### A12.2 Monitoring

CloudWatch metrics/logs/alarms: 5xx, latency, RDS CPU/storage, Redis eviction, queue depth, disk on AWS-1, budget.  
App health `/api/health`; worker heartbeat (existing).  
Error tracking TBD (Sentry retired — pick replacement in staging).

### A12.3 Cost governance

- Monthly caps per env.  
- Budget alarms at 50/80/100%.  
- Auto-stop AWS-1 outside working hours (optional).  
- Log retention limits; S3 lifecycle.  
- Separate mandatory vs optional services in invoices.

---

## A13. Hostinger → AWS production migration plan (AWS-5)

### Phases

1. **AWS-1** green + 10.2G G2 complete.  
2. **AWS-2** staging stack.  
3. **AWS-3** DB rehearsal signed.  
4. **AWS-4** media authoritative on S3; URL compatibility.  
5. Lower DNS TTL; maintenance window.  
6. Freeze Hostinger writers / drain jobs.  
7. Final DB sync + verify counts/reconcile.  
8. Point Route 53 to CloudFront/ALB.  
9. Monitor; Hostinger standby.  
10. Decommission Hostinger only after written acceptance.

### Rollback criteria (examples)

Elevated 5xx, auth outage, ticket sell failure, reconcile false, webhook duplication, data mismatch.

### Explicit non-goals until authorized

Terminate Hostinger early; migrate prod DB; enable live CeleWallet rails; change apex DNS.

---

# Part B — MOB-0 Native Mobile Transformation

## B1. Product stance

Build a **native** Celeventic super-app experience sharing the **existing** backend.  
**Do not** ship a WebView wrapper of the website as the product.

Web/Admin remain first-class for Studio, heavy production tooling, and command centres; mobile prioritizes consumer daily drivers.

---

## B2. Technology choice

| Layer | Choice |
|---|---|
| iOS / Android | **React Native + Expo development builds** |
| Native extensions | Swift / Kotlin modules (NFC, BLE, passes) |
| Shared TS | `packages/contracts`, `api-client`, `design-tokens`, `domain`, `security` |
| Backend | Existing Next.js versioned `/api/v2/*` |
| Auth | CeleID (extended) |
| Ledger | CeleWallet only |
| Realtime | Durable outbox + SSE; WebSocket where justified |
| Push | APNs + FCM |
| Links | Universal Links + App Links |

---

## B3. Repository integration (evolutionary)

```
apps/mobile                 # Expo RN (new) — add without moving web yet
apps/celeyou-connect        # existing
packages/api-client
packages/contracts
packages/design-tokens
packages/domain
packages/security
# apps/web migration of current root = later approved cutover
```

No disruptive monorepo move until tooling ADR (pnpm/turbo/nx) approved.

---

## B4. Unified CeleID authentication

| Capability | Design |
|---|---|
| Login | Email/phone + password; OAuth per existing policy |
| Tokens | Short-lived access + rotating refresh in Keychain/Keystore |
| Device registry | Register device id; revoke from security settings/web |
| Passkeys | Where OS supports |
| Biometrics | Unlock local credentials / confirm step-up — **never** replace server PIN for money |
| Payment PIN | Existing CW scrypt PIN + transaction-bound tokens |
| Recovery | Same account recovery; suspicious session alerts |
| Logout | Server revoke + local wipe |
| Deep links | Validate signatures/allowlist before session mutation |

---

## B5. Shared backend & versioned APIs

- One customer account; one ledger; one notification/audit framework.  
- Mobile consumes `/api/v2/...` with explicit `Accept-Version` / documented compatibility window.  
- Pagination cursors mandatory; forbid unbounded list endpoints for mobile clients.  
- Idempotency keys on all financial and ticket mutations.

---

## B6. Design tokens, navigation, premium UX

- Shared tokens (color, type, space); **native** primitives (not DOM reuse).  
- Tabs: **Home · Discover · Scan · Messages · You**.  
- Bottom sheets, haptics, safe areas, keyboard avoidance, skeletons, dark/light, reduced motion, offline banners, low-bandwidth mode.  
- Virtualized lists; image lazy loading; deferred screens.

---

## B7. Device capabilities matrix

| Capability | Use | Classification |
|---|---|---|
| Camera + QR | Pay, tickets, cards, invites | Target verified |
| NFC | CeleYou / pay initiate | Hardware+OS entitlement gated |
| BLE | CeleFind accessories | Capability-driven; no fake GPS/tracking |
| Biometrics | Step-up | OS gated |
| Secure storage | Tokens, device keys | Keychain/Keystore only |
| Push | Messages, pay, events | APNs/FCM |
| Contacts | Opt-in discovery | Permission gated |
| Location | Authorized CeleFind only | Permission gated |
| Mic | CelePocket | Permission gated |
| Sharing | Invites, profiles, pay links | Native share sheet |
| Wallet passes | Tickets/membership | Unverified until Apple/Google APIs proven |
| Widgets / background | Shortcuts, sync | OS limited |
| Haptics | Confirmations | Supported |

**Scan never silently debits or leaks private data.** Classifier → confirm → act.

---

## B8. Offline-aware functionality

| Online-required | Cacheable / offline-tolerant |
|---|---|
| Transfers, PIN auth, live search | Admission passes already issued, event guides packs, profile card preview, draft forms |
| Fresh balances | Last-known balance with stale label |

Conflict policy: server authoritative; queue mutations with idempotency when back online.

---

## B9. Ecosystem mobile integration map

| Product | Mobile priority | Notes |
|---|---|---|
| CeleID | P0 | Auth, security center |
| CeleYou | P0 | Profile, share, NFC when verified |
| CeleWallet | P0 | Balances, history, PIN, sandbox top-up |
| CelePay | P1 | After 10.3 clearance; QR/NFC initiate → CW ledger |
| CeleMe | P1 | Messaging; cards reference tx ids only |
| CeleFind | P1 | Recovery UX; no fabricated tracking |
| CelePocket | Parallel | Voice/assistant; no direct balance mutation |
| CeleBusiness / Rewards | P1–P2 | Merchant light management |
| EventOS | P0–P1 | RSVP, tickets, admission |
| Studio | P2 on mobile | Full design stays web |
| Marketplace | P1 | Browse/book lite |
| Memory Vault | P1 | Upload/browse with private media rules |

---

## B10. CeleWallet / CelePay on mobile

- CeleWallet = authoritative ledger; CelePay = interaction layer.  
- Reuse PIN + bound tokens + Redis fail-closed + idempotency.  
- Sandbox first; live rails blocked until regulatory + infra gates.  
- Receipts from authoritative APIs only.

---

## B11. Apple App Store & Google Play release engineering

| Item | Plan |
|---|---|
| Accounts | Apple Developer + Google Play — **purchase only after approval** |
| IDs | Bundle id / application id reserved (`com.celeventic.app` candidate) |
| Signing | EAS credentials or native keystores in Secrets Manager |
| Channels | Dev client → internal → TestFlight / Play internal → closed → production |
| Compliance | Privacy nutrition labels, Data safety, permission strings |
| Monitoring | Crashlytics/Sentry-mobile TBD; performance budgets |
| Rollback | Previous store version + API compat window |
| CI | EAS Build + GitHub; evaluate vs bare RN CI |

**Do not** publish without written approval.

---

## B12. Mobile security, accessibility, performance

| Domain | Requirements |
|---|---|
| Security | Cert pinning evaluation; jailbreak heuristics optional; screenshot block on PIN; no secrets in AsyncStorage |
| A11y | Dynamic type, VoiceOver/TalkBack labels, ≥44pt targets, reduced motion |
| Performance | Cold start budget, list virtualization, image sizing, bridge chatter limits |
| Bandwidth | Pagination, compressed images, defer non-critical |

---

## B13. MOB-0 acceptance criteria (architecture gate)

1. ADR accepts RN+Expo + package layout.  
2. Capability matrix reviewed (NFC/BLE marked unverified until hardware).  
3. Auth/security design reviewed against CW PIN model.  
4. No WebView-as-product.  
5. Store accounts **not** purchased until authorized.  
6. Implementation of `apps/mobile` waits for MOB-0 approval + preferably AWS-1.

---

# Part C — Consolidated operator package

## C1. Exact next operator actions

1. **Approve or amend** this consolidated report (RN+Expo, Terraform vs CDK, AWS-1 size, region shortlist).  
2. Set **monthly AWS spend cap** and enable billing alarms (account prep — still no provision until written AWS-1 approval).  
3. Export **live DNS** zone for celeventic.com/org/online/media.  
4. Confirm Hostinger facts (disk, Node version, Redis yes/no, S3 live yes/no) without pasting secrets.  
5. Optional parallel: attach ≥150 GiB SSD and archive Cursor DB (does not replace AWS-1).  
6. Written authorization: **“AWS-1 remote development environment APPROVED — cap $X/mo”**.  
7. After provision: Cursor Remote SSH/SSM → run Phase 10.2G deferred regression.  
8. Restore CeleYou Connect: `npm ci` in `apps/celeyou-connect/{desktop,agent}` before hardware.  
9. Defer MOB-1 code, 10.3 implementation, DNS cutover, prod DB migration until separately authorized.

## C2. Implementation phases (post-approval)

| Phase | Deliverable | Priority |
|---|---|---|
| AWS-1 | Remote dev live | P0 |
| 10.2G G2 | Financial/browser acceptance on AWS-1 | P0 |
| AWS-2 | Staging | P0 |
| AWS-3 | Postgres rehearsal | P0 |
| MOB-1 | Design system + CeleID app shell | P1 |
| 10.3 | CelePay (separate auth) | P1 |
| MOB-2 | Wallet/Pay native | P1 |
| AWS-4/5 | Media + Hostinger cutover | P1 |
| MOB-3/4 | Full ecosystem + TestFlight/Play internal | P2 |

## C3. Program acceptance criteria (approval gate)

| Criterion | Met by this report? |
|---|---|
| Hostinger inventory | Yes |
| AWS remote-dev architecture + Cursor SSH workflow | Yes |
| Region/service/cost | Yes (measure latency before lock) |
| Postgres + media strategies | Yes |
| Env isolation, IaC, CI/CD, DR, security/cost | Yes |
| Hostinger→AWS plan | Yes |
| Full MOB-0 native architecture (non-WebView) | Yes |
| Operator actions + phases + costs | Yes |
| No unauthorized implementation/provision | Yes |

## C4. Verdict

| Gate | Status |
|---|---|
| **AWS-0 architecture** | **COMPLETE — READY FOR APPROVAL** |
| **MOB-0 architecture** | **COMPLETE — READY FOR APPROVAL** |
| **AWS-1 provision** | **BLOCKED** pending written approval + spend cap |
| **Production / DNS / data migration** | **NOT AUTHORIZED** |
| **Phase 10.3 implementation** | **NOT AUTHORIZED** |
| **Hostinger** | **REMAINS OPERATIONAL** |

**STOP at architecture approval gate.**
