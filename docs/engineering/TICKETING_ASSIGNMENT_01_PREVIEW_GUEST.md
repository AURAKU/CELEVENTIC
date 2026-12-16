# Assignment 01 — Ticket Preview & Digital Guest Experience

**Date:** 16 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**Verified start checkpoint:** `17a010008c6dddcb75df89390d0215b82563f156`  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  

**Integration preview:** `http://127.0.0.1:3000` — **`next start`** with `NEXT_DIST_DIR=.next-a01-promote`  
**Build identity:** `BUILD_ID=je9djNHTy7CCdxEHKfR0Q`  
**Fallback:** `http://127.0.0.1:3017` (same production build when running)  
**Production:** `:3001` untouched  

Creative review pack: `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip`

---

## Status (honest)

Assignment 01 is **not claimed complete**. Founder creative review remains pending. Catalogue-wide presentation styles are **not** applied.

| Requirement | Status |
|---|---|
| HEAD verified at `17a01000` before this pass | Done |
| Published design revision → issued ticket linkage | Done (additive stamps + guest load) |
| Isolated design-binding tests | PASS (3/3) |
| Export quality fixes (opacity-0 crops, canvas target) | Done; before/after samples in pack |
| Production `next build` root cause | Documented (concurrent next-dev OOM + TS/ESLint blockers) |
| Production `next start` on `:3000` | Done after isolated `:3018` smoke |
| Provider sandbox payments | **Blocked** — credentials unavailable |
| Founder creative approval / style rollout | Pending |

---

## 1. Design revision linkage

Authoritative lifecycle now enforced for **new** issuances when an organizer has assigned a published revision to the ticket class:

`Template → Customized Design → Published Revision → Campaign Assignment → Issued Ticket stamp → Guest Presentation → Export`

### Implementation (additive)

| Piece | Behaviour |
|---|---|
| `lookupActiveDesignStamp` | Finds latest `TICKET_DESIGN_ASSIGNMENT` for event + ticket class owned by organizer |
| `mintCredentialRows` | Stamps `designRevisionId` + `designAssignmentId` onto `ticket.issued` / credential logs **only when** an active assignment exists |
| `loadStampedOrderDesign` | Loads frozen revision snapshot from the stamp only — **no fallback** to latest assignment (legacy stays cover-only) |
| Guest `/tickets/guest` + order page | Pass frozen `canvas` / `blocks` into `IssuedTicketPass` |
| Later Studio edits | New `publishRevision` creates a new row; previously stamped issued tickets keep their revision |

### Evidence

- Suite: `src/services/tickets/__tests__/order-design-binding.test.ts` — **PASS**
- Report: `artifacts/ticket-preview-a01/pack/design-linkage/design-linkage-acceptance.json`
- Verifies: organizer customization on issued face; immutability after later edits; legacy unstamped null design; cross-organizer assign rejected; preview payloads remain invalid for admission

---

## 2. Export quality

### Root of sparse crops

1. Reveal animation used `opacity-0`, so Playwright/`html-to-image` sometimes captured empty frames.  
2. Evidence cropped `#ticket-artwork` chrome instead of `[data-ticket-canvas]`.  
3. Cookie banner overlay polluted early screenshots.

### Fixes

- Reveal no longer drives opacity to 0 (transform-only).  
- `TicketExportActions` targets `[data-ticket-canvas]`, waits for images, forces `opacity: 1` / `transform: none` for capture.  
- `TemplateCanvas` exposes `data-ticket-canvas` + intrinsic dimensions; `backgroundPosition: center`.

### Before / after

| | Path |
|---|---|
| Before (sparse crop) | `pack/exports/before/cinema-artwork-crop.png` |
| After (canvas face) | `pack/exports/after/cinema-canvas.png` (+ concert / luxury-vip) |
| After PDF | `pack/exports/after/*-export.pdf` |

---

## 3. Production-mode build recovery

### Root cause

Not “heap too small” alone. Concurrent `next dev` on `:3000`/`:3017` held multi‑GB RSS; free RAM collapsed during lint/typecheck and the kernel OOM-killed the build worker. After serialization, remaining failures were deterministic:

1. ESLint false positive: function named `useTemplate` (renamed `openStudioWithTemplate`).  
2. `category-tags.ts` concat typing.  
3. CelePalm `celePalmAddonExpiresAt` months literal inference.

See `pack/BUILD_ROOT_CAUSE.md`.

### Results

| Step | Result |
|---|---|
| Serialized `next build` → `.next-a01-promote` | **PASS** · `BUILD_ID=je9djNHTy7CCdxEHKfR0Q` |
| Smoke `next start` `:3018` | Catalogue / preview / guest **200** |
| Promote `:3000` to `next start` | All 8 representative previews **200** |
| `:3001` | Untouched **200** |

---

## 4. Preview links (artwork evaluation)

Prefer **`:3000`** (`next start`).

| Experience | URL |
|---|---|
| Concert | http://127.0.0.1:3000/tickets/catalogue/preview/live-neon-pulse |
| Cinema | http://127.0.0.1:3000/tickets/catalogue/preview/cinema-premiere-marquee |
| Sporting | http://127.0.0.1:3000/tickets/catalogue/preview/arena-matchday |
| Corporate | http://127.0.0.1:3000/tickets/catalogue/preview/summit-keynote |
| Luxury VIP | http://127.0.0.1:3000/tickets/catalogue/preview/elite-ivory-salon |
| Festival | http://127.0.0.1:3000/tickets/catalogue/preview/festival-lantern-mile |
| GA | http://127.0.0.1:3000/tickets/catalogue/preview/gate-day-pass |
| Elite | http://127.0.0.1:3000/tickets/catalogue/preview/elite-noir-crest |

Full table: `pack/PREVIEW_LINKS.md` (update host to `:3000` when reading older copies).

---

## 5. Evidence pack

`artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip` refreshed to include:

- Screenshots, mobile, opening recordings  
- Designed PNG/PDF samples  
- Studio acceptance JSON  
- Issuance / design-linkage reports  
- Export before/after + `BUILD_ROOT_CAUSE.md`

---

## 6. Git / GitHub

| Item | Value |
|---|---|
| Start checkpoint | `17a01000` |
| Prior checkpoints | `3d130940` · `631f7b11` · `17a01000` |
| This pass | Commit after doc/code staging (see `git log -1`) |
| Remote sync | Branch **ahead of** `origin/integration/post-hetzner-migration` — **not pushed** (no deploy) |

Unrelated CelePalm/settings WIP remains unstaged where possible.

---

## 7. Remaining blockers

1. **Provider sandbox payment verification** — blocked until authorized credentials; live payments not enabled.  
2. **Founder creative approval** — required before any catalogue-wide presentation-style application.  
3. **Browser E2E of full Studio customize → assign → paid confirmPurchase → guest UI** — service-level linkage proven; full authenticated browser journey for assign UI still thin (APIs exist).  
4. **Premium artwork asset loading** — some template image/logo placeholders still show broken-image chrome when remote assets are unavailable in headless capture; composition/export path is fixed.

---

## 8. Security notes

- Preview / Studio guest credentials cannot admit (`isTicketDesignPreviewPayload` includes Studio guest serial).  
- Design stamps are owner-scoped via organizer assignment rows.  
- Legacy orders without stamps are not silently remapped.  
- `/dev/ticket-preview-review` stays host-local.  
- No production deploy; `:3001` protected.
