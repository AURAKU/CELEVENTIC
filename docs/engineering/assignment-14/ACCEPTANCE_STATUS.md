# Assignment 14 — acceptance status snapshot

**Canonical register:** [`COMMERCIAL_DEFECT_REGISTER.md`](./COMMERCIAL_DEFECT_REGISTER.md) (includes HTTP synthetic acceptance table and founder actions).

Captured: **2026-12-21T10:13Z** (preview `:3000` restarted with HTTPS origin env; production untouched). **Git (docs tip, pushed):** `c7cae299`. **A14 source:** `57c72feb`. **preview BUILD:** still `374a01a7`. Evidence: [`HTTPS_ORIGIN_EVIDENCE.md`](./HTTPS_ORIGIN_EVIDENCE.md), `artifacts/assignment-14/https-origin/`, pre-rebuild log + [`BASELINE_PRE_REBUILD.md`](./BASELINE_PRE_REBUILD.md).

## Verification tiers

| Area | Status | Evidence |
|------|--------|----------|
| Preview HTTPS `:8443` (tailnet, cert, BUILD) | **BROWSER VERIFIED** | Chromium + curl; BUILD `qAwRHu0suSgRofd1KSHXb` |
| Preview NextAuth origin + Secure cookies | **BROWSER VERIFIED** | Restart 10:11Z; `NEXTAUTH_URL` = `:8443`; `__Secure-` cookies |
| Preview unauth redirect `Location` | **PARTIAL** | Still `https://localhost:3000/auth/login` on serving BUILD |
| Signed-in HTTPS dashboard / admin / scan / CeleMe | **BROWSER VERIFIED** | Customer, organizer, admin; see evidence dir |
| URL / share / CeleYou preview origin | **SOURCE VERIFIED** / BUILD **OPEN** | Serving HTML still pins www |
| Marketplace Caterers filter | **SOURCE VERIFIED** | `category-match.test.ts`; live API `Caterers=0` until rebuild |
| `/venues`, `/qr/scan`, vendor Save, Start Free, IX3 contrast | **SOURCE VERIFIED** | See defect register |
| Guide zh/fr API cards | **SOURCE VERIFIED** | `guide-card-locale.test.ts`, `guide-platform.test.ts` 25/25 |
| Ticketing catalogue (82 published) | **SOURCE VERIFIED** | `listPremiumTemplates()` count **82**; `npm run test:ticketing-studio` **52/52** pass |
| ClamAV / voice playback (preserved) | **BROWSER VERIFIED** | Prior founder deliverable `2026-12-21T00:42Z` |
| Authenticated Studio / Vault | **NOT VERIFIED** | HTTPS login/admin done; studio/vault not this pass |
| Packaging extract/portability | **BLOCKED** | Memory gate REFUSE (swap ~2756 MiB) |
| Release A CI | **BLOCKED** | Founder publish `c1c5b0f6` |
| Physical devices | **NOT DEVICE VERIFIED** | Instructions: [`DEVICE_TESTING.md`](./DEVICE_TESTING.md) |

## Regression commands (last green)

```bash
npm run test:app-url
tsx --test src/lib/auth/__tests__/local-callback-origin.test.ts
tsx --test src/services/vendor-os/__tests__/category-match.test.ts
tsx --test src/lib/celeventic-guide/__tests__/guide-card-locale.test.ts
tsx --test src/lib/celeventic-guide/__tests__/guide-platform.test.ts
npm run test:ticketing-studio
```

## Synthetic accounts (lab DB)

`prisma/integration-test.db` contains `accept.*@celeventic.test` users (organizer, admin, vendor, etc.). Passwords are **per seed run** — use founder acceptance credential store (`/tmp/cele-founder-acceptance-accounts.md`); do not reset rate limits. NextAuth expects field **`identifier`**, not `email`.

Prior session logged `accept.organizer@celeventic.test` successfully (`organizer-admin-admission-20261220T1818.json`). See register **Authenticated acceptance** table for the latest HTTP results on the serving BUILD.

## Live BUILD spot-check (2026-12-21, unrebuilt)

| Probe | Serving BUILD |
|-------|----------------|
| `/api/guides/search?locale=zh` titles | Still English (A14-18 open until rebuild) |
| `/venues` | **404** (redirect page not deployed) |
| `/qr/scan` | **200** (still admission invalid-link HTML on old BUILD; static route not deployed) |
| Memory gate | **REFUSE** (swap ~2353 MiB) |
| `CELEVENTIC_A14_STRICT=1` post-rebuild script | **Exit 1** on current BUILD (expected until rebuild + preview env) |

## Founder unblock sequence

1. Reduce swap below **2048** MiB (natural churn or approved host action — not forced clear).
2. Scoped stage (not `git add -A`): `bash docs/engineering/assignment-14/scoped-stage.sh` then `--apply` when ready to commit.
3. Rebuild preview from integration source (retain WIP; scoped deploy to `:3000` runtime only).
4. Set preview env: `CELEVENTIC_APP_ENV=preview`, `CELEVENTIC_PREVIEW_ORIGIN`, `NEXTAUTH_URL` / `NEXT_PUBLIC_APP_URL` = `https://celeventic-dev-01.tailb4e137.ts.net:8443`.
5. `CELEVENTIC_A14_STRICT=1` … `post-rebuild-verify.sh` must exit **0** (register §7).
6. Re-run commercial acceptance + physical device matrix.
7. Publish Release A and record GitHub Actions run ID.

---

## Follow-up — 2026-12-22T13:14Z (preview CI promote)

| Item | Value |
|------|--------|
| Integration CI | Run [`51062548341`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51062548341) **success** on `b9deb0d7` |
| Preview BUILD | `UEhbesGLAmVUhR8N_cR18` / `b9deb0d7d73d` on `:3000` |
| Production | Unchanged `998b841` / `GeUDPVA1srqOZmr7GsAjB` on `:3001` |
| `CELEVENTIC_A14_STRICT=1` | **Exit 0** (Guide zh API, HTTPS dashboard redirect, `/venues`, legal link, Start Free, Caterers) |
| Tailnet `/admin` + `/dashboard` unauth | `Location` on `:8443` (no localhost on these probes) |

| Tier update | Status |
|-------------|--------|
| Preview synthetic HTTP (STRICT script) | **BUILD VERIFIED** on `b9deb0d7` artifact |
| Guide zh API on live preview | **BUILD VERIFIED** |
| Unauth redirect localhost (preview) | **BUILD VERIFIED** for dashboard probe; full register matrix still needs browser pass |
| Production www auth redirect localhost | **OPEN** (not in preview scope) |
| Release A prod hotfix | CI success on `c1c5b0f6`; **PRODUCTION VERIFIED** **NOT** |
| Physical devices / signed-in studio matrix | **NOT DEVICE VERIFIED** |
| Host compile / packaging extract | **BLOCKED** when swap > 2048 MiB |

## Follow-up — 2026-12-22T13:55Z (preview on integration tip artifact)

| Item | Value |
|------|--------|
| Preview BUILD | `nJPaPoDUN1DI9keYa-RsZ` / `c1e88f98dbd7` (CI `51068608824`) |
| Integration origin | `f04a05d9` (promote script only; serving BUILD one app commit behind HEAD) |
| STRICT | **PASS** with `CELEVENTIC_EXPECTED_COMMIT=c1e88f98dbd7fa51e217ac1909057d66aa31877d` |
| Tailnet HTTP smoke | See [`PREVIEW_TAILNET_HTTP_SMOKE.md`](./PREVIEW_TAILNET_HTTP_SMOKE.md) — curl **BUILD VERIFIED**; Playwright **BLOCKED** (`libnspr4`) on host |