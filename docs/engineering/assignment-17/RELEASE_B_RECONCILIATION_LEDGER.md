# Assignment 17 — Release B reconciliation ledger

**Captured:** 2026-12-23T08:45Z  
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

The 300 matching tracked files are **included** in candidate `197101c3` (already published). This pass did not copy live regressions onto the candidate.

## Remaining 19 tracked differences (re-verified)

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
| `src/lib/invitation/ix3-default-i18n.ts` | Approved complete i18n | **Ported this pass**. Live maps `"Hall"` → `invite.ix3_hall`; catalogs already contain EN/FR/zh. Candidate was missing the default-map entry. |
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
| Included already in `197101c3` | 300 tracked files | Live modified files that already matched the candidate |
| Included / ported this pass | 12B CI+script, standards §14, cursor rules, refreshed inventories, Hall mapping, 12B docs census | Corrective candidate commit required |
| Superseded | Live 12B gate asserting 233/604 | Replaced by discovery-matched gate |
| Excluded | 19−3 remaining tracked diffs after this pass, plus incomplete live i18n and founder-review icons | Live regressions and deferred docs/icons |
| Still incomplete | 12B commercial acceptance, Guide/admin/i18n purpose verification of every control, incomplete live i18n copies, device browser matrix | Listed honestly below |

Exact “included this pass” files are candidate commit `6696f88a492cd49ffeed840f779477bde347fb2b` on `release/a17-unified-candidate`. CI for that commit is recorded in the Release B engineering report after the GitHub run completes.

## Safety

- Financial: sandbox/mock is not treated as live money. Wallet sandbox flags remain default-off in source.
- Calling: `GET /api/messages/calls` on the isolated candidate returned **501** `CM4_INFRASTRUCTURE_REQUIRED`, `mediaConnected: false`.
- Biometrics: CelePalm recognize returned `matched: false`, `authorizesPayments: false`, `MATCHER_NOT_CONFIGURED`.
- Production database, `:3001`, and Gate A scripts were not modified.

## Gate status

Gate B remains **CLOSED**. This ledger is not production authorization.
