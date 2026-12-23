# Assignment 17 — Release B reconciliation ledger

**Captured:** 2026-12-23T09:20Z  
**Live workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Live HEAD:** `11acf31ad06b3e8bdeca2643eb328c1e035e7d3d`  
**Live branch:** `integration/post-hetzner-migration`  
**Published candidate at start of this pass:** `197101c390e9faf363695d1f8c8d2facda4a10be` (`release/a17-unified-candidate`)  
**Gate B:** CLOSED  
**Production `:3001`:** not mutated (`998b841` / `GeUDPVA1srqOZmr7GsAjB`, 42 migrations)

This ledger classifies live dirty-tree work against the isolated Release B candidate. Live was not reset, cleaned, stashed, or committed. Founder-review icon work stays excluded.

## Porcelain 478 → 479

Recovery snapshot `/home/celeadmin/backups/a17-recovery-20261222T2335Z/porcelain.txt` contains **478** entries.

Current live `git status --porcelain` contains **479** entries.

`diff` of the snapshot porcelain against current porcelain adds exactly one line:

```
?? docs/engineering/assignment-17/
```

That directory was created after the 2026-12-22T23:35Z snapshot. No other porcelain path was added or removed. This Release B ledger is written into that already-untracked directory.

## Tracked live-vs-candidate census

| Census | Count |
|---|---|
| Live modified tracked files vs live HEAD | 319 |
| Of those, identical to candidate working tree at start of this pass | 300 |
| Remaining tracked differences at start of this pass | 19 |
| Live porcelain | 479 = 319 `M` + 160 `??` |

The 300 matching tracked files are **included** in candidate `197101c3` (already published). After this pass’s corrective commits, **302** of 319 live modified tracked files match the candidate worktree. This pass did not copy live regressions onto the candidate.

## Remaining tracked differences

At pass start, 19 tracked files still differed. After the corrective candidate commits, 17 remain. The original 19 are classified below. `.github/workflows/ci.yml`, `package.json`, and `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md` now match the candidate. Live `src/quality/route-inventory.json` still differs because the candidate inventory was regenerated to 235/605.

| Path | Classification | Disposition |
|---|---|---|
| `.github/workflows/ci.yml` | Approved coverage restoration | **Included this pass** after inventories matched discovery. Candidate `459be013` had omitted `test:assignment-12b` and the route-inventory/journey tests because inventories were stale. Restored with current census, not the live stale 233/604 gate. |
| `package.json` | Approved coverage restoration | **Included this pass**: restored `test:assignment-12b`. Candidate already serializes `test:financial`; live dirty `package.json` is otherwise the same except the 12B script. |
| `tsconfig.json` | Generated local Next includes | **Excluded**. Live adds `.next-a01-promote` and `.next-creative-promote`. Not a product correction. |
| `design/icons/celeme-bubble.svg` | Founder-review creative asset | **Excluded**. Separate icon workstream. Not merged. |
| `docs/ECOSYSTEM_ARCHITECTURE.md` | Documentation drift | **Excluded** from this candidate correction set. Live adds a consolidation-standards pointer. |
| `docs/ECOSYSTEM_FEATURE_REGISTRY.md` | Documentation drift | **Excluded**. |
| `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` | Documentation drift | **Excluded**. |
| `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md` | Approved 12B instruction | **Included this pass**. Candidate was missing §14 Assignment 12B permanent release gates required by the restored gate test. |
| `docs/engineering/assignment-15/BACKUP_RESTORATION.md` | Assignment 15 / Gate A / A16 drift | **Excluded**. Sibling owns Gate A. |
| `docs/engineering/assignment-15/CI_AND_RELEASE_CANDIDATE.md` | Assignment 15 drift | **Excluded**. |
| `docs/engineering/assignment-15/DATABASE_COMPATIBILITY.md` | Assignment 15 drift | **Excluded**. |
| `docs/engineering/assignment-15/DIRTY_WORKTREE_INVENTORY.md` | Assignment 15 drift | **Excluded**. |
| `docs/engineering/assignment-15/FEATURE_READINESS_REGISTER.md` | Assignment 15 drift | **Excluded**. |
| `docs/engineering/assignment-15/GO_NO_GO.md` | Assignment 15 / Gate A drift | **Excluded**. |
| `docs/engineering/assignment-15/README.md` | Assignment 15 / Gate A drift | **Excluded**. |
| `docs/engineering/assignment-15/RELEASE_A_GATE_A_CUTOVER_PREP.md` | Gate A | **Excluded**. Gate A scripts and cutover docs were not edited. |
| `src/components/admission/offline-gate-pack.tsx` | Live regression | **Excluded**. Live passes possibly-null `age`; candidate keeps `age ?? 0`. |
| `src/components/seating/zone-manager.tsx` | Live regression | **Excluded**. Live dropped `useLocale()` while still calling `t()`. Candidate retains the hook. |
| `src/services/invitations/guest-wish.service.ts` | Live lint regression | **Excluded**. Live uses `let` for unreassigned identifiers; candidate keeps `const`. |

## Untracked live copies compared with candidate

| Path | Classification | Disposition |
|---|---|---|
| `src/lib/experience/luxury-fashion/fashion-house-i18n.ts` | Incomplete live i18n | **Excluded**. Live drops English fallbacks for `wishesTitle` and `visionStoreLine`. Candidate keeps `?? house.*`. Incomplete i18n stays incomplete. |
| `src/lib/invitation/ix3-default-i18n.ts` | Approved complete i18n | **Corrected this pass**. Candidate already mapped `"Hall"` to `invite.ix3_dna_hall`. Live maps the same default to `invite.ix3_hall`, matching heading i18n. A first corrective commit added a second `"Hall"` key and failed typecheck (`TS1117`). The published follow-up keeps a single `"Hall"` → `invite.ix3_hall` mapping. |
| `src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts` | Live regression | **Excluded**. Live removes optional chaining and uses a narrower gift-campaign cast. |
| `src/quality/__tests__/assignment-12b-gates.test.ts` | Approved coverage | **Included this pass**, rewritten so census assertions follow discovery rather than the stale 233/604 snapshot. Honesty assertions (`verified = 0`, `NOT COMPLETE`, configuration engine `NOT IMPLEMENTED`) were kept. |
| `.cursor/rules/*.mdc` | Required 12B instructions | **Included this pass**. Candidate checkout had no `.cursor/rules`. |
| `artifacts/assignment-12b/inventory/*` | Required machine inventories | **Refreshed and included**. Previous untracked copies still described 233/604/600/112. |
| `docs/engineering/assignment-17/` | Assignment 17 documentation | Live untracked. Gate A package remains sibling-owned. This ledger is Release B documentation. |
| `design/icons/` founder-review files besides the tracked SVG | Founder-review creative | **Excluded**. Icon registry proposals were not merged. |

## Assignment 12B inventory discrepancies resolved

Discovery on both live and candidate at the start of this pass:

| Surface | Stale inventory / live 12B test | Current discovery |
|---|---|---|
| Pages | 233 | **235** (`/qr/scan`, `/venues`) |
| Handlers | 604 | **605** (`/api/admin/media-scans`) |
| `/api/*` handlers | 600 | **601** |
| Admin pages | 56 | 56 |
| Admin API handlers | 112 (docs) / 111 (one register) | **113** |
| Verified routes | 0 | 0 |

The live `test:assignment-12b` still passed 4/4 because it compared stale JSON files to stale hardcoded counts and never discovered routes. `route-inventory.test.ts` failed on both live and candidate until the committed inventory was regenerated.

This pass:

- Regenerated `src/quality/route-inventory.json` from discovery.
- Regenerated 12B machine inventories.
- Updated 12B registers to the current census without claiming commercial completion.
- Restored CI + `package.json` wiring.
- Made the 12B census test compare discovery to inventories.

Commercial acceptance remains **NOT COMPLETE**. Configuration engine remains **NOT IMPLEMENTED**. Route acceptance remains `not_verified`.

## Counts

| Class | Count | Notes |
|---|---|---|
| Included already in `197101c3` | 300 tracked files | Live modified files that already matched the candidate at pass start |
| Identical to candidate after this pass | 302 of 319 live modified tracked files | Remaining 17 listed below |
| Included / ported this pass | 12B CI+script, standards §14, cursor rules, refreshed inventories, Hall mapping, 12B docs census | Corrective candidate commits required |
| Superseded | Live 12B gate asserting 233/604 | Replaced by discovery-matched gate |
| Excluded | 17 remaining tracked diffs, plus incomplete live i18n and founder-review icons | Live regressions, generated tsconfig, Gate A / assignment-15 docs, deferred ecosystem docs |
| Still incomplete | 12B commercial acceptance, Guide/admin/i18n purpose verification of every control, incomplete live i18n copies, device browser matrix, zh visual fonts on this host | Listed honestly below |

Corrective source commit: `6696f88a492cd49ffeed840f779477bde347fb2b`. Tip `dea87ed75a74d7197cd8fcaed90668a4ba8e5dbe` failed CI [`51289690809`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51289690809) on typecheck (`TS1117` duplicate `"Hall"`). Follow-up `a191961ff336b866b53213e96382913cc230d561` keeps a single `"Hall": "invite.ix3_hall"` mapping and was pushed. CI [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) **success**. Gate B remains closed.

## Acceptance recapture 2026-12-23T09:19Z

| Check | Result | Status |
|---|---|---|
| Hall mapping uniqueness | one `"Hall": "invite.ix3_hall"`; catalogs EN/FR/zh present | **VERIFIED** source |
| CI [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) | **success** on `a191961f` | **VERIFIED** |
| Artifact | BUILD `YYEdFxSit4ujyiLVVq87-`; tarball SHA-256 `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` | **VERIFIED** |
| Candidate schema | `a11424985bbf447c63828144eb9b4d16f1b845cfd59b758eadd0aa56f8d419b1` ≠ production `1b724310…` | **VERIFIED** mismatch; Gate B closed |
| `test:assignment-12b` | 4/4 pass on candidate worktree | **VERIFIED** |
| Route inventory test | pass; inventory is not treated as acceptance | **VERIFIED** |
| Locale catalog test | 4/4 pass | **VERIFIED** |
| Isolated migrate rehearsal | lab `/tmp/a17-release-b-rehearsal-20261223T0858Z`: copy 42 → 61 migrations; users 22 / payments 36 / wallets 10 / invitations 631 unchanged; integrity ok; FK 0 | **VERIFIED** on copy only |
| Isolated rollback DB | `rollback.db` remains 42 migrations / 22 users; `:3034` health `998b841` / `GeUDPVA1srqOZmr7GsAjB` | **VERIFIED** isolated rollback runtime |
| Live production DB | 42 migrations / 22 users; not migrated | **VERIFIED** |
| Isolated candidate runtime | `:3035` health `a191961f` / `YYEdFxSit4ujyiLVVq87-` against copied `integration-test.db` | **VERIFIED** isolated |
| Authenticated API | organizer `ORGANIZER` `/dashboard` 200 `/admin` 307 `admin_forbidden`; admin `/admin` 200; guest `GUEST`; wrong password 401 | **VERIFIED** isolated lab accounts |
| Authenticated browser | Playwright organizer `/dashboard` 200; FR/zh `html lang` fr / zh-CN; admin `/admin` 200; public invite sample 200 | **VERIFIED** isolated `:3035` |
| Calls honesty | authenticated `GET /api/messages/calls` **501** `CM4_INFRASTRUCTURE_REQUIRED` | **VERIFIED** not live calling |
| 12B commercial acceptance | still **NOT COMPLETE** | **NOT COMPLETE** |
| Configuration engine | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** |
| Device / production browser matrix | not claimed | **PARTIAL** |

CI success for `a191961f` does not authorize Gate B. Production `:3001` was not deployed. Isolated `:3035` was stopped after acceptance.

## Independent Release B recapture 2026-12-23T09:20Z

Hall fix was already committed locally as `a191961ff336b866b53213e96382913cc230d561` and already published; `git push origin release/a17-unified-candidate` returned up to date. No live dirty-tree commit. Local `npm run typecheck` in `/tmp/a17-rc-worktree` passed. One `"Hall"` key remains, mapped to `invite.ix3_hall`; heading i18n still maps `Hall` to `invite.ix3_hall`. `invite.ix3_dna_hall` remains a catalog string only.

| Check | Result | Status |
|---|---|---|
| Local typecheck | pass | **VERIFIED** |
| `test:assignment-12b` | 4/4 | **VERIFIED** |
| Route inventory + journey tests | 4/4 | **VERIFIED** |
| Locale catalog + pick-localized | 8/8 | **VERIFIED** |
| Isolated migrate rehearsal | `/tmp/a17-release-b-rehearsal-20261223T0858Z` copy of hourly snapshot `970bfecd…`; 42 → 61 migrations; preservation of users/events/guests/invitations/passes/payments/wallets/audit/user-id hash/wallet sum 2700/payment sum 8727; original copy unchanged | **VERIFIED** on copy only |
| Isolated candidate `:3033` | CI artifact BUILD `YYEdFxSit4ujyiLVVq87-` against migrated copy; first boot 500s until runtime path relocation completed; restart then `/`, `/auth/login`, invite 200 | **VERIFIED** after relocate |
| Isolated rollback `:3034` | production BUILD `GeUDPVA1srqOZmr7GsAjB` against unrestored copy | **VERIFIED** isolated |
| Isolated acceptance `:3036` | copied `integration-test.db`; Playwright EN/FR/zh login+home; organizer dashboard 200; admin `/admin` 200; customer/organizer `/admin` rejected; calls 501; CelePalm matcher not configured | **VERIFIED** isolated sample |
| `/dashboard/wallet` | Shared-dist `:3036` returned **500** `Expected clientReferenceManifest to be defined` | **PARTIAL** on that shared runtime |
| Browser matrix | Chromium launched with existing user-level NSS/NSPR libs; not a full device/production matrix | **PARTIAL** |
| 12B commercial acceptance | **NOT COMPLETE** | **NOT COMPLETE** |
| Configuration engine | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** |

Production `:3001` remained `998b841` / `GeUDPVA1srqOZmr7GsAjB`. Live HEAD remained `11acf31ad06b3e8bdeca2643eb328c1e035e7d3d` with porcelain 479. Gate B remains closed.

## Dedicated artifact recapture 2026-12-23T09:35Z

A fresh extract of the CI tarball was relocated once and booted alone on isolated `:3035` against lab `accept.db` (BUILD `YYEdFxSit4ujyiLVVq87-`). Evidence: `/tmp/a17-release-b-accept-a191961f-20261223T0920Z/`.

| Check | Result | Status |
|---|---|---|
| Artifact hash | local SHA-256 matches CI `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` | **VERIFIED** |
| Organizer surfaces | dashboard, events, guests, invitations, tickets, CelePocket, messages, Guide | **PARTIAL** sample, not every control |
| Event Wallet | authenticated `/dashboard/wallet` rendered Event Wallet / Select Event; no live-money claim | **VERIFIED** on dedicated runtime |
| Admin | `/admin` 200; users pagination page1≠page2 total 22; media-scans 200 fail-closed, scanner available | **VERIFIED** sample |
| Unauthorized / permissions | unauth dashboard/admin redirect; unauth admin APIs 403; upload 401; organizer/customer denied admin | **VERIFIED** sample |
| EN / FR / zh | login EN/FR/zh; organizer events `html lang` fr and zh-CN with localized chrome in DOM | **VERIFIED** DOM |
| zh visual glyphs | screenshots show missing CJK glyphs; this host has no `fc-list :lang=zh` fonts | **PARTIAL** visual / host fonts |
| Upload-first | authenticated tiny PNG returned `scanStatus: CLEAN` via local ClamAV after `PENDING_SCAN` create | **VERIFIED** lab scanner |
| Calling / CelePalm | calls **501** `CM4_INFRASTRUCTURE_REQUIRED`; recognize `matched: false`, `authorizesPayments: false` | **VERIFIED** fail-closed |
| Mobile dashboard | 390×844 no horizontal overflow | **PARTIAL** one viewport |
| Wallet 500 on shared dist | dedicated extract did **not** reproduce the shared-runtime `clientReferenceManifest` 500 | lab isolation defect, not claimed as candidate product regression |

Isolated `:3033`–`:3036` were stopped after this recapture. Preview `:3000` and production `:3001` were left running and unchanged.

## Safety

- Financial: sandbox/mock is not treated as live money. Wallet sandbox flags remain default-off in source.
- Calling: `GET /api/messages/calls` on the isolated candidate returned **501** `CM4_INFRASTRUCTURE_REQUIRED`, `mediaConnected: false`.
- Biometrics: CelePalm recognize returned `matched: false`, `authorizesPayments: false`, `MATCHER_NOT_CONFIGURED`.
- Production database, `:3001`, and Gate A scripts were not modified.

## Version-parity recapture 2026-12-23T11:02Z

Production www still runs `998b841` / `GeUDPVA1srqOZmr7GsAjB` with 191 pages. Preview `:3000` runs `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` with 235 pages. Candidate remains `a191961f` / `YYEdFxSit4ujyiLVVq87-`. Fresh isolated migrate of hourly `production-20261223-110000.db` copy: 42 → 61; users 22; user-id hash `838aa027…` unchanged; wallet sum 2700; payment sum 8727; rollback copy 42 + production BUILD health on copy **VERIFIED**. Live production DB stayed 42 migrations. Definitive package: [`GATE_B_EXECUTION_PACKAGE.md`](./GATE_B_EXECUTION_PACKAGE.md). Gate B remains closed. Release B production deploy is **NO-GO**.

## Gate status

Gate B remains **CLOSED**. This ledger is not production authorization.
