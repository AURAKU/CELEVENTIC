# CI build readiness — checkpoint `549ab1fb1a40163fde991fc1ed12164ca6fc334e`

**Inspection only.** GitHub Actions was not triggered. No local Next build was run. `scripts/check-memory-pressure.sh` was not bypassed.

---

## Committed workflow on HEAD `549ab1fb`

File: `.github/workflows/ci.yml`  
This file is identical on remote-base `ff9a5e86` and local HEAD `549ab1fb`. The 26 outgoing commits did not change CI.

### Triggers

- `push` to `main`, `master`, `integration/post-hetzner-migration`
- `pull_request` (all branches)

A future authorized push of `549ab1fb` to `integration/post-hetzner-migration` would match the committed `push` trigger. This review did not push, so Actions was not started.

### Runner / Node / synthetic env

| Item | Committed value |
|---|---|
| Runner | `ubuntu-latest` |
| Timeout | 40 minutes |
| Node | `24.23.0` via `actions/setup-node@v4` |
| `DATABASE_URL` | `file:ci.db` (synthetic, disposable) |
| `NEXTAUTH_SECRET` | `ci-placeholder-not-a-real-secret` |
| `NEXTAUTH_URL` | `http://localhost:3000` |
| Production secrets | none referenced |
| `PAYSTACK_*` / AWS / live payment keys | not provided |

`package.json` engines on HEAD: Node `>=20.20.2`. Workflow Node 24.23.0 satisfies that.

### Steps that exist on committed HEAD

1. `actions/checkout@v4`
2. `npm ci`
3. `npx prisma validate`
4. `npx prisma generate`
5. Provision disposable `prisma/ci.db` through committed `src/lib/testing/isolated-sqlite.ts`
6. `npm run typecheck`
7. `npm run lint`
8. `npm run test:gifts`
9. `npm run test:integrity`
10. `npm run test:app-url`
11. `npm run test:admission`
12. `npm run test:accept-sqlite` with `CELEVENTIC_SQLITE_SCHEMA=fresh`
13. `npm run build` with `NEXT_DIST_DIR=.next-verify`

Committed `package.json` scripts required by those steps exist on HEAD:

- `typecheck`, `lint`, `test:gifts`, `test:integrity`, `test:app-url`, `test:admission`, `test:accept-sqlite`, `build`
- `test:auth` exists on HEAD but is **not** invoked by the committed workflow
- `test:authorization` does **not** exist on HEAD `package.json`

Committed helper scripts exist on HEAD:

- `scripts/with-next-build-lock.sh`
- `scripts/check-memory-pressure.sh`
- `scripts/run-integrity-suite.mjs`
- `scripts/phase12-isolated-sqlite-acceptance.ts`
- `src/lib/testing/isolated-sqlite.ts`

Committed CI does **not** depend on uncommitted scripts.

### Artifact upload

Committed workflow has **no** `actions/upload-artifact` step and no other artifact publish step.

Therefore:

- CI can attempt a compatible Next.js production build in `.next-verify` on the runner.
- That build is **not** downloadable after the job.
- This review cannot claim a verifiable downloadable CI artifact for `549ab1fb`.
- Whether `npm run build` currently succeeds on GitHub for this exact SHA is **unverified**, because Actions was not run.

### Isolated test infra

Yes. SQLite `file:ci.db` / `prisma/ci.db`, synthetic NextAuth placeholder, no production database, no live payment config.

### Production secrets

Committed CI does not expose production credentials. It uses placeholders and a disposable SQLite file.

---

## Uncommitted CI changes — not assumed to run on GitHub

Working tree modifies `.github/workflows/ci.yml`. Diff versus HEAD:

- adds `npm run test:auth`
- adds `npm run test:authorization`
- reorders `test:app-url`
- adds `npx tsx --test src/services/messages/__tests__/inbox-pagination.test.ts src/lib/celeme/__tests__/call-capability.test.ts src/lib/celepalm/__tests__/hardware-adapter.test.ts`

These uncommitted workflow lines **will not run on GitHub** until committed and pushed.

If the uncommitted workflow were committed alone onto current HEAD, GitHub CI would fail because:

| Dependency | On HEAD `549ab1fb` | Working tree |
|---|---|---|
| `npm run test:auth` | script exists | exists |
| `npm run test:authorization` | **script missing** | script present, uncommitted |
| `src/lib/authorization/**` | missing | untracked |
| `src/lib/webauthn/**` | missing | untracked |
| `src/services/auth/__tests__/` | missing | untracked |
| `src/lib/celepalm/__tests__/provider-adapters.test.ts` | missing | untracked |
| `src/lib/celepalm/__tests__/hardware-adapter.test.ts` | missing | untracked |
| `src/services/messages/__tests__/inbox-pagination.test.ts` | missing | untracked |
| `src/lib/celeme/__tests__/call-capability.test.ts` | present | modified |

Uncommitted `package.json` also adds `@simplewebauthn/browser` and `@simplewebauthn/server`. Those packages are not on HEAD.

---

## Memory / safety gate

| Gate | Where | CI behavior |
|---|---|---|
| `scripts/check-memory-pressure.sh` | local host RAM/swap thresholds | not called directly by `.github/workflows/ci.yml` |
| `scripts/with-next-build-lock.sh` | invoked by committed `npm run build` | on GitHub Actions, `GITHUB_ACTIONS=true` skips the **host** memory check because the thresholds are for this 15 GiB machine |
| Local gate on this host | still required for any local heavy build | **not bypassed**; this review did not run a local Next build |

The local memory gate is separate from GitHub-hosted CI. Skipping the host check inside GitHub Actions is the committed lock-script behavior, not a local bypass.

---

## Readiness conclusion for `549ab1fb`

| Question | Answer |
|---|---|
| Can committed workflows run without production secrets? | yes, by design, using synthetic placeholders and disposable SQLite |
| Do committed workflows run `prisma generate` and `next build`? | yes |
| Do committed workflows upload a downloadable, verifiable Next.js artifact? | **no** |
| Do committed workflows depend on uncommitted scripts? | no |
| Can uncommitted CI be assumed to run on GitHub now? | **no** |
| Was a local Next build run for this review? | no |
| Was GitHub Actions triggered? | no |
| Is CI proven green for `549ab1fb`? | **unverified** — no Actions run in this review |

Compatible isolated build **path** exists in the committed workflow. Downloadable artifact publication is **not implemented**. Current dirty-tree CI is a later, uncommitted change and is out of scope for the `549ab1fb` GitHub checkpoint until committed with its missing files.
