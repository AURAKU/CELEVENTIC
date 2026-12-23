# Scoped commit plan — dirty / untracked work

**Status:** PLAN ONLY. Nothing was staged. Nothing was committed.  
**HEAD remains:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e`  
**Do not use:** `git add .`, `git add -A`, `git clean`, destructive reset.

The 26 already-committed outgoing commits are **not** part of this plan. This plan covers the dirty working tree only.

Inventory at review time:

- Modified tracked files: 67
- Untracked files (`git ls-files --others --exclude-standard`): 23549, almost all under `.next*` and `artifacts/`
- Modified + untracked source/docs of interest are listed below

Preserve legitimate work. Do not delete acceptance evidence from disk. Exclusion from a commit is not deletion.

---

## Explicit exclude list (never commit)

- `.next/`, `.next-*` including `.next-a01-promote/`, `.next-browser-accept/`, `.next-comp-http/`, `.next-creative-promote/`, `.next-integration-promote-*`, `.next-invite-*`, `.next-pages-compile/`, `.next-ticket-accept/`, `.next-ticket-preview-a01/`
- `node_modules/`
- Runtime DBs: `*.db`, `*.db-shm`, `*.db-wal`, `prisma/*.db`, `artifacts/prisma-runtime/*.db`, `artifacts/asset-preservation/**/database/*.db*`
- `.env`, `.env*.local`, `.env.production`, `credentials.json`, `**/secrets/**`
- `artifacts/asset-preservation/20261211T0310Z/database/env.enc`
- `artifacts/acceptance-lab-credentials.txt` and `**/acceptance-lab-credentials.txt`
- Unnecessary archives: `*.tar.gz`, `*.zip` under `artifacts/` unless the founder later names a specific evidence pack
- `artifacts/ticket-preview-a01/.chrome-libs/`
- Generated Prisma clients under `artifacts/artifacts/prisma-iso/` and `artifacts/prisma-iso/`
- Large generated screenshots unless the founder later names them as required acceptance evidence
- `artifacts/compare-signed-in.png` unless separately approved
- Uncommitted `tsconfig.json` local `.next-*` type includes (hold; do not ship)

These untracked secret-like / runtime paths are currently **not ignored** by git: runtime DBs under `artifacts/`, `env.enc`, most `.next-*` dirs. They must be excluded by explicit path selection.

---

## Proposed commit groups

Commit only after founder approval, one scope at a time. Mixed files are called out.

### 1. Assignment 09 — unified authorization / WebAuthn

**Message:** `feat(auth): add unified authorization, WebAuthn, and security-centre controls`

**Include:**

- `src/lib/authorization/**`
- `src/lib/webauthn/**`
- `src/services/auth/webauthn.service.ts`
- `src/services/auth/__tests__/**`
- `src/app/api/v2/security/**`
- `src/app/api/v2/celewallet/authorize/**`
- `src/app/api/admin/security/**`
- `src/components/admin/admin-authorization-panel.tsx`
- `src/components/settings/security-centre.tsx`
- `src/app/admin/security/page.tsx`
- `src/app/auth/login/page.tsx`
- `src/lib/auth.ts`
- `src/app/api/v2/celewallet/pin/route.ts`
- `src/services/celewallet/payment-auth.service.ts`
- `src/services/celewallet/transfer.service.ts`
- `prisma/schema.prisma` WebAuthn / authorization models
- `prisma/celewallet-pg/migrations/0002_authorization_binding.sql`
- `package.json` / `package-lock.json` `@simplewebauthn/*` and `test:authorization` **only if this commit is allowed to carry the mixed package files**
- `docs/engineering/CELEVENTIC-ASSIGNMENT-09-UNIFIED-AUTHORIZATION.md`
- `artifacts/assignment-09-unified-authorization/**` text/json evidence
- Guide / i18n files if the founder wants Guide sync in the same scope: `src/lib/celeventic-guide/*`, `src/lib/i18n/extra-translations.ts`, `src/lib/i18n/zh-messages.ts`

**Why scoped:** authorization is its own assignment and adds schema, APIs, and packages.

**Exclude:** CelePalm terminal-pay work, icon proposals, landing restyle, `.next*`, DBs.

**Hold mixed files if founder wants a cleaner split:** `package.json`, `package-lock.json`, Guide/i18n, `prisma/schema.prisma` (schema also contains CelePalm channel preference).

### 2. Assignment 10 — CelePalm mobile / sandbox pay

**Message:** `feat(celepalm): add mobile discovery, merchant scan, and gated sandbox pay paths`

**Include:**

- `src/lib/celepalm/**` untracked and modified files
- `src/services/celepalm/**`
- `src/app/api/v2/celepalm/**`
- `src/app/api/admin/celepalm/route.ts`
- `src/app/admin/celepalm/admin-celepalm-client.tsx`
- `src/app/dashboard/celeid/celepalm/celepalm-enrollment-client.tsx`
- `src/app/scan/palm/page.tsx`
- `src/app/palm/**`
- `src/components/celepalm/**`
- `src/components/ecosystem/universal-scanner-client.tsx`
- `docs/engineering/CELEVENTIC-ASSIGNMENT-10-CELEPALM-MOBILE.md`
- `docs/engineering/CELEPALM-*.md`
- `docs/engineering/CELEVENTIC-2026-12-18-CELEPALM-ACCEPTANCE.md`
- `artifacts/assignment-10-celepalm-mobile/**`
- `prisma/schema.prisma` `CelePalmChannelPreference` if not already committed with group 1

**Why scoped:** biometric / palm matching stays gated; this is Assignment 10, not a visual redesign.

**Exclude:** icon proposal SVGs, live-matching claims, runtime palm ledgers under `.data/`.

### 3. CeleMe — inbox pagination and TURN helper

**Message:** `feat(celeme): paginate inbox queries and mint short-lived TURN credentials`

**Include:**

- `src/services/messages/message.service.ts`
- `src/services/messages/inbox-query.ts`
- `src/services/messages/__tests__/inbox-pagination.test.ts`
- `src/app/api/messages/calls/route.ts`
- `src/lib/celeme/call-capability.ts`
- `src/lib/celeme/__tests__/call-capability.test.ts`
- `src/lib/celeme/turn-credentials.ts`
- `src/lib/celeme/__tests__/turn-credentials.test.ts`
- `docs/engineering/CELEME-COMMERCIAL-RELEASE.md`
- `docs/engineering/CELEVENTIC-2026-12-18-CELEME-ACCEPTANCE.md`
- `artifacts/celeme-release-b/**` and `artifacts/assignment-08-release-engineering/celeme-release-b/**`

**Why scoped:** messaging/calls belong to CeleMe.

**Exclude:** long-lived TURN secrets. Current untracked TURN tests use synthetic placeholder secrets only.

### 4. Assignment 08 — release engineering docs, probes, this review

**Message:** `docs(release): record Assignment 08 GitHub review, probes, and commercial readiness evidence`

**Include:**

- `docs/engineering/CELEVENTIC-ASSIGNMENT-08-RELEASE-ENGINEERING.md`
- `docs/engineering/CELEVENTIC-COMMERCIAL-PRODUCTION-READINESS.md`
- `docs/engineering/CELEVENTIC-2026-12-18-BUILD-BLOCKER-RESOLUTION.md`
- `docs/engineering/CELEPAY-COMMERCIAL-RELEASE.md`
- `docs/engineering/CELEPAY-PAYSTACK-SANDBOX-PROCEDURE.md`
- `docs/engineering/CELEWALLET-PRODUCTION-DATABASE-SPEC.md`
- `docs/engineering/CELEVENTIC-ASSIGNMENT-04-CLOSURE.md` if still dirty
- `docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md`
- `scripts/assignment-08-public-probes.sh`
- `artifacts/assignment-08-release-engineering/**` markdown/json/txt evidence
- `src/lib/commercial/readiness-registry.ts`

**Why scoped:** release evidence is separate from product feature commits.

**Exclude:** `github-sync-review` SSH verbose logs if they are considered noisy; they contain no private keys. Prefer keeping redacted evidence. Do not add runtime DBs.

**Do not treat this plan file as authorization to commit.**

### 5. CI — only with the scripts and tests it invokes

**Message:** `ci: run auth, authorization, CeleMe, and CelePalm unit tests on the integration branch`

**Include together:**

- `.github/workflows/ci.yml`
- `package.json` `test:authorization` script
- files required by that script and by the extra `npx tsx --test` line:
  - `src/lib/authorization/__tests__/*`
  - `src/lib/webauthn/__tests__/*`
  - `src/services/auth/__tests__/*`
  - `src/lib/celepalm/__tests__/provider-adapters.test.ts`
  - `src/lib/celepalm/__tests__/hardware-adapter.test.ts`
  - `src/services/messages/__tests__/inbox-pagination.test.ts`
  - `src/lib/celeme/__tests__/call-capability.test.ts` (already tracked; include if still dirty)

**Why scoped:** uncommitted CI must not be assumed to run on GitHub. Committing the workflow without those files would fail CI.

**Exclude:** production secrets. Committed and uncommitted CI both use synthetic placeholders.

### 6. Ticketing leftovers

**Message:** `fix(ticketing): keep admin template client and studio test script aligned`

**Include:**

- `src/app/admin/ticket-templates/admin-ticket-templates-client.tsx`
- `package.json` `test:ticketing-studio` atelier script line, if the corresponding test file exists

**Exclude:** ticket screenshot packs, zips, tarballs, chrome-libs, unless the founder names a specific evidence pack.

### 7. Landing / shell / dashboard chrome

**Message:** hold unless the founder names landing as the current service review.

Dirty files include `src/app/page.tsx`, `src/components/landing/*`, `src/components/layout/*`, `src/components/dashboard/*`, `src/app/globals.css`, `src/components/ui/button.tsx`.

**Why hold:** ecosystem mandate forbids using functional work as cover for unrelated visual change.

### 8. Avatars

**Message:** `feat(avatars): add preset people avatars and picker wiring`

**Include:**

- `public/avatars/people/**`
- `src/lib/avatars/preset-avatars.ts`
- `src/components/settings/avatar-picker.tsx`
- `src/components/ui/user-avatar.tsx`
- related settings hub/tabs if they only wire avatars

### 9. Icons and proposals — separate founder-approved workstream

**Hold by default.**

Dirty / untracked:

- `design/icons/celeme-bubble.svg`
- `design/icons/proposals/**`
- `src/lib/icons/**`
- `src/components/icons/**`
- `src/app/dev/icon-proposals/**`
- `src/components/landing/celepocket-mark-icon.tsx`

Do not merge proposals into the global registry without founder approval.

### 10. Docs / Guide / i18n / remaining modified docs

**Message:** `docs: sync Guide, i18n, and architecture notes with current assignments`

**Include after the related feature commits:**

- `docs/ECOSYSTEM_ARCHITECTURE.md`
- `docs/ECOSYSTEM_FEATURE_REGISTRY.md`
- `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md`
- `docs/acceptance/FOUNDER_ACCEPTANCE_PREVIEW.md`
- `docs/acceptance/FOUNDER_HETZNER_PREVIEW_GUIDE.md`
- `src/lib/celeventic-guide/**`
- `src/lib/i18n/extra-translations.ts`
- `src/lib/i18n/zh-messages.ts`
- `AGENTS.md` and `.cursor/rules/*.mdc` only if the founder wants those tracked now. `.gitignore` already un-ignores `.cursor/rules/`.

### 11. Other modified product files that need a named owner before commit

- `src/app/dashboard/business-card/page.tsx`
- `src/components/digital-business-card/digital-card-share-desk.tsx`
- `src/services/digital-business-card/digital-business-card.service.ts`
- `src/app/dashboard/events/create/page.tsx`
- `src/app/api/settings/billing/route.ts`
- `src/components/celewallet/celewallet-client.tsx`
- `src/components/settings/settings-hub-client.tsx`
- `src/components/settings/settings-tabs.tsx`

Assign these to CeleYou / CelePay / settings only after inspecting the diffs in a later founder-named review. Do not fold them into the GitHub 26-commit push.

### 12. Generated / junk / evidence not selected

Leave untracked and uncommitted:

- all `.next*`
- `artifacts/creative-review/`, `artifacts/ticketing-*`, `artifacts/ticket-*` screenshot/zip/tar packs unless later approved
- `artifacts/git-recovery/`, `artifacts/prisma-iso/`, `artifacts/prisma-runtime/`
- `docs/progress/PUSH_STATE_feature-celepalm-rnd.md` unless the founder wants progress notes committed
- this review directory may be committed later as Assignment 08 evidence, after redaction remains intact

---

## Suggested order if the founder later authorizes commits

1. Assignment 09 authorization / WebAuthn, with schema + packages  
2. Assignment 10 CelePalm  
3. CeleMe inbox / TURN  
4. CI workflow together with the tests it now names  
5. Assignment 08 docs/evidence  
6. Avatars, then ticketing leftovers  
7. Landing / icons only if separately authorized  

Do not commit `tsconfig.json` until the local `.next-*` include lines are removed.

No commit was made by this review.
