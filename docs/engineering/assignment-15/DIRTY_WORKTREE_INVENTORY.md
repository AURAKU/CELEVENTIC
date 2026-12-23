# Dirty worktree inventory — Assignment 15

**Mode:** read-only inventory. No `git add`, commit, reset, clean, stash, checkout, or discard.
**Captured:** 2026-12-22T11:53Z
**Workspace:** `/home/celeadmin/apps/celeventic-integration`
**Branch:** `integration/post-hetzner-migration`
**HEAD at inventory capture:** `d005215669207ce623d38ba4ea3415872da5f8ad` (`d0052156`). **Later same-day CI restore commit:** `52e048a34d64c2972708c5b336ca70d95ddbb15e` shipped the two G1 modules plus two Guide locale keys. Remaining dirty i18n WIP is still uncommitted.
**Command:** `git status --porcelain` (default; untracked directories collapse to one path)
**Porcelain path count:** **463** (312 modified tracked files + 151 untracked entries)
**Expanded untracked file count (`git status --porcelain -uall`):** 140908 — dominated by `.next-*` and packaging extracts. This inventory classifies the 463 porcelain entries.
**This file:** `docs/engineering/assignment-15/DIRTY_WORKTREE_INVENTORY.md` is new and uncommitted. It lives inside the already-untracked `docs/engineering/assignment-15/` porcelain directory, so writing it does not add a 464th porcelain path.

Classification is commit-planning only. It is **not** a VERIFIED completion claim. Browser EN/FR/zh, admin, and unauthorized checks were not re-run in this inventory pass.

## CI-missing modules (committed after inventory capture)

Inventory capture at `d0052156` found both modules untracked. They were later committed in `52e048a34d64c2972708c5b336ca70d95ddbb15e` with two Guide locale keys. GitHub CI `#141` / run `51050846598` on that SHA **succeeded**. Remaining dirty i18n catalogs and `rsvp-guest-i18n.test.ts` are still uncommitted. Current dirty count after that commit is **461**.

HEAD importers:

- `src/components/invitation/experience3/modules/ix3-rsvp-experience.tsx` → `@/lib/invitation/ix3-rsvp-i18n`
- `src/lib/celeventic-guide/search.ts` → `./guest-guide-search`
- `src/services/celeventic-guide/guide.service.ts` → `@/lib/celeventic-guide/guest-guide-search`

Dirty (uncommitted) additional importer: `src/lib/celeventic-guide/guide-assistant-knowledge.ts`. Untracked test importer: `src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts`.

## Counts per class

| Class | Count |
|---|---:|
| Completed feature awaiting commit | 298 |
| Incomplete feature | 1 |
| Required dependency | 5 |
| Bug fix | 34 |
| Design asset | 0 |
| Documentation | 11 |
| Generated artifact | 99 |
| Temporary file | 4 |
| Sensitive configuration | 2 |
| Duplicate or obsolete implementation | 2 |
| Intentionally deferred functionality | 1 |
| Requires founder review | 6 |
| **Total porcelain paths** | **463** |

`Design asset` is unused because icon SVG, registry, landing mark, and proposal screenshots are classified as **Requires founder review**. The ecosystem mandate keeps icon registry replacement on a separate founder-approved workstream.

## Counts per proposed commit group

| Group | Paths |
|---|---:|
| G1 CI modules | 2 |
| G10 icons | 4 |
| G11 generated .next-* dirs | 17 |
| G11 quality inventory | 1 |
| G12 artifacts | 82 |
| G13 local typecheck includes | 3 |
| G14 never-commit evidence stores | 2 |
| G2 A14 leftovers | 6 |
| G3 A15 docs | 2 |
| G3 standards + assignment docs | 11 |
| G3b schema parity migration | 1 |
| G4 i18n modules | 288 |
| G5 media scanner | 7 |
| G6 billing hub | 2 |
| G7 defect corrections | 31 |
| G8 Guide sync | 1 |
| G9 A12B gates + CI | 3 |

## Proposed independently reviewable commit groups

Scoped adds only. Never `git add -A`. Preserve all work. Do not commit generated, temporary, or sensitive paths.

### G1 — CI modules (do first)

Purpose: restore GitHub typecheck on `d0052156`.

Paths: `src/lib/invitation/ix3-rsvp-i18n.ts`, `src/lib/celeventic-guide/guest-guide-search.ts`.

Depends on: nothing in the dirty tree, except the already-committed importers.
Blocks: any CI re-run, Release B candidate, and honest typecheck of HEAD.

Optional companion in the same commit if founder wants the test with the modules: `src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts` (that test also imports other untracked i18n modules, so it more naturally belongs in G4). Minimum CI repair is the two Required dependency files only.

### G2 — A14 leftovers

Purpose: remaining uncommitted Assignment 14 packaging, preview-origin, contrast, and Guide-route leftovers.

Paths: packaging scripts, `src/lib/auth/password-reset.ts`, `.env.example`, `src/lib/invitation/studio3/reference-definitions.ts`, `src/lib/celeventic-guide/context-map.ts`.

Depends on: committed A14 source on `57c72feb` (`src/lib/app-url.ts` preview helpers already committed). Packaging verification still needs the memory/swap gate.
Independent of: i18n catalogs, except `context-map.ts` is Guide-only.

### G3 — A15 docs, standards, assignment archives

Purpose: documentation-only checkpoint.

Includes: modified standards/architecture docs; untracked `docs/engineering/assignment-12/`, `assignment-12b/`, `assignment-13/`, `assignment-15/`; acceptance preview guides; `.cursor/` rules; stale `PUSH_STATE` only if founder wants it archived.

Depends on: none for reading. G9 gate test **requires** `docs/engineering/assignment-12b/` files to exist.
Do not mix with product source. Assignment 13 docs record queued work, not a started CeleMe transformation.

### G3b — Schema parity migration

Path: `prisma/migrations/20261221123000_release_b_schema_parity/`.

Depends on: founder Gate B before any production `migrate deploy`. Isolated rehearsal is recorded in `MIGRATION_REHEARSAL.md`. This inventory does not authorize production migrate.
Independent of: i18n and CI modules. `prisma/schema.prisma` is **not** dirty.

### G4 — i18n modules and localized surfaces

Purpose: EN / Français / 简体中文 localization of organizer, guest, invitation, Guide, seating, gifts, and related chrome.

Depends on: untracked helpers (`src/lib/dashboard/` → `organizer-chrome-i18n.ts`, `dashboard-metadata.ts`, domain `*-i18n.ts`, `use-invitation-date-parts.ts`) **and** catalogs `src/lib/i18n/default-translations.ts`, `extra-translations.ts`, `zh-messages.ts`. Committing localized TSX without those helpers/catalogs will break typecheck.
Also depends on: G1 modules, because several localized invitation/Guide files sit on the same CI graph.
G6 billing hub UI lives in `settings-hub-client.tsx` and also consumes i18n keys; review G4+G6 together or commit G6 after catalogs exist.
Verification still pending: this inventory did not re-browse every page in three languages.

### G5 — Media scanner

Purpose: fail-closed ClamAV private-media scanning, admin retry queue, upload path, Guide honesty copy.

Depends on: untracked `media-scanner.ts` + `media-scan-processor.ts`. Dirty upload route imports the processor. Admin CeleMe client fetches `/api/admin/media-scans`.
Incomplete: `admin-celeme-client.tsx` uses a local translation map instead of shared i18n. Finish shared i18n before calling the admin UI complete.
Independent of: G1, except both are dirty source. Do not present scanner success as live production deploy.

### G6 — Billing hub

Paths: `src/app/api/settings/billing/route.ts`, `src/components/settings/settings-hub-client.tsx`.

Depends on: G4 catalogs because the hub UI is localized in the same file. Wallet figures are stored aggregates; do not present sandbox money as live.

### G7 — Defect corrections

Purpose: invite 404, wish isolation, Memory Book cover/policy, invitation analytics scope, QR branding admin gate, ticket test isolation, layout/logo/contrast/cookie CSS, vendor-pass route inventory classification.

Mostly independent of G4, except tests that now assert i18n keys must ship with G4.
`intelligent-home-dock.tsx` CelePalm wording is **Requires founder review** and should not ride along silently.

### G8 — Guide catalog sync

Modified Guide catalog/completeness plus G5 scanner honesty copy. Depends on G4 Guide i18n modules if those catalog UIs were localized in the same dirty pass (they were).

### G9 — A12B gates + CI

Paths: `.github/workflows/ci.yml`, `package.json`, `src/quality/__tests__/assignment-12b-gates.test.ts`.

Depends on: G3 `docs/engineering/assignment-12b/` (the gate test reads those markdown files). Independent of G1, but CI still fails on G1 first.

### G10 — Icons

Founder-gated. Do not merge into the global registry without approval.

### G11 — Generated `.next-*` dirs and route inventory

Do not commit `.next-*`. `src/quality/route-inventory.json` is generated; commit only with an intentional quality-inventory review.

### G12 — Artifacts

Preserve on disk. Default: do not commit. Some historical `artifacts/` trees are already tracked; new untracked trees include packaging extracts with `node_modules`.

### G13 — Local typecheck includes

`tsconfig.json` and `artifacts/typecheck*.tsconfig.json`. Revert or leave uncommitted.

### G14 — Never-commit stores

See next section.

## Dependencies between groups

```
G1 CI modules  -->  GitHub typecheck of HEAD
G1 + G4 i18n   -->  working-tree typecheck of localized invitation/Guide UI
G4 catalogs + untracked i18n helpers  -->  every localized TSX in G4/G6/G8
G3 assignment-12b docs  -->  G9 gate test + ci.yml
G5 scanner libs  -->  upload route + admin media-scans API + CeleMe admin UI
G6 billing API  -->  settings-hub billing UI
G3b migration  -->  Gate B (founder) before production; not a preview rebuild by itself
G2 packaging scripts  -->  memory/swap gate before packaging extract
G10 icons  -->  founder approval
G11/G12/G13/G14  -->  never required for product commits; preserve on disk
```

## Paths that must NEVER be committed

These are present on disk even when `.gitignore` keeps some of them out of porcelain.

| Path | Why | In porcelain? |
|---|---|---|
| `.env` | Live secrets / local credentials | No (gitignored) |
| `.env.local`, `.env.production`, `.env*.local` | Secrets | No if present |
| `prisma/ci.db`, `prisma/dev.db`, `prisma/integration-test.db` and `*-wal`/`*-shm`/`*-journal` | SQLite customer/lab data | No (gitignored) |
| `prisma/production.db` | Production DB lives on the production tree; never copy here or commit | Not in this worktree porcelain |
| `/dev.db` root copies | SQLite | gitignored |
| `artifacts/acceptance-lab-credentials.txt` | Founder acceptance credentials | gitignored if present |
| `artifacts/prisma-runtime/*.db` | Lab SQLite copies inside `?? artifacts/prisma-runtime/` | Directory is dirty; **never commit** |
| `artifacts/asset-preservation/**/database/*` including `env.enc` and `integration-test.db` | Encrypted env + DB snapshot | Directory is dirty; **never commit** |
| `credentials.json`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `**/secrets/**` | Secrets | gitignored |
| `.backups/` | Invitation uniqueLink bearer tokens | gitignored |
| Untracked `.next-*` trees | Build output; may embed env | Yes; **never commit** |
| `artifacts/p0-packaging-2026-12-19/`, `artifacts/p0-ci-recovery-2026-12-19/` | Packaging extracts with runtime + `node_modules` | Yes; **never commit** |

`.env.example` is dirty and contains **commented** preview origin examples only. It is not a secret file, but it is not a substitute for `.env`.

## Preservation

- No path in this inventory was staged, committed, reset, cleaned, stashed, or checked out.
- Production `:3001` was not touched.
- Customer databases were not opened for write.
- Generated and sensitive trees remain on disk.

## Every dirty porcelain path

| # | Status | Path | Class | Group | Notes |
|---:|---|---|---|---|---|
| 1 | `M` | `.env.example` | Documentation | G2 A14 leftovers | Commented preview-only CELEVENTIC_APP_ENV / CELEVENTIC_PREVIEW_ORIGIN examples. Not a live secret. |
| 2 | `M` | `.github/workflows/ci.yml` | Required dependency | G9 A12B gates + CI | Adds route-inventory/journey tests and npm run test:assignment-12b. |
| 3 | `M` | `design/icons/celeme-bubble.svg` | Requires founder review | G10 icons | CeleMe mark redraw. Icon registry replacement is a separate founder-approved workstream. |
| 4 | `M` | `docs/ECOSYSTEM_ARCHITECTURE.md` | Documentation | G3 standards + assignment docs | Points to consolidation standards and service ownership. |
| 5 | `M` | `docs/ECOSYSTEM_FEATURE_REGISTRY.md` | Documentation | G3 standards + assignment docs | Marks legacy readiness vocabulary and consolidation process mandate. |
| 6 | `M` | `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` | Documentation | G3 standards + assignment docs | Adds consolidation precedence note. |
| 7 | `M` | `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md` | Documentation | G3 standards + assignment docs | Adds Assignment 12B permanent release-gate section. |
| 8 | `M` | `package.json` | Required dependency | G9 A12B gates + CI | Adds test:assignment-12b; serializes test:financial. Depends on untracked src/quality/__tests__/assignment-12b-gates.test.ts. |
| 9 | `M` | `scripts/ci-package-build-artifact.mjs` | Bug fix | G2 A14 leftovers | Restores relative node_modules/.bin symlinks after packaging copy. A14 SOURCE_INVENTORY leftover; uncommitted. |
| 10 | `M` | `scripts/ci-verify-artifact-portability.mjs` | Bug fix | G2 A14 leftovers | Asserts extracted next binary stays inside packaged runtime. |
| 11 | `M` | `scripts/seed-founder-acceptance.ts` | Bug fix | G7 defect corrections | Seeds PUBLIC access and named cover roles for the founder Memory Book. |
| 12 | `M` | `src/app/admin/celeme/admin-celeme-client.tsx` | Incomplete feature | G5 media scanner | Admin scan queue UI is wired to /api/admin/media-scans, but copy lives in a local EN/FR/zh map rather than shared i18n. |
| 13 | `M` | `src/app/admin/guides/[id]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 14 | `M` | `src/app/admin/guides/admin-guides-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 15 | `M` | `src/app/admin/guides/coverage/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 16 | `M` | `src/app/api/admin/qr-branding/route.ts` | Bug fix | G7 defect corrections | Switches GET/PUT to requireAdminSession and 403. |
| 17 | `M` | `src/app/api/guide/assistant/route.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 18 | `M` | `src/app/api/guides/search/route.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 19 | `M` | `src/app/api/invite/wishes/route.ts` | Bug fix | G7 defect corrections | Guests must prove invitation access; organizers may post event-wide. |
| 20 | `M` | `src/app/api/settings/billing/route.ts` | Completed feature awaiting commit | G6 billing hub | Returns plan limits, recent payments, CeleYou cards, and event-wallet aggregates for the settings billing hub. |
| 21 | `M` | `src/app/api/v2/media/upload/route.ts` | Completed feature awaiting commit | G5 media scanner | Always PENDING_SCAN; invokes processPrivateMediaAssetScan fail-closed. |
| 22 | `M` | `src/app/dashboard/ai-planner/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 23 | `M` | `src/app/dashboard/bookings/organizer-bookings-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 24 | `M` | `src/app/dashboard/bookings/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 25 | `M` | `src/app/dashboard/campaigns/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 26 | `M` | `src/app/dashboard/celebusiness/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 27 | `M` | `src/app/dashboard/celepocket/calendar/calendar-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 28 | `M` | `src/app/dashboard/celepocket/calendar/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 29 | `M` | `src/app/dashboard/commerce/catalog/catalog-manager-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 30 | `M` | `src/app/dashboard/commerce/catalog/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 31 | `M` | `src/app/dashboard/commerce/store/fulfill-sandbox-sale-button.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 32 | `M` | `src/app/dashboard/commerce/store/merchant-store-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 33 | `M` | `src/app/dashboard/commerce/store/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 34 | `M` | `src/app/dashboard/contributions/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 35 | `M` | `src/app/dashboard/design-studio/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 36 | `M` | `src/app/dashboard/discovery/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 37 | `M` | `src/app/dashboard/events/[id]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 38 | `M` | `src/app/dashboard/events/create/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 39 | `M` | `src/app/dashboard/events/events-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 40 | `M` | `src/app/dashboard/events/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 41 | `M` | `src/app/dashboard/flyers/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 42 | `M` | `src/app/dashboard/funeral/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 43 | `M` | `src/app/dashboard/getting-started/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 44 | `M` | `src/app/dashboard/gifts/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 45 | `M` | `src/app/dashboard/guests/import/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 46 | `M` | `src/app/dashboard/guests/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 47 | `M` | `src/app/dashboard/inspiration/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 48 | `M` | `src/app/dashboard/invitation-analytics/invitation-analytics-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 49 | `M` | `src/app/dashboard/invitations/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 50 | `M` | `src/app/dashboard/organizers/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 51 | `M` | `src/app/dashboard/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 52 | `M` | `src/app/dashboard/privacy-center/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 53 | `M` | `src/app/dashboard/qr-admission/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 54 | `M` | `src/app/dashboard/qr-admission/qr-admission-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 55 | `M` | `src/app/dashboard/qr-hub/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 56 | `M` | `src/app/dashboard/qr-hub/qr-hub-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 57 | `M` | `src/app/dashboard/qr/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 58 | `M` | `src/app/dashboard/quotes/organizer-quotes-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 59 | `M` | `src/app/dashboard/quotes/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 60 | `M` | `src/app/dashboard/scan/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 61 | `M` | `src/app/dashboard/seating/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 62 | `M` | `src/app/dashboard/settings/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 63 | `M` | `src/app/dashboard/ticketing/studio/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 64 | `M` | `src/app/dashboard/ticketing/venues/layouts/[layoutId]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 65 | `M` | `src/app/dashboard/ticketing/venues/layouts/[layoutId]/seat-map-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 66 | `M` | `src/app/dashboard/ticketing/venues/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 67 | `M` | `src/app/dashboard/ticketing/venues/venue-layouts-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 68 | `M` | `src/app/dashboard/tickets/manage/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 69 | `M` | `src/app/dashboard/tickets/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 70 | `M` | `src/app/dashboard/tickets/preview/[id]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 71 | `M` | `src/app/dashboard/vendor-portal/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 72 | `M` | `src/app/dashboard/vendor-portal/signup/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 73 | `M` | `src/app/dashboard/vendor-portal/vendor-portal-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 74 | `M` | `src/app/dashboard/vendors/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 75 | `M` | `src/app/dashboard/venues/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 76 | `M` | `src/app/dashboard/wallet/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 77 | `M` | `src/app/dashboard/workspace/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 78 | `M` | `src/app/globals.css` | Bug fix | G7 defect corrections | Cookie-consent padding on live invites; dark-mode dashboard ink remap. |
| 79 | `M` | `src/app/guide/[slug]/tutorial-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 80 | `M` | `src/app/invitations/create/[orderId]/studio/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 81 | `M` | `src/app/invitations/templates/[slug]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 82 | `M` | `src/app/invite/[link]/page.tsx` | Bug fix | G7 defect corrections | Calls notFound() before the branded loading shell so missing invites return HTTP 404. |
| 83 | `M` | `src/app/vendor-pass/[token]/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 84 | `M` | `src/app/vendor-pass/page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 85 | `M` | `src/components/admission/admission-conflict-review.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 86 | `M` | `src/components/admission/admission-scan-prompt.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 87 | `M` | `src/components/admission/admission-settings-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 88 | `M` | `src/components/admission/entry-pass-gate.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 89 | `M` | `src/components/admission/event-companion-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 90 | `M` | `src/components/admission/offline-gate-pack.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 91 | `M` | `src/components/celeventic-guide/celeventic-guide-home.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 92 | `M` | `src/components/celeventic-guide/contextual-help.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 93 | `M` | `src/components/celeventic-guide/first-time-help-banner.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 94 | `M` | `src/components/celeventic-guide/guest-contextual-help.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 95 | `M` | `src/components/celeventic-guide/guest-first-time-intro.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 96 | `M` | `src/components/celeventic-guide/guest-quick-actions.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 97 | `M` | `src/components/celeventic-guide/guide-assistant-chat.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 98 | `M` | `src/components/celeventic-guide/guide-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 99 | `M` | `src/components/celeventic-guide/guide-embed.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 100 | `M` | `src/components/celeventic-guide/guide-faq-accordion.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 101 | `M` | `src/components/celeventic-guide/guide-feedback.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 102 | `M` | `src/components/celeventic-guide/guide-home-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 103 | `M` | `src/components/celeventic-guide/journey-preview-strip.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 104 | `M` | `src/components/celeventic-guide/journey-walkthrough-teaser.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 105 | `M` | `src/components/celeventic-guide/start-here-journeys.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 106 | `M` | `src/components/dashboard/dashboard-page-shell.tsx` | Bug fix | G7 defect corrections | Uses page-heading / page-subtitle tokens for shell contrast. |
| 107 | `M` | `src/components/dashboard/flyer-studio-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 108 | `M` | `src/components/dashboard/intelligent-home-dock.tsx` | Requires founder review | G7 defect corrections | Changes CelePalm copy from 'stays gated' to 'premium add-on'. Honesty/gating claim needs founder confirmation. |
| 109 | `M` | `src/components/dashboard/my-invitations-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 110 | `M` | `src/components/dashboard/recent-events-list.tsx` | Bug fix | G7 defect corrections | Allows event titles to wrap on narrow layouts. |
| 111 | `M` | `src/components/dashboard/ticketing-studio-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 112 | `M` | `src/components/digital-business-card/celeyou-username-field.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 113 | `M` | `src/components/digital-business-card/celeyou-username-settings.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 114 | `M` | `src/components/events/event-info-editor.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 115 | `M` | `src/components/events/event-overview-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 116 | `M` | `src/components/events/event-qr-branding.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 117 | `M` | `src/components/experience/event-day-banner.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 118 | `M` | `src/components/experience/luxury-fashion/fashion-folio-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 119 | `M` | `src/components/experience/luxury-fashion/luxury-fashion-opening-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 120 | `M` | `src/components/experience/opening-experience-router.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 121 | `M` | `src/components/experience/palace-entrance-reveal.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 122 | `M` | `src/components/forms/form-draft-status-bar.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 123 | `M` | `src/components/gifts/gift-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 124 | `M` | `src/components/gifts/gift-wallet-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 125 | `M` | `src/components/guest-import/bulk-import-wizard.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 126 | `M` | `src/components/guest-import/column-mapping-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 127 | `M` | `src/components/guest-import/general-passes-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 128 | `M` | `src/components/guest-import/import-history-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 129 | `M` | `src/components/guest-import/import-preview-table.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 130 | `M` | `src/components/guest-import/request.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 131 | `M` | `src/components/guest-portal/calendar-actions-menu.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 132 | `M` | `src/components/guest-portal/cinematic-invitation-spotlight.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 133 | `M` | `src/components/guest-portal/gift-qr-box.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 134 | `M` | `src/components/guest-portal/guest-invitation-portal.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 135 | `M` | `src/components/guest-portal/guest-pass-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 136 | `M` | `src/components/guest-portal/guest-portal-action-button.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 137 | `M` | `src/components/guest-portal/guest-wishes-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 138 | `M` | `src/components/guest-portal/hero-layout-views.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 139 | `M` | `src/components/guest-portal/invitation-feature-dock.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 140 | `M` | `src/components/guest-portal/invitation-memory-album-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 141 | `M` | `src/components/guest-portal/invite-quick-chips.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 142 | `M` | `src/components/guest-portal/set-reminder-button.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 143 | `M` | `src/components/guest-portal/themed-save-date-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 144 | `M` | `src/components/guest-portal/venue-map-embed.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 145 | `M` | `src/components/guest-search/admission-identity-audit-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 146 | `M` | `src/components/guest-search/guest-result-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 147 | `M` | `src/components/guest-search/guest-tag-picker.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 148 | `M` | `src/components/guest-search/party-allowance-field.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 149 | `M` | `src/components/guest-search/quick-create-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 150 | `M` | `src/components/guest-search/smart-guest-search.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 151 | `M` | `src/components/invitation-blocks/block-views.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 152 | `M` | `src/components/invitation-mvp/template-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 153 | `M` | `src/components/invitation-os/reveal/archway-reveal.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 154 | `M` | `src/components/invitation-os/reveal/candle-light-reveal.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 155 | `M` | `src/components/invitation-os/reveal/magazine-page-turn-reveal.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 156 | `M` | `src/components/invitation-pages/blocks/add-to-calendar-block.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 157 | `M` | `src/components/invitation-pages/blocks/countdown-block.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 158 | `M` | `src/components/invitation-pages/blocks/smart-map-block.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 159 | `M` | `src/components/invitation-pages/blocks/viral-footer-block.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 160 | `M` | `src/components/invitation-pages/closing-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 161 | `M` | `src/components/invitation-pages/cover-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 162 | `M` | `src/components/invitation-pages/details-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 163 | `M` | `src/components/invitation-pages/guest-wishes-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 164 | `M` | `src/components/invitation-pages/memorial-map-preview.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 165 | `M` | `src/components/invitation-pages/rsvp-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 166 | `M` | `src/components/invitation-pages/story-tribute-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 167 | `M` | `src/components/invitation-pages/venue-map-page.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 168 | `M` | `src/components/invitation-studio/invitation-studio-hub.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 169 | `M` | `src/components/invitation-studio/studio-canvas.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 170 | `M` | `src/components/invitation-studio/studio-layers-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 171 | `M` | `src/components/invitation-studio/studio-properties-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 172 | `M` | `src/components/invitation-studio/studio-publish-checklist.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 173 | `M` | `src/components/invitation-studio/studio-scenes-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 174 | `M` | `src/components/invitation-studio/studio-toolbar.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 175 | `M` | `src/components/invitation-studio/studio-versions-menu.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 176 | `M` | `src/components/invitation/experience3/experience3-shell.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 177 | `M` | `src/components/invitation/experience3/ix3-baby-shower.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 178 | `M` | `src/components/invitation/experience3/ix3-birthday-celebration.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 179 | `M` | `src/components/invitation/experience3/ix3-brand-launch.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 180 | `M` | `src/components/invitation/experience3/ix3-concert-night.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 181 | `M` | `src/components/invitation/experience3/ix3-corporate-gala.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 182 | `M` | `src/components/invitation/experience3/ix3-editorial-wedding.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 183 | `M` | `src/components/invitation/experience3/ix3-family-template.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 184 | `M` | `src/components/invitation/experience3/ix3-graduation.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 185 | `M` | `src/components/invitation/experience3/ix3-heritage-marriage.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 186 | `M` | `src/components/invitation/experience3/ix3-memorial.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 187 | `M` | `src/components/invitation/experience3/modules/editorial-lockups.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 188 | `M` | `src/components/invitation/experience3/modules/essentials-timeline.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 189 | `M` | `src/components/invitation/experience3/modules/event-countdown.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 190 | `M` | `src/components/invitation/experience3/modules/feature-strips.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 191 | `M` | `src/components/invitation/experience3/modules/opening-gate.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 192 | `M` | `src/components/invitation/experience3/modules/shower-moments.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 193 | `M` | `src/components/invitation/inspiration-insights.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 194 | `M` | `src/components/invitation/invitation-gallery-display.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 195 | `M` | `src/components/invitation/invitation-studio-preview.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 196 | `M` | `src/components/invitation/live-template-catalog-grid.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 197 | `M` | `src/components/invitation/media-uploader.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 198 | `M` | `src/components/invitation/place-card-editor-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 199 | `M` | `src/components/invitation/place-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 200 | `M` | `src/components/invitation/public-design-studio-collection.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 201 | `M` | `src/components/invitation/public-templates-catalog.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 202 | `M` | `src/components/invitation/shared/invitation-actions.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 203 | `M` | `src/components/invitation/shared/invitation-rsvp-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 204 | `M` | `src/components/invitation/templates/arch-green.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 205 | `M` | `src/components/invitation/templates/aurelia-couple-album.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 206 | `M` | `src/components/invitation/templates/aurelia-editorial-wedding.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 207 | `M` | `src/components/invitation/templates/aurelia-gift-checkout.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 208 | `M` | `src/components/invitation/templates/aurelia-memory-album.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 209 | `M` | `src/components/invitation/templates/boho-hexagon.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 210 | `M` | `src/components/invitation/templates/cinematic-layouts.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 211 | `M` | `src/components/invitation/templates/classic-gold.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 212 | `M` | `src/components/invitation/templates/custom-media.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 213 | `M` | `src/components/invitation/templates/floral-garden.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 214 | `M` | `src/components/invitation/templates/forever-afaris-wedding.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 215 | `M` | `src/components/invitation/templates/glass-acrylic.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 216 | `M` | `src/components/invitation/templates/luxury-fashion-flagship.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 217 | `M` | `src/components/invitation/templates/luxury-fashion/editorial-lookbook.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 218 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-boutique-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 219 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-campaign-hero.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 220 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-editorial-index.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 221 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-film-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 222 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-finale.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 223 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-flyer-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 224 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-invitation-cover.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 225 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-launch-countdown.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 226 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-maps-preview.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 227 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-rsvp-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 228 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-share-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 229 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-social-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 230 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-store-browse.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 231 | `M` | `src/components/invitation/templates/luxury-fashion/fashion-vision-store.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 232 | `M` | `src/components/invitation/templates/luxury-fashion/luxury-location-scene.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 233 | `M` | `src/components/invitation/templates/luxury-rings.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 234 | `M` | `src/components/invitation/templates/passport-luxe.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 235 | `M` | `src/components/invitation/templates/rustic-lace.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 236 | `M` | `src/components/invitation/templates/seraphine-hourglass.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 237 | `M` | `src/components/invitation/templates/traditional-marriage-ceremony.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 238 | `M` | `src/components/invitation/templates/traditional-marriage-countdown.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 239 | `M` | `src/components/invitation/templates/traditional-marriage-gallery.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 240 | `M` | `src/components/invitation/templates/traditional-marriage-journey.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 241 | `M` | `src/components/invitation/templates/traditional-marriage-respond.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 242 | `M` | `src/components/invitation/templates/traditional-marriage-thank-you.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 243 | `M` | `src/components/invitations/invitation-audio-controls.tsx` | Bug fix | G7 defect corrections | Offsets audio controls below the invite header safe area. |
| 244 | `M` | `src/components/landing/celepocket-mark-icon.tsx` | Requires founder review | G10 icons | Replaces registry-based CelePocket mark with an inline SVG. |
| 245 | `M` | `src/components/layout/dashboard-sidebar.tsx` | Bug fix | G7 defect corrections | Brand mark returns to public home, not /dashboard. |
| 246 | `M` | `src/components/layout/dashboard-topbar.tsx` | Bug fix | G7 defect corrections | Moves compact shortcut cluster to 2xl. |
| 247 | `M` | `src/components/layout/header.tsx` | Bug fix | G7 defect corrections | Header overflow and icon visibility at 2xl. |
| 248 | `M` | `src/components/layout/logo.tsx` | Bug fix | G7 defect corrections | Logo always targets public landing with home aria-label. |
| 249 | `M` | `src/components/memory/live-album-experience.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 250 | `M` | `src/components/memorybook-reader/page-surface.tsx` | Bug fix | G7 defect corrections | Uses coverRoleBlock so older covers are not blank. |
| 251 | `M` | `src/components/qr/admission-scan-feedback.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 252 | `M` | `src/components/qr/qr-logo-size-control.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 253 | `M` | `src/components/seating/guest-seating-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 254 | `M` | `src/components/seating/seating-studio-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 255 | `M` | `src/components/seating/seating-table-visual.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 256 | `M` | `src/components/seating/table-inspector.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 257 | `M` | `src/components/seating/venue-feature-inspector.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 258 | `M` | `src/components/seating/zone-manager.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 259 | `M` | `src/components/settings/settings-hub-client.tsx` | Completed feature awaiting commit | G6 billing hub | Billing hub UI consumes the expanded billing payload; also localized. Commit with G6 and i18n catalogs. |
| 260 | `M` | `src/components/settings/settings-tabs.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 261 | `M` | `src/components/settings/two-factor-settings.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 262 | `M` | `src/components/ticketing-studio/ticket-catalogue-client.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 263 | `M` | `src/components/ticketing-studio/ticket-template-library.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 264 | `M` | `src/components/ui/button.tsx` | Bug fix | G7 defect corrections | Dark variants for ghost and link buttons. |
| 265 | `M` | `src/components/vendor-pass/vendor-entry-log.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 266 | `M` | `src/components/vendor-pass/vendor-pass-card.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 267 | `M` | `src/components/vendor-pass/vendor-pass-public-actions.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 268 | `M` | `src/components/vendor-pass/vendor-team-passes-panel.tsx` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 269 | `M` | `src/lib/auth/password-reset.ts` | Bug fix | G2 A14 leftovers | Accepts configured preview origin when building password-reset links (A14-02 related). |
| 270 | `M` | `src/lib/authorization/__tests__/admin-policy.test.ts` | Bug fix | G7 defect corrections | Asserts QR branding admin session gate. |
| 271 | `M` | `src/lib/celeventic-guide/__tests__/guide-assistant.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 272 | `M` | `src/lib/celeventic-guide/__tests__/guide-completeness.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 273 | `M` | `src/lib/celeventic-guide/__tests__/guide-platform.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 274 | `M` | `src/lib/celeventic-guide/__tests__/invite-guest-help-fab.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 275 | `M` | `src/lib/celeventic-guide/catalog-completeness.ts` | Completed feature awaiting commit | G8 Guide sync | Guide copy now states attachments stay unavailable until screening marks them clean; QR logo admin note. |
| 276 | `M` | `src/lib/celeventic-guide/catalog.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 277 | `M` | `src/lib/celeventic-guide/context-map.ts` | Completed feature awaiting commit | G2 A14 leftovers | Adds /venues and /qr/scan contextual Guide routes (A14-05/A14-06 Guide sync). |
| 278 | `M` | `src/lib/celeventic-guide/guest-catalog.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 279 | `M` | `src/lib/celeventic-guide/guide-assistant-knowledge.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 280 | `M` | `src/lib/digital-business-card/__tests__/admin-services-catalog.test.ts` | Bug fix | G7 defect corrections | Reads nav source instead of importing getFilteredNavSections. |
| 281 | `M` | `src/lib/digital-business-card/__tests__/digital-business-card.test.ts` | Bug fix | G7 defect corrections | Updates padding class assertion after layout class change. |
| 282 | `M` | `src/lib/experience/__tests__/aurelia-editorial-wedding.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 283 | `M` | `src/lib/experience/luxury-fashion/__tests__/femmora-flagship.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 284 | `M` | `src/lib/guest-search/__tests__/rsvp-self-registration.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 285 | `M` | `src/lib/guest-search/open-host-invitation.ts` | Bug fix | G7 defect corrections | Personal guest cards stay closed even when the guest name contains words such as wedding. |
| 286 | `M` | `src/lib/i18n/default-translations.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 287 | `M` | `src/lib/i18n/extra-translations.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 288 | `M` | `src/lib/i18n/zh-messages.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 289 | `M` | `src/lib/icons/registry.ts` | Requires founder review | G10 icons | CeleMe and CelePocket mark path changes. Do not merge without founder approval. |
| 290 | `M` | `src/lib/invitation-templates.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 291 | `M` | `src/lib/invitation/__tests__/guest-wish-isolation.test.ts` | Bug fix | G7 defect corrections | Asserts invitation-not-found throw on create. |
| 292 | `M` | `src/lib/invitation/__tests__/invite-error-recovery.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 293 | `M` | `src/lib/invitation/__tests__/preview-wish-wall.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 294 | `M` | `src/lib/invitation/__tests__/render-determinism.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 295 | `M` | `src/lib/invitation/__tests__/rsvp-party-slots.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 296 | `M` | `src/lib/invitation/guest-portal-actions.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 297 | `M` | `src/lib/invitation/rsvp-party-slots.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 298 | `M` | `src/lib/invitation/studio3/reference-definitions.ts` | Bug fix | G2 A14 leftovers | Darkens wedding/funeral muted ink (A14-08 contrast source). |
| 299 | `M` | `src/lib/invite-blueprints/__tests__/funeral-invitation-copy.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 300 | `M` | `src/lib/invite-blueprints/funeral-invitation-copy.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 301 | `M` | `src/lib/qr-hub/__tests__/vendor-token.test.ts` | Bug fix | G7 defect corrections | Sets a test VENDOR_ACCESS_SECRET when env secrets are absent. |
| 302 | `M` | `src/quality/discover-routes.ts` | Bug fix | G7 defect corrections | Classifies /vendor-pass routes as public/api for inventory. |
| 303 | `M` | `src/quality/route-inventory.json` | Generated artifact | G11 quality inventory | Regenerated route inventory (~1353 lines changed). Review before commit with discover-routes.ts. |
| 304 | `M` | `src/server/memorybook/__tests__/policy.test.ts` | Bug fix | G7 defect corrections | Covers public_link normalization. |
| 305 | `M` | `src/server/memorybook/policy.ts` | Bug fix | G7 defect corrections | Normalizes legacy public_link access mode to PUBLIC. |
| 306 | `M` | `src/services/celeventic-guide/__tests__/public-guide-list.test.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 307 | `M` | `src/services/celeventic-guide/guide-assistant.service.ts` | Completed feature awaiting commit | G4 i18n modules | Working-tree localization and companion UI/lib change for EN/FR/zh. Browser EN/FR/zh verification of every surface is still pending; this is source inventory, not VERIFIED. |
| 308 | `M` | `src/services/invitation-os/invitation-analytics.service.ts` | Bug fix | G7 defect corrections | Includes organizer-owned events/invitations even when no store orders exist. |
| 309 | `M` | `src/services/invitations/guest-wish.service.ts` | Bug fix | G7 defect corrections | Rejects cross-event invitationId/guestId instead of dropping them. |
| 310 | `M` | `src/services/tickets/__tests__/tix1-4-acceptance.test.ts` | Bug fix | G7 defect corrections | Enables issuance entitlement and stops deleting unrelated venue layouts. |
| 311 | `M` | `src/services/tickets/__tests__/tix1-ticket-offers.test.ts` | Bug fix | G7 defect corrections | Enables issuance entitlement so offer tests can run. |
| 312 | `M` | `tsconfig.json` | Temporary file | G13 local typecheck includes | Adds local NEXT_DIST_DIR type globs (.next-a01-promote, .next-creative-promote). Do not commit as product source. |
| 313 | `??` | `.cursor/` | Documentation | G3 standards + assignment docs | Untracked always-on Cursor rules (4 files). gitignore un-ignores .cursor/rules/**. Directory contains 4 files. |
| 314 | `??` | `.next-a01-promote.dev-overwrite-20261219T0120Z/` | Generated artifact | G11 generated .next-* dirs | Overwrite snapshot of .next-a01-promote. Generated build debris. Directory contains 129 files. |
| 315 | `??` | `.next-a01-promote/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 3916 files. |
| 316 | `??` | `.next-a12-candidate-cb952d54-20261219T011702Z/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 2913 files. |
| 317 | `??` | `.next-a12-candidate/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 2902 files. |
| 318 | `??` | `.next-browser-accept/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 356 files. |
| 319 | `??` | `.next-comp-http/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 166 files. |
| 320 | `??` | `.next-creative-promote/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 29 files. |
| 321 | `??` | `.next-integration-promote-ee67308b-20261218T144922Z/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 2821 files. |
| 322 | `??` | `.next-integration-promote-ee67308b-20261218T145218Z-lite/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 2821 files. |
| 323 | `??` | `.next-invite-fresh/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 247 files. |
| 324 | `??` | `.next-invite-journey/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 269 files. |
| 325 | `??` | `.next-invite-modes/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 357 files. |
| 326 | `??` | `.next-invite-open/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 237 files. |
| 327 | `??` | `.next-invite-rsvp/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 248 files. |
| 328 | `??` | `.next-pages-compile/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 4657 files. |
| 329 | `??` | `.next-ticket-accept/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 263 files. |
| 330 | `??` | `.next-ticket-preview-a01/` | Generated artifact | G11 generated .next-* dirs | Alternate NEXT_DIST_DIR / candidate build output. Not gitignored except some sibling names. Never commit. Directory contains 111 files. |
| 331 | `??` | `artifacts/artifacts/` | Duplicate or obsolete implementation | G12 artifacts | Nested prisma-iso client dump under artifacts/artifacts. Duplicate of local Prisma generate output. Directory contains 27 files. |
| 332 | `??` | `artifacts/asset-preservation/` | Sensitive configuration | G14 never-commit evidence stores | Contains integration-test.db and env.enc. Never commit. Directory contains 12 files. |
| 333 | `??` | `artifacts/assignment-08-release-engineering/scoped-commit-plan/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 3 files. |
| 334 | `??` | `artifacts/assignment-10-celepalm-mobile/supplier-inquiries/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 3 files. |
| 335 | `??` | `artifacts/assignment-10-celepalm-mobile/technology-evaluation-2026-12-18-execution.md` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 336 | `??` | `artifacts/assignment-11-release-infrastructure/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 10 files. |
| 337 | `??` | `artifacts/assignment-12-master-acceptance/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 352 files. |
| 338 | `??` | `artifacts/assignment-12b/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 21 files. |
| 339 | `??` | `artifacts/assignment-15/` | Generated artifact | G3 A15 docs | A15 evidence README and public-link regression capture. Evidence, not source. Directory contains 2 files. |
| 340 | `??` | `artifacts/celepocket-workflow/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 4 files. |
| 341 | `??` | `artifacts/commercial-production-readiness/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 18 files. |
| 342 | `??` | `artifacts/compare-signed-in.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 343 | `??` | `artifacts/compare-signed-in.txt` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 344 | `??` | `artifacts/core-ecosystem-2026-12-18/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 14 files. |
| 345 | `??` | `artifacts/creative-review/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 206 files. |
| 346 | `??` | `artifacts/dev-preview/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 4 files. |
| 347 | `??` | `artifacts/final-founder-assessment/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 27 files. |
| 348 | `??` | `artifacts/final-security-clearance-2026-12-18/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 41 files. |
| 349 | `??` | `artifacts/founder-audit/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 79 files. |
| 350 | `??` | `artifacts/founder-execution-2026-12-18/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 50 files. |
| 351 | `??` | `artifacts/founder-matrix-run.mjs` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 352 | `??` | `artifacts/git-recovery/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 12 files. |
| 353 | `??` | `artifacts/icon-proposals/` | Requires founder review | G10 icons | Icon proposal screenshots. Not approved for global registry replacement. Directory contains 4 files. |
| 354 | `??` | `artifacts/landing-review/73980204/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 25 files. |
| 355 | `??` | `artifacts/landing-review/bca75855/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 20 files. |
| 356 | `??` | `artifacts/landing-review/pending/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 26 files. |
| 357 | `??` | `artifacts/ledger-check.mts` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 358 | `??` | `artifacts/login-failure.txt` | Generated artifact | G12 artifacts | Login-page capture. Generated evidence; inspect for credentials before any archive commit. |
| 359 | `??` | `artifacts/memorybook-acceptance/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 3 files. |
| 360 | `??` | `artifacts/p0-ci-recovery-2026-12-19/` | Generated artifact | G12 artifacts | Packaging extract includes copied runtime trees and node_modules. Generated artifact; never a product commit. Directory contains 58272 files. |
| 361 | `??` | `artifacts/p0-execution-2026-12-18T2344Z/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 1 files. |
| 362 | `??` | `artifacts/p0-packaging-2026-12-19/` | Generated artifact | G12 artifacts | Packaging extract includes copied runtime trees and node_modules. Generated artifact; never a product commit. Directory contains 58224 files. |
| 363 | `??` | `artifacts/prisma-iso/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 1 files. |
| 364 | `??` | `artifacts/prisma-runtime/` | Sensitive configuration | G14 never-commit evidence stores | Contains acceptance.db and integration-test.before.db SQLite copies. Directory contains 30 files. |
| 365 | `??` | `artifacts/runtime-browser-acceptance.mjs` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 366 | `??` | `artifacts/runtime-browser-report.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 367 | `??` | `artifacts/ticket-acceptance/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 5 files. |
| 368 | `??` | `artifacts/ticket-preview-a01/.chrome-libs/` | Temporary file | G12 artifacts | Local Chrome library dump used for headless capture. Directory contains 33 files. |
| 369 | `??` | `artifacts/ticket-preview-a01/01-catalogue.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 370 | `??` | `artifacts/ticket-preview-a01/02-public-preview-desktop.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 371 | `??` | `artifacts/ticket-preview-a01/03-preview-landscape.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 372 | `??` | `artifacts/ticket-preview-a01/04-preview-fullscreen.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 373 | `??` | `artifacts/ticket-preview-a01/05-use-template-login.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 374 | `??` | `artifacts/ticket-preview-a01/06-preview-mobile.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 375 | `??` | `artifacts/ticket-preview-a01/07-creative-review.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 376 | `??` | `artifacts/ticket-preview-a01/08-review-sporting-style.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 377 | `??` | `artifacts/ticket-preview-a01/09-review-issued-fixture.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 378 | `??` | `artifacts/ticket-preview-a01/10-guest-retrieve.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 379 | `??` | `artifacts/ticket-preview-a01/11-guide.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 380 | `??` | `artifacts/ticket-preview-a01/12-reduced-motion.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 381 | `??` | `artifacts/ticket-preview-a01/13-continue-preview.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 382 | `??` | `artifacts/ticket-preview-a01/14-continue-review.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 383 | `??` | `artifacts/ticket-preview-a01/15-continue-guest.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 384 | `??` | `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.tar.gz` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 385 | `??` | `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 386 | `??` | `artifacts/ticket-preview-a01/browser-results-preview.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 387 | `??` | `artifacts/ticket-preview-a01/browser-results.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 388 | `??` | `artifacts/ticket-preview-a01/pack/design-preview-reject.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 389 | `??` | `artifacts/ticket-preview-a01/pack/exports/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 34 files. |
| 390 | `??` | `artifacts/ticket-preview-a01/pack/issuance-admission.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 391 | `??` | `artifacts/ticket-preview-a01/pack/mobile/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 8 files. |
| 392 | `??` | `artifacts/ticket-preview-a01/pack/recordings/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 8 files. |
| 393 | `??` | `artifacts/ticket-preview-a01/pack/screenshots/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 42 files. |
| 394 | `??` | `artifacts/ticket-preview-a01/pack/studio-acceptance.json` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 395 | `??` | `artifacts/ticket-preview-a01/pack/studio/01-catalogue.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 396 | `??` | `artifacts/ticket-preview-a01/pack/studio/02-public-preview.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 397 | `??` | `artifacts/ticket-preview-a01/pack/studio/03-login.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 398 | `??` | `artifacts/ticket-preview-a01/pack/studio/04-studio.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 399 | `??` | `artifacts/ticket-preview-a01/pack/studio/05-customized.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 400 | `??` | `artifacts/ticket-preview-a01/pack/studio/06-preview-as-guest.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 401 | `??` | `artifacts/ticket-preview-a01/pack/studio/07-saved.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 402 | `??` | `artifacts/ticket-preview-a01/pack/studio/08-refresh-restore.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 403 | `??` | `artifacts/ticket-preview-a01/pack/studio/09-preview-again.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 404 | `??` | `artifacts/ticket-preview-a01/pack/studio/error.png` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 405 | `??` | `artifacts/ticketing-creative/CELEVENTIC-TICKETING-CREATIVE-FLAGSHIP-REVIEW.tar.gz` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 406 | `??` | `artifacts/ticketing-creative/CELEVENTIC-TICKETING-CREATIVE-FLAGSHIP-REVIEW.zip` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 407 | `??` | `artifacts/ticketing-creative/boards/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 12 files. |
| 408 | `??` | `artifacts/ticketing-creative/pack/CAPTURED_AT.txt` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 409 | `??` | `artifacts/ticketing-creative/pack/GIT_HEAD.txt` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. |
| 410 | `??` | `artifacts/ticketing-creative/pack/boards/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 1 files. |
| 411 | `??` | `artifacts/ticketing-creative/pack/comparisons/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 121 files. |
| 412 | `??` | `artifacts/ticketing-creative/pack/exports/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 29 files. |
| 413 | `??` | `artifacts/ticketing-review/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 13 files. |
| 414 | `??` | `artifacts/ticketing-studio-phase1/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 39 files. |
| 415 | `??` | `artifacts/ticketing-studio-phase2/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 148 files. |
| 416 | `??` | `artifacts/typecheck-shared.tsconfig.json` | Temporary file | G13 local typecheck includes | Shared isolated typecheck tsconfig. |
| 417 | `??` | `artifacts/typecheck.tsconfig.json` | Temporary file | G13 local typecheck includes | Isolated typecheck tsconfig used during A15 diagnostics. |
| 418 | `??` | `artifacts/weekly-acceptance/` | Generated artifact | G12 artifacts | Local verification, packaging, browser, or packaging-extract evidence. Not product source. Review for embedded DBs/secrets before any selective commit. Directory contains 423 files. |
| 419 | `??` | `docs/acceptance/FOUNDER_ACCEPTANCE_PREVIEW.md` | Documentation | G3 standards + assignment docs | Untracked founder preview acceptance notes. |
| 420 | `??` | `docs/acceptance/FOUNDER_HETZNER_PREVIEW_GUIDE.md` | Documentation | G3 standards + assignment docs | Untracked Hetzner preview guide. |
| 421 | `??` | `docs/engineering/assignment-12/` | Documentation | G3 standards + assignment docs | Untracked Assignment 12 deliverable set (18 files). Directory contains 18 files. |
| 422 | `??` | `docs/engineering/assignment-12b/` | Documentation | G3 standards + assignment docs | Untracked Assignment 12B constitution and inventories. Required by G9 gate test. Directory contains 17 files. |
| 423 | `??` | `docs/engineering/assignment-13/` | Intentionally deferred functionality | G3 standards + assignment docs | Assignment 13 CeleMe remains QUEUED — not started. Docs record the queue; they are not live product. Directory contains 2 files. |
| 424 | `??` | `docs/engineering/assignment-15/` | Documentation | G3 A15 docs | Untracked Assignment 15 runbooks and this inventory. No production deploy claimed. Directory contains 17 files. |
| 425 | `??` | `docs/progress/PUSH_STATE_feature-celepalm-rnd.md` | Duplicate or obsolete implementation | G3 standards + assignment docs | Stale 14 Dec 2026 note for a sibling worktree branch feature/celepalm-rnd. Not current integration state. |
| 426 | `??` | `prisma/migrations/20261221123000_release_b_schema_parity/` | Requires founder review | G3b schema parity migration | Additive Release B parity SQL. Isolated rehearsal done. Production apply requires Gate B. Do not execute on production. Directory contains 1 files. |
| 427 | `??` | `scripts/media-scan-worker.ts` | Completed feature awaiting commit | G5 media scanner | Isolated ClamAV worker. Marks CLEAN only after clamd OK. |
| 428 | `??` | `src/app/api/admin/media-scans/` | Completed feature awaiting commit | G5 media scanner | Admin GET snapshot / POST retry. Rejects markClean/forceClean. Directory contains 1 files. |
| 429 | `??` | `src/components/celeventic-guide/guide-home-hero.tsx` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 430 | `??` | `src/components/celeventic-guide/guide-support-footer.tsx` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 431 | `??` | `src/components/vendor-pass/vendor-pass-recovery.tsx` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 432 | `??` | `src/lib/admission/admission-chrome-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 433 | `??` | `src/lib/celeventic-guide/celeyou-help-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 434 | tracked | `src/lib/celeventic-guide/guest-guide-search.ts` | Required dependency | G1 CI modules | Capture-time `??`. Now on HEAD `52e048a3`. Remaining dirty Guide/i18n files may still import it. |
| 435 | `??` | `src/lib/celeventic-guide/guest-help-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 436 | `??` | `src/lib/celeventic-guide/guest-intro-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 437 | `??` | `src/lib/celeventic-guide/guide-assistant-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 438 | `??` | `src/lib/celeventic-guide/guide-chrome-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 439 | `??` | `src/lib/dashboard/` | Completed feature awaiting commit | G4 i18n modules | Untracked organizer-chrome-i18n.ts imported by many dirty dashboard/admin pages. Directory contains 1 files. |
| 440 | `??` | `src/lib/ecosystem/__tests__/media-scanner.test.ts` | Completed feature awaiting commit | G5 media scanner | Scanner verdict and deliverable tests. |
| 441 | `??` | `src/lib/ecosystem/media-scan-processor.ts` | Completed feature awaiting commit | G5 media scanner | Queue processor; fail-closed on scanner error. |
| 442 | `??` | `src/lib/ecosystem/media-scanner.ts` | Completed feature awaiting commit | G5 media scanner | clamd INSTREAM client with socket/timeout resolution. |
| 443 | `??` | `src/lib/experience/luxury-fashion/fashion-house-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 444 | `??` | `src/lib/gifts/gift-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 445 | `??` | `src/lib/guest-search/guest-crm-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 446 | `??` | `src/lib/guest-search/guest-ops-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 447 | `??` | `src/lib/i18n/dashboard-metadata.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 448 | `??` | `src/lib/invitation-features/place-card-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 449 | `??` | `src/lib/invitation-studio/studio-chrome-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 450 | `??` | `src/lib/invitation/__tests__/guest-action-i18n.test.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 451 | `??` | `src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts` | Completed feature awaiting commit | G4 i18n modules | Imports both CI-missing modules. Working-tree 32/32 pass recorded in CI_AND_RELEASE_CANDIDATE.md; not a GitHub CI pass. |
| 452 | `??` | `src/lib/invitation/gallery-tap-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 453 | `??` | `src/lib/invitation/guest-wishes-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 454 | `??` | `src/lib/invitation/ix3-default-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 455 | `??` | `src/lib/invitation/ix3-heading-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 456 | tracked | `src/lib/invitation/ix3-rsvp-i18n.ts` | Required dependency | G1 CI modules | Capture-time `??`. Now on HEAD `52e048a3`. Dirty RSVP i18n catalogs remain uncommitted. |
| 457 | `??` | `src/lib/invitation/use-invitation-date-parts.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 458 | `??` | `src/lib/invite-blueprints/funeral-page-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 459 | `??` | `src/lib/memorybook-templates/__tests__/cover-role.test.ts` | Bug fix | G7 defect corrections | Cover role fallback tests. |
| 460 | `??` | `src/lib/memorybook-templates/cover-role.ts` | Bug fix | G7 defect corrections | Cover role fallback for older books without named roles. |
| 461 | `??` | `src/lib/seating/seating-i18n.ts` | Completed feature awaiting commit | G4 i18n modules | Untracked i18n helper, locale-aware date helper, recovery UI, or test used by the dirty localization pass. |
| 462 | `??` | `src/quality/__tests__/assignment-12b-gates.test.ts` | Required dependency | G9 A12B gates + CI | Gate test requires untracked docs/engineering/assignment-12b/ deliverables. |
| 463 | `??` | `src/services/invitation-os/__tests__/invitation-analytics-scope.test.ts` | Bug fix | G7 defect corrections | Unit test for uniqueAnalyticsIds organizer scope. |

## Untracked directory expansion (review aid, not porcelain count)

Default porcelain collapses untracked directories. File counts below are on-disk files, not extra porcelain rows.

| Porcelain directory | Files on disk |
|---|---:|
| `.cursor/` | 4 |
| `.next-a01-promote.dev-overwrite-20261219T0120Z/` | 129 |
| `.next-a01-promote/` | 3916 |
| `.next-a12-candidate-cb952d54-20261219T011702Z/` | 2913 |
| `.next-a12-candidate/` | 2902 |
| `.next-browser-accept/` | 356 |
| `.next-comp-http/` | 166 |
| `.next-creative-promote/` | 29 |
| `.next-integration-promote-ee67308b-20261218T144922Z/` | 2821 |
| `.next-integration-promote-ee67308b-20261218T145218Z-lite/` | 2821 |
| `.next-invite-fresh/` | 247 |
| `.next-invite-journey/` | 269 |
| `.next-invite-modes/` | 357 |
| `.next-invite-open/` | 237 |
| `.next-invite-rsvp/` | 248 |
| `.next-pages-compile/` | 4657 |
| `.next-ticket-accept/` | 263 |
| `.next-ticket-preview-a01/` | 111 |
| `artifacts/artifacts/` | 27 |
| `artifacts/asset-preservation/` | 12 |
| `artifacts/assignment-08-release-engineering/scoped-commit-plan/` | 3 |
| `artifacts/assignment-10-celepalm-mobile/supplier-inquiries/` | 3 |
| `artifacts/assignment-11-release-infrastructure/` | 10 |
| `artifacts/assignment-12-master-acceptance/` | 352 |
| `artifacts/assignment-12b/` | 21 |
| `artifacts/assignment-15/` | 2 |
| `artifacts/celepocket-workflow/` | 4 |
| `artifacts/commercial-production-readiness/` | 18 |
| `artifacts/core-ecosystem-2026-12-18/` | 14 |
| `artifacts/creative-review/` | 206 |
| `artifacts/dev-preview/` | 4 |
| `artifacts/final-founder-assessment/` | 27 |
| `artifacts/final-security-clearance-2026-12-18/` | 41 |
| `artifacts/founder-audit/` | 79 |
| `artifacts/founder-execution-2026-12-18/` | 50 |
| `artifacts/git-recovery/` | 12 |
| `artifacts/icon-proposals/` | 4 |
| `artifacts/landing-review/73980204/` | 25 |
| `artifacts/landing-review/bca75855/` | 20 |
| `artifacts/landing-review/pending/` | 26 |
| `artifacts/memorybook-acceptance/` | 3 |
| `artifacts/p0-ci-recovery-2026-12-19/` | 58272 |
| `artifacts/p0-execution-2026-12-18T2344Z/` | 1 |
| `artifacts/p0-packaging-2026-12-19/` | 58224 |
| `artifacts/prisma-iso/` | 1 |
| `artifacts/prisma-runtime/` | 30 |
| `artifacts/ticket-acceptance/` | 5 |
| `artifacts/ticket-preview-a01/.chrome-libs/` | 33 |
| `artifacts/ticket-preview-a01/pack/exports/` | 34 |
| `artifacts/ticket-preview-a01/pack/mobile/` | 8 |
| `artifacts/ticket-preview-a01/pack/recordings/` | 8 |
| `artifacts/ticket-preview-a01/pack/screenshots/` | 42 |
| `artifacts/ticketing-creative/boards/` | 12 |
| `artifacts/ticketing-creative/pack/boards/` | 1 |
| `artifacts/ticketing-creative/pack/comparisons/` | 121 |
| `artifacts/ticketing-creative/pack/exports/` | 29 |
| `artifacts/ticketing-review/` | 13 |
| `artifacts/ticketing-studio-phase1/` | 39 |
| `artifacts/ticketing-studio-phase2/` | 148 |
| `artifacts/weekly-acceptance/` | 423 |
| `docs/engineering/assignment-12/` | 18 |
| `docs/engineering/assignment-12b/` | 17 |
| `docs/engineering/assignment-13/` | 2 |
| `docs/engineering/assignment-15/` | 17 |
| `prisma/migrations/20261221123000_release_b_schema_parity/` | 1 |
| `src/app/api/admin/media-scans/` | 1 |
| `src/lib/dashboard/` | 1 |

## Class membership lists

### Completed feature awaiting commit (298)

- `src/app/admin/guides/[id]/page.tsx`
- `src/app/admin/guides/admin-guides-client.tsx`
- `src/app/admin/guides/coverage/page.tsx`
- `src/app/api/guide/assistant/route.ts`
- `src/app/api/guides/search/route.ts`
- `src/app/api/settings/billing/route.ts`
- `src/app/api/v2/media/upload/route.ts`
- `src/app/dashboard/ai-planner/page.tsx`
- `src/app/dashboard/bookings/organizer-bookings-client.tsx`
- `src/app/dashboard/bookings/page.tsx`
- `src/app/dashboard/campaigns/page.tsx`
- `src/app/dashboard/celebusiness/page.tsx`
- `src/app/dashboard/celepocket/calendar/calendar-client.tsx`
- `src/app/dashboard/celepocket/calendar/page.tsx`
- `src/app/dashboard/commerce/catalog/catalog-manager-client.tsx`
- `src/app/dashboard/commerce/catalog/page.tsx`
- `src/app/dashboard/commerce/store/fulfill-sandbox-sale-button.tsx`
- `src/app/dashboard/commerce/store/merchant-store-client.tsx`
- `src/app/dashboard/commerce/store/page.tsx`
- `src/app/dashboard/contributions/page.tsx`
- `src/app/dashboard/design-studio/page.tsx`
- `src/app/dashboard/discovery/page.tsx`
- `src/app/dashboard/events/[id]/page.tsx`
- `src/app/dashboard/events/create/page.tsx`
- `src/app/dashboard/events/events-client.tsx`
- `src/app/dashboard/events/page.tsx`
- `src/app/dashboard/flyers/page.tsx`
- `src/app/dashboard/funeral/page.tsx`
- `src/app/dashboard/getting-started/page.tsx`
- `src/app/dashboard/gifts/page.tsx`
- `src/app/dashboard/guests/import/page.tsx`
- `src/app/dashboard/guests/page.tsx`
- `src/app/dashboard/inspiration/page.tsx`
- `src/app/dashboard/invitation-analytics/invitation-analytics-client.tsx`
- `src/app/dashboard/invitations/page.tsx`
- `src/app/dashboard/organizers/page.tsx`
- `src/app/dashboard/page.tsx`
- `src/app/dashboard/privacy-center/page.tsx`
- `src/app/dashboard/qr-admission/page.tsx`
- `src/app/dashboard/qr-admission/qr-admission-client.tsx`
- `src/app/dashboard/qr-hub/page.tsx`
- `src/app/dashboard/qr-hub/qr-hub-client.tsx`
- `src/app/dashboard/qr/page.tsx`
- `src/app/dashboard/quotes/organizer-quotes-client.tsx`
- `src/app/dashboard/quotes/page.tsx`
- `src/app/dashboard/scan/page.tsx`
- `src/app/dashboard/seating/page.tsx`
- `src/app/dashboard/settings/page.tsx`
- `src/app/dashboard/ticketing/studio/page.tsx`
- `src/app/dashboard/ticketing/venues/layouts/[layoutId]/page.tsx`
- `src/app/dashboard/ticketing/venues/layouts/[layoutId]/seat-map-client.tsx`
- `src/app/dashboard/ticketing/venues/page.tsx`
- `src/app/dashboard/ticketing/venues/venue-layouts-client.tsx`
- `src/app/dashboard/tickets/manage/page.tsx`
- `src/app/dashboard/tickets/page.tsx`
- `src/app/dashboard/tickets/preview/[id]/page.tsx`
- `src/app/dashboard/vendor-portal/page.tsx`
- `src/app/dashboard/vendor-portal/signup/page.tsx`
- `src/app/dashboard/vendor-portal/vendor-portal-client.tsx`
- `src/app/dashboard/vendors/page.tsx`
- `src/app/dashboard/venues/page.tsx`
- `src/app/dashboard/wallet/page.tsx`
- `src/app/dashboard/workspace/page.tsx`
- `src/app/guide/[slug]/tutorial-client.tsx`
- `src/app/invitations/create/[orderId]/studio/page.tsx`
- `src/app/invitations/templates/[slug]/page.tsx`
- `src/app/vendor-pass/[token]/page.tsx`
- `src/app/vendor-pass/page.tsx`
- `src/components/admission/admission-conflict-review.tsx`
- `src/components/admission/admission-scan-prompt.tsx`
- `src/components/admission/admission-settings-panel.tsx`
- `src/components/admission/entry-pass-gate.tsx`
- `src/components/admission/event-companion-experience.tsx`
- `src/components/admission/offline-gate-pack.tsx`
- `src/components/celeventic-guide/celeventic-guide-home.tsx`
- `src/components/celeventic-guide/contextual-help.tsx`
- `src/components/celeventic-guide/first-time-help-banner.tsx`
- `src/components/celeventic-guide/guest-contextual-help.tsx`
- `src/components/celeventic-guide/guest-first-time-intro.tsx`
- `src/components/celeventic-guide/guest-quick-actions.tsx`
- `src/components/celeventic-guide/guide-assistant-chat.tsx`
- `src/components/celeventic-guide/guide-card.tsx`
- `src/components/celeventic-guide/guide-embed.tsx`
- `src/components/celeventic-guide/guide-faq-accordion.tsx`
- `src/components/celeventic-guide/guide-feedback.tsx`
- `src/components/celeventic-guide/guide-home-client.tsx`
- `src/components/celeventic-guide/journey-preview-strip.tsx`
- `src/components/celeventic-guide/journey-walkthrough-teaser.tsx`
- `src/components/celeventic-guide/start-here-journeys.tsx`
- `src/components/dashboard/flyer-studio-client.tsx`
- `src/components/dashboard/my-invitations-panel.tsx`
- `src/components/dashboard/ticketing-studio-client.tsx`
- `src/components/digital-business-card/celeyou-username-field.tsx`
- `src/components/digital-business-card/celeyou-username-settings.tsx`
- `src/components/events/event-info-editor.tsx`
- `src/components/events/event-overview-client.tsx`
- `src/components/events/event-qr-branding.tsx`
- `src/components/experience/event-day-banner.tsx`
- `src/components/experience/luxury-fashion/fashion-folio-scene.tsx`
- `src/components/experience/luxury-fashion/luxury-fashion-opening-experience.tsx`
- `src/components/experience/opening-experience-router.tsx`
- `src/components/experience/palace-entrance-reveal.tsx`
- `src/components/forms/form-draft-status-bar.tsx`
- `src/components/gifts/gift-experience.tsx`
- `src/components/gifts/gift-wallet-client.tsx`
- `src/components/guest-import/bulk-import-wizard.tsx`
- `src/components/guest-import/column-mapping-panel.tsx`
- `src/components/guest-import/general-passes-panel.tsx`
- `src/components/guest-import/import-history-panel.tsx`
- `src/components/guest-import/import-preview-table.tsx`
- `src/components/guest-import/request.ts`
- `src/components/guest-portal/calendar-actions-menu.tsx`
- `src/components/guest-portal/cinematic-invitation-spotlight.tsx`
- `src/components/guest-portal/gift-qr-box.tsx`
- `src/components/guest-portal/guest-invitation-portal.tsx`
- `src/components/guest-portal/guest-pass-card.tsx`
- `src/components/guest-portal/guest-portal-action-button.tsx`
- `src/components/guest-portal/guest-wishes-card.tsx`
- `src/components/guest-portal/hero-layout-views.tsx`
- `src/components/guest-portal/invitation-feature-dock.tsx`
- `src/components/guest-portal/invitation-memory-album-card.tsx`
- `src/components/guest-portal/invite-quick-chips.tsx`
- `src/components/guest-portal/set-reminder-button.tsx`
- `src/components/guest-portal/themed-save-date-card.tsx`
- `src/components/guest-portal/venue-map-embed.tsx`
- `src/components/guest-search/admission-identity-audit-panel.tsx`
- `src/components/guest-search/guest-result-card.tsx`
- `src/components/guest-search/guest-tag-picker.tsx`
- `src/components/guest-search/party-allowance-field.tsx`
- `src/components/guest-search/quick-create-card.tsx`
- `src/components/guest-search/smart-guest-search.tsx`
- `src/components/invitation-blocks/block-views.tsx`
- `src/components/invitation-mvp/template-card.tsx`
- `src/components/invitation-os/reveal/archway-reveal.tsx`
- `src/components/invitation-os/reveal/candle-light-reveal.tsx`
- `src/components/invitation-os/reveal/magazine-page-turn-reveal.tsx`
- `src/components/invitation-pages/blocks/add-to-calendar-block.tsx`
- `src/components/invitation-pages/blocks/countdown-block.tsx`
- `src/components/invitation-pages/blocks/smart-map-block.tsx`
- `src/components/invitation-pages/blocks/viral-footer-block.tsx`
- `src/components/invitation-pages/closing-page.tsx`
- `src/components/invitation-pages/cover-page.tsx`
- `src/components/invitation-pages/details-page.tsx`
- `src/components/invitation-pages/guest-wishes-page.tsx`
- `src/components/invitation-pages/memorial-map-preview.tsx`
- `src/components/invitation-pages/rsvp-page.tsx`
- `src/components/invitation-pages/story-tribute-page.tsx`
- `src/components/invitation-pages/venue-map-page.tsx`
- `src/components/invitation-studio/invitation-studio-hub.tsx`
- `src/components/invitation-studio/studio-canvas.tsx`
- `src/components/invitation-studio/studio-layers-panel.tsx`
- `src/components/invitation-studio/studio-properties-panel.tsx`
- `src/components/invitation-studio/studio-publish-checklist.tsx`
- `src/components/invitation-studio/studio-scenes-panel.tsx`
- `src/components/invitation-studio/studio-toolbar.tsx`
- `src/components/invitation-studio/studio-versions-menu.tsx`
- `src/components/invitation/experience3/experience3-shell.tsx`
- `src/components/invitation/experience3/ix3-baby-shower.tsx`
- `src/components/invitation/experience3/ix3-birthday-celebration.tsx`
- `src/components/invitation/experience3/ix3-brand-launch.tsx`
- `src/components/invitation/experience3/ix3-concert-night.tsx`
- `src/components/invitation/experience3/ix3-corporate-gala.tsx`
- `src/components/invitation/experience3/ix3-editorial-wedding.tsx`
- `src/components/invitation/experience3/ix3-family-template.tsx`
- `src/components/invitation/experience3/ix3-graduation.tsx`
- `src/components/invitation/experience3/ix3-heritage-marriage.tsx`
- `src/components/invitation/experience3/ix3-memorial.tsx`
- `src/components/invitation/experience3/modules/editorial-lockups.tsx`
- `src/components/invitation/experience3/modules/essentials-timeline.tsx`
- `src/components/invitation/experience3/modules/event-countdown.tsx`
- `src/components/invitation/experience3/modules/feature-strips.tsx`
- `src/components/invitation/experience3/modules/opening-gate.tsx`
- `src/components/invitation/experience3/modules/shower-moments.tsx`
- `src/components/invitation/inspiration-insights.tsx`
- `src/components/invitation/invitation-gallery-display.tsx`
- `src/components/invitation/invitation-studio-preview.tsx`
- `src/components/invitation/live-template-catalog-grid.tsx`
- `src/components/invitation/media-uploader.tsx`
- `src/components/invitation/place-card-editor-panel.tsx`
- `src/components/invitation/place-card.tsx`
- `src/components/invitation/public-design-studio-collection.tsx`
- `src/components/invitation/public-templates-catalog.tsx`
- `src/components/invitation/shared/invitation-actions.tsx`
- `src/components/invitation/shared/invitation-rsvp-panel.tsx`
- `src/components/invitation/templates/arch-green.tsx`
- `src/components/invitation/templates/aurelia-couple-album.tsx`
- `src/components/invitation/templates/aurelia-editorial-wedding.tsx`
- `src/components/invitation/templates/aurelia-gift-checkout.tsx`
- `src/components/invitation/templates/aurelia-memory-album.tsx`
- `src/components/invitation/templates/boho-hexagon.tsx`
- `src/components/invitation/templates/cinematic-layouts.tsx`
- `src/components/invitation/templates/classic-gold.tsx`
- `src/components/invitation/templates/custom-media.tsx`
- `src/components/invitation/templates/floral-garden.tsx`
- `src/components/invitation/templates/forever-afaris-wedding.tsx`
- `src/components/invitation/templates/glass-acrylic.tsx`
- `src/components/invitation/templates/luxury-fashion-flagship.tsx`
- `src/components/invitation/templates/luxury-fashion/editorial-lookbook.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-boutique-experience.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-campaign-hero.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-editorial-index.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-film-scene.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-finale.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-flyer-experience.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-invitation-cover.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-launch-countdown.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-maps-preview.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-rsvp-scene.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-share-scene.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-social-scene.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-store-browse.tsx`
- `src/components/invitation/templates/luxury-fashion/fashion-vision-store.tsx`
- `src/components/invitation/templates/luxury-fashion/luxury-location-scene.tsx`
- `src/components/invitation/templates/luxury-rings.tsx`
- `src/components/invitation/templates/passport-luxe.tsx`
- `src/components/invitation/templates/rustic-lace.tsx`
- `src/components/invitation/templates/seraphine-hourglass.tsx`
- `src/components/invitation/templates/traditional-marriage-ceremony.tsx`
- `src/components/invitation/templates/traditional-marriage-countdown.tsx`
- `src/components/invitation/templates/traditional-marriage-gallery.tsx`
- `src/components/invitation/templates/traditional-marriage-journey.tsx`
- `src/components/invitation/templates/traditional-marriage-respond.tsx`
- `src/components/invitation/templates/traditional-marriage-thank-you.tsx`
- `src/components/memory/live-album-experience.tsx`
- `src/components/qr/admission-scan-feedback.tsx`
- `src/components/qr/qr-logo-size-control.tsx`
- `src/components/seating/guest-seating-card.tsx`
- `src/components/seating/seating-studio-client.tsx`
- `src/components/seating/seating-table-visual.tsx`
- `src/components/seating/table-inspector.tsx`
- `src/components/seating/venue-feature-inspector.tsx`
- `src/components/seating/zone-manager.tsx`
- `src/components/settings/settings-hub-client.tsx`
- `src/components/settings/settings-tabs.tsx`
- `src/components/settings/two-factor-settings.tsx`
- `src/components/ticketing-studio/ticket-catalogue-client.tsx`
- `src/components/ticketing-studio/ticket-template-library.tsx`
- `src/components/vendor-pass/vendor-entry-log.tsx`
- `src/components/vendor-pass/vendor-pass-card.tsx`
- `src/components/vendor-pass/vendor-pass-public-actions.tsx`
- `src/components/vendor-pass/vendor-team-passes-panel.tsx`
- `src/lib/celeventic-guide/__tests__/guide-assistant.test.ts`
- `src/lib/celeventic-guide/__tests__/guide-completeness.test.ts`
- `src/lib/celeventic-guide/__tests__/guide-platform.test.ts`
- `src/lib/celeventic-guide/__tests__/invite-guest-help-fab.test.ts`
- `src/lib/celeventic-guide/catalog-completeness.ts`
- `src/lib/celeventic-guide/catalog.ts`
- `src/lib/celeventic-guide/context-map.ts`
- `src/lib/celeventic-guide/guest-catalog.ts`
- `src/lib/celeventic-guide/guide-assistant-knowledge.ts`
- `src/lib/experience/__tests__/aurelia-editorial-wedding.test.ts`
- `src/lib/experience/luxury-fashion/__tests__/femmora-flagship.test.ts`
- `src/lib/guest-search/__tests__/rsvp-self-registration.test.ts`
- `src/lib/i18n/default-translations.ts`
- `src/lib/i18n/extra-translations.ts`
- `src/lib/i18n/zh-messages.ts`
- `src/lib/invitation-templates.ts`
- `src/lib/invitation/__tests__/invite-error-recovery.test.ts`
- `src/lib/invitation/__tests__/preview-wish-wall.test.ts`
- `src/lib/invitation/__tests__/render-determinism.test.ts`
- `src/lib/invitation/__tests__/rsvp-party-slots.test.ts`
- `src/lib/invitation/guest-portal-actions.ts`
- `src/lib/invitation/rsvp-party-slots.ts`
- `src/lib/invite-blueprints/__tests__/funeral-invitation-copy.test.ts`
- `src/lib/invite-blueprints/funeral-invitation-copy.ts`
- `src/services/celeventic-guide/__tests__/public-guide-list.test.ts`
- `src/services/celeventic-guide/guide-assistant.service.ts`
- `scripts/media-scan-worker.ts`
- `src/app/api/admin/media-scans/`
- `src/components/celeventic-guide/guide-home-hero.tsx`
- `src/components/celeventic-guide/guide-support-footer.tsx`
- `src/components/vendor-pass/vendor-pass-recovery.tsx`
- `src/lib/admission/admission-chrome-i18n.ts`
- `src/lib/celeventic-guide/celeyou-help-i18n.ts`
- `src/lib/celeventic-guide/guest-help-i18n.ts`
- `src/lib/celeventic-guide/guest-intro-i18n.ts`
- `src/lib/celeventic-guide/guide-assistant-i18n.ts`
- `src/lib/celeventic-guide/guide-chrome-i18n.ts`
- `src/lib/dashboard/`
- `src/lib/ecosystem/__tests__/media-scanner.test.ts`
- `src/lib/ecosystem/media-scan-processor.ts`
- `src/lib/ecosystem/media-scanner.ts`
- `src/lib/experience/luxury-fashion/fashion-house-i18n.ts`
- `src/lib/gifts/gift-i18n.ts`
- `src/lib/guest-search/guest-crm-i18n.ts`
- `src/lib/guest-search/guest-ops-i18n.ts`
- `src/lib/i18n/dashboard-metadata.ts`
- `src/lib/invitation-features/place-card-i18n.ts`
- `src/lib/invitation-studio/studio-chrome-i18n.ts`
- `src/lib/invitation/__tests__/guest-action-i18n.test.ts`
- `src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts`
- `src/lib/invitation/gallery-tap-i18n.ts`
- `src/lib/invitation/guest-wishes-i18n.ts`
- `src/lib/invitation/ix3-default-i18n.ts`
- `src/lib/invitation/ix3-heading-i18n.ts`
- `src/lib/invitation/use-invitation-date-parts.ts`
- `src/lib/invite-blueprints/funeral-page-i18n.ts`
- `src/lib/seating/seating-i18n.ts`

### Incomplete feature (1)

- `src/app/admin/celeme/admin-celeme-client.tsx`

### Required dependency (5)

- `.github/workflows/ci.yml`
- `package.json`
- `src/lib/celeventic-guide/guest-guide-search.ts`
- `src/lib/invitation/ix3-rsvp-i18n.ts`
- `src/quality/__tests__/assignment-12b-gates.test.ts`

### Bug fix (34)

- `scripts/ci-package-build-artifact.mjs`
- `scripts/ci-verify-artifact-portability.mjs`
- `scripts/seed-founder-acceptance.ts`
- `src/app/api/admin/qr-branding/route.ts`
- `src/app/api/invite/wishes/route.ts`
- `src/app/globals.css`
- `src/app/invite/[link]/page.tsx`
- `src/components/dashboard/dashboard-page-shell.tsx`
- `src/components/dashboard/recent-events-list.tsx`
- `src/components/invitations/invitation-audio-controls.tsx`
- `src/components/layout/dashboard-sidebar.tsx`
- `src/components/layout/dashboard-topbar.tsx`
- `src/components/layout/header.tsx`
- `src/components/layout/logo.tsx`
- `src/components/memorybook-reader/page-surface.tsx`
- `src/components/ui/button.tsx`
- `src/lib/auth/password-reset.ts`
- `src/lib/authorization/__tests__/admin-policy.test.ts`
- `src/lib/digital-business-card/__tests__/admin-services-catalog.test.ts`
- `src/lib/digital-business-card/__tests__/digital-business-card.test.ts`
- `src/lib/guest-search/open-host-invitation.ts`
- `src/lib/invitation/__tests__/guest-wish-isolation.test.ts`
- `src/lib/invitation/studio3/reference-definitions.ts`
- `src/lib/qr-hub/__tests__/vendor-token.test.ts`
- `src/quality/discover-routes.ts`
- `src/server/memorybook/__tests__/policy.test.ts`
- `src/server/memorybook/policy.ts`
- `src/services/invitation-os/invitation-analytics.service.ts`
- `src/services/invitations/guest-wish.service.ts`
- `src/services/tickets/__tests__/tix1-4-acceptance.test.ts`
- `src/services/tickets/__tests__/tix1-ticket-offers.test.ts`
- `src/lib/memorybook-templates/__tests__/cover-role.test.ts`
- `src/lib/memorybook-templates/cover-role.ts`
- `src/services/invitation-os/__tests__/invitation-analytics-scope.test.ts`

### Design asset (0)

_None in this porcelain snapshot._

### Documentation (11)

- `.env.example`
- `docs/ECOSYSTEM_ARCHITECTURE.md`
- `docs/ECOSYSTEM_FEATURE_REGISTRY.md`
- `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md`
- `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md`
- `.cursor/`
- `docs/acceptance/FOUNDER_ACCEPTANCE_PREVIEW.md`
- `docs/acceptance/FOUNDER_HETZNER_PREVIEW_GUIDE.md`
- `docs/engineering/assignment-12/`
- `docs/engineering/assignment-12b/`
- `docs/engineering/assignment-15/`

### Generated artifact (99)

- `src/quality/route-inventory.json`
- `.next-a01-promote.dev-overwrite-20261219T0120Z/`
- `.next-a01-promote/`
- `.next-a12-candidate-cb952d54-20261219T011702Z/`
- `.next-a12-candidate/`
- `.next-browser-accept/`
- `.next-comp-http/`
- `.next-creative-promote/`
- `.next-integration-promote-ee67308b-20261218T144922Z/`
- `.next-integration-promote-ee67308b-20261218T145218Z-lite/`
- `.next-invite-fresh/`
- `.next-invite-journey/`
- `.next-invite-modes/`
- `.next-invite-open/`
- `.next-invite-rsvp/`
- `.next-pages-compile/`
- `.next-ticket-accept/`
- `.next-ticket-preview-a01/`
- `artifacts/assignment-08-release-engineering/scoped-commit-plan/`
- `artifacts/assignment-10-celepalm-mobile/supplier-inquiries/`
- `artifacts/assignment-10-celepalm-mobile/technology-evaluation-2026-12-18-execution.md`
- `artifacts/assignment-11-release-infrastructure/`
- `artifacts/assignment-12-master-acceptance/`
- `artifacts/assignment-12b/`
- `artifacts/assignment-15/`
- `artifacts/celepocket-workflow/`
- `artifacts/commercial-production-readiness/`
- `artifacts/compare-signed-in.png`
- `artifacts/compare-signed-in.txt`
- `artifacts/core-ecosystem-2026-12-18/`
- `artifacts/creative-review/`
- `artifacts/dev-preview/`
- `artifacts/final-founder-assessment/`
- `artifacts/final-security-clearance-2026-12-18/`
- `artifacts/founder-audit/`
- `artifacts/founder-execution-2026-12-18/`
- `artifacts/founder-matrix-run.mjs`
- `artifacts/git-recovery/`
- `artifacts/landing-review/73980204/`
- `artifacts/landing-review/bca75855/`
- `artifacts/landing-review/pending/`
- `artifacts/ledger-check.mts`
- `artifacts/login-failure.txt`
- `artifacts/memorybook-acceptance/`
- `artifacts/p0-ci-recovery-2026-12-19/`
- `artifacts/p0-execution-2026-12-18T2344Z/`
- `artifacts/p0-packaging-2026-12-19/`
- `artifacts/prisma-iso/`
- `artifacts/runtime-browser-acceptance.mjs`
- `artifacts/runtime-browser-report.json`
- `artifacts/ticket-acceptance/`
- `artifacts/ticket-preview-a01/01-catalogue.png`
- `artifacts/ticket-preview-a01/02-public-preview-desktop.png`
- `artifacts/ticket-preview-a01/03-preview-landscape.png`
- `artifacts/ticket-preview-a01/04-preview-fullscreen.png`
- `artifacts/ticket-preview-a01/05-use-template-login.png`
- `artifacts/ticket-preview-a01/06-preview-mobile.png`
- `artifacts/ticket-preview-a01/07-creative-review.png`
- `artifacts/ticket-preview-a01/08-review-sporting-style.png`
- `artifacts/ticket-preview-a01/09-review-issued-fixture.png`
- `artifacts/ticket-preview-a01/10-guest-retrieve.png`
- `artifacts/ticket-preview-a01/11-guide.png`
- `artifacts/ticket-preview-a01/12-reduced-motion.png`
- `artifacts/ticket-preview-a01/13-continue-preview.png`
- `artifacts/ticket-preview-a01/14-continue-review.png`
- `artifacts/ticket-preview-a01/15-continue-guest.png`
- `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.tar.gz`
- `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip`
- `artifacts/ticket-preview-a01/browser-results-preview.json`
- `artifacts/ticket-preview-a01/browser-results.json`
- `artifacts/ticket-preview-a01/pack/design-preview-reject.json`
- `artifacts/ticket-preview-a01/pack/exports/`
- `artifacts/ticket-preview-a01/pack/issuance-admission.json`
- `artifacts/ticket-preview-a01/pack/mobile/`
- `artifacts/ticket-preview-a01/pack/recordings/`
- `artifacts/ticket-preview-a01/pack/screenshots/`
- `artifacts/ticket-preview-a01/pack/studio-acceptance.json`
- `artifacts/ticket-preview-a01/pack/studio/01-catalogue.png`
- `artifacts/ticket-preview-a01/pack/studio/02-public-preview.png`
- `artifacts/ticket-preview-a01/pack/studio/03-login.png`
- `artifacts/ticket-preview-a01/pack/studio/04-studio.png`
- `artifacts/ticket-preview-a01/pack/studio/05-customized.png`
- `artifacts/ticket-preview-a01/pack/studio/06-preview-as-guest.png`
- `artifacts/ticket-preview-a01/pack/studio/07-saved.png`
- `artifacts/ticket-preview-a01/pack/studio/08-refresh-restore.png`
- `artifacts/ticket-preview-a01/pack/studio/09-preview-again.png`
- `artifacts/ticket-preview-a01/pack/studio/error.png`
- `artifacts/ticketing-creative/CELEVENTIC-TICKETING-CREATIVE-FLAGSHIP-REVIEW.tar.gz`
- `artifacts/ticketing-creative/CELEVENTIC-TICKETING-CREATIVE-FLAGSHIP-REVIEW.zip`
- `artifacts/ticketing-creative/boards/`
- `artifacts/ticketing-creative/pack/CAPTURED_AT.txt`
- `artifacts/ticketing-creative/pack/GIT_HEAD.txt`
- `artifacts/ticketing-creative/pack/boards/`
- `artifacts/ticketing-creative/pack/comparisons/`
- `artifacts/ticketing-creative/pack/exports/`
- `artifacts/ticketing-review/`
- `artifacts/ticketing-studio-phase1/`
- `artifacts/ticketing-studio-phase2/`
- `artifacts/weekly-acceptance/`

### Temporary file (4)

- `tsconfig.json`
- `artifacts/ticket-preview-a01/.chrome-libs/`
- `artifacts/typecheck-shared.tsconfig.json`
- `artifacts/typecheck.tsconfig.json`

### Sensitive configuration (2)

- `artifacts/asset-preservation/`
- `artifacts/prisma-runtime/`

### Duplicate or obsolete implementation (2)

- `artifacts/artifacts/`
- `docs/progress/PUSH_STATE_feature-celepalm-rnd.md`

### Intentionally deferred functionality (1)

- `docs/engineering/assignment-13/`

### Requires founder review (6)

- `design/icons/celeme-bubble.svg`
- `src/components/dashboard/intelligent-home-dock.tsx`
- `src/components/landing/celepocket-mark-icon.tsx`
- `src/lib/icons/registry.ts`
- `artifacts/icon-proposals/`
- `prisma/migrations/20261221123000_release_b_schema_parity/`

