# Assignment 01 — Ticket Preview & Digital Guest Experience

**Date:** 15 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**Base HEAD:** `2003682b91d5f2defb1aa8f8f1def4216bda939b`  
**Scoped checkpoints:**  
- `3d1309404cae548c63f1a3bf6b04629c25106640` — template-first preview / guest shell / designed PDF  
- `631f7b110f919f9a71d6b78be24989bdedb10840` — evidence manifests, Guide guest-preview steps, Studio guest serial rejection  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  

**Integration preview (preferred):** `http://127.0.0.1:3000` (`NEXT_DIST_DIR=.next-ticket-preview-a01`, `next dev`)  
**Verification fallback:** `http://127.0.0.1:3017` (same candidate dist; preserved)  
**Production:** `:3001` untouched  

Creative review pack: `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip` (also `.tar.gz`)

---

## Status (honest)

Assignment 01 is **not claimed complete**. Delivered work below is verified where listed; remaining blockers are explicit.

| Requirement | Status |
|---|---|
| Preserve progress + scoped checkpoint vs `2003682b` | Done (`3d130940`) |
| Representative public / guest visual previews | Done on `:3000` / `:3017` |
| Screenshots + opening recordings | Done (pack) |
| Designed PDF / image samples | Done (pipeline + samples); artwork crop quality varies by template |
| Authenticated Studio journey | Done (Playwright evidence) |
| Isolated issuance / admission | Done (sandbox journey + design-preview reject) |
| Provider sandbox payments | **Blocked** — credentials unavailable |
| Admin / Guide / EN·FR·zh | Done for affected surfaces |
| Promote candidate to `:3000` | Done (verified candidate); production `next build` **OOM-blocked** |
| Catalogue-wide style A–F rollout | **Not done** — founder approval required |

---

## 1. Accessible preview links (evaluate actual ticket artwork)

Prefer **`:3000`**. Full table: `artifacts/ticket-preview-a01/pack/PREVIEW_LINKS.md`.

| Experience | Public template preview |
|---|---|
| Concert | http://127.0.0.1:3000/tickets/catalogue/preview/live-neon-pulse |
| Cinema | http://127.0.0.1:3000/tickets/catalogue/preview/cinema-premiere-marquee |
| Sporting | http://127.0.0.1:3000/tickets/catalogue/preview/arena-matchday |
| Corporate conference | http://127.0.0.1:3000/tickets/catalogue/preview/summit-keynote |
| Luxury VIP | http://127.0.0.1:3000/tickets/catalogue/preview/elite-ivory-salon |
| Festival | http://127.0.0.1:3000/tickets/catalogue/preview/festival-lantern-mile |
| General admission | http://127.0.0.1:3000/tickets/catalogue/preview/gate-day-pass |
| Elite collection | http://127.0.0.1:3000/tickets/catalogue/preview/elite-noir-crest |

Also: catalogue `/tickets/catalogue` · Studio `/dashboard/ticketing/studio?template=live-neon-pulse&format=portrait` · Guest `/tickets/guest` · My Tickets `/tickets/my`  
Dev-only creative board: `/dev/ticket-preview-review` (host-local; not for public exposure).

For each preview: admission-first QR, formats, fullscreen, replay, event-info (front/back), mobile/desktop, download image / designed PDF.

---

## 2. Creative evidence pack

Root: `artifacts/ticket-preview-a01/pack/`

| Asset | Path |
|---|---|
| Desktop opening screenshots | `pack/screenshots/*-desktop-open.png` |
| Artwork crops | `pack/screenshots/*-artwork.png` |
| Admission QR crops | `pack/screenshots/*-admission-qr.png` |
| Fullscreen / event-info | `pack/screenshots/*-fullscreen.png`, `*-event-info.png` |
| Mobile | `pack/mobile/*-mobile.png` |
| Opening recordings (webm) | `pack/recordings/*-opening.webm` |
| Designed PNG / PDF samples | `pack/exports/*` |
| Locale samples (zh/fr) | `pack/exports/elite-ivory-salon-locale-*.{png,pdf}` |
| Studio acceptance | `pack/studio/` + `studio-acceptance.json` |
| Issuance / admission | `pack/issuance/` |
| Downloadable ZIP | `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip` |

PDF pipeline: browser/PNG capture of designed face → `POST /api/ticketing/export/designed` (pdf-lib, portrait **720×1280**). CJK/French glyphs live in the artwork PNG (footer uses Latin StandardFonts). Demo exports stamped **DEMO — not valid for admission**.

---

## 3. Authenticated Studio acceptance

Executed against `:3017` with platform organizer account (isolated `integration-test.db`).

Journey: **Catalogue → Select Template → Authenticate → Studio → Customize → Preview as Guest → Save → Refresh → Restore → Preview Again** — **PASS**  
Evidence: `pack/studio/01-catalogue.png` … `09-preview-again.png`, `studio-acceptance.json` (`passed: true`).

Verified:

- Guest preview shows demonstration credentials (`STUDIO-GUEST-PREVIEW-NOT-VALID` / DEMO copy).
- Preview QR payload `celeventic-ticket-design-preview` is rejected by `qrService` (`status: not_found`, feedback: cannot grant admission).
- Studio guest serial is also treated as a design-preview payload (model helper + unit test).

---

## 4. Issued-ticket / issuance / admission

| Check | Result |
|---|---|
| Isolated ticket journey (reserve → sandbox `confirmPurchase` → QR → refund) | **PASS** (2/2) |
| Unauthorized My Tickets | Redirect (307) |
| Guest retrieve form | Public form; retrieval still needs order + key |
| Design-preview QR admission | **PASS** — rejected with explicit feedback |
| Duplicate admission rejection | Covered by existing ticket/QR service suite; not re-run end-to-end against live gate this pass |
| Consistent IssuedTicketPass rendering | Implemented on `/tickets/guest`, `/tickets/orders/[orderId]`, My Tickets entry |
| Published design revision on every issued pass | **Gap remains** — issued credentials may lack Studio design snapshot |
| Provider sandbox payments (Paystack/Hubtel) | **Blocked** — provider credentials unavailable; live payments not enabled |

Report: `pack/issuance/issuance-admission.json`, `design-preview-reject.json`.

---

## 5. Administrative controls, Guide, localization

- Admin Ticket Templates inventory shows proposed presentation style + creative review link (`src/app/admin/ticket-templates/`). Auth-gated (307 when signed out).
- Guide `tickets-overview` / `tickets-organizer` (completeness) updated for guest preview, Preview as Guest, save/restore, admission-first QR, demo ≠ admit.
- EN / FR (`extra-translations.ts`) and zh (`zh-messages.ts`) cover guest presentation, Studio Preview as Guest, export actions.

Presentation styles A–F remain **collection-mapped proposals only** — not force-applied across all 70 templates.

---

## 6. Preview environment / build identity

| Port | Role | Identity |
|---|---|---|
| **3000** | Integration preview (Assignment 01 candidate) | `NEXT_DIST_DIR=.next-ticket-preview-a01` · `next dev` · host `127.0.0.1` |
| **3017** | Verification fallback (preserved) | Same `NEXT_DIST_DIR` |
| **3001** | Production | Untouched |

Production `next build` into `.next-a01-promote` was **OOM-killed** repeatedly (swap exhaustion). Candidate is therefore served via the verified dist on `next dev` for founder review. Re-attempt production build when swap/memory headroom exists, then swap `:3000` to `next start` without touching `:3001`.

---

## 7. Remaining blockers

1. **Provider-level payment verification** — blocked without sandbox provider credentials (isolated issuance stands in).  
2. **Issued ticket ↔ published Studio design revision** — still incomplete for full artwork on every issued pass.  
3. **Production `next start` on `:3000`** — blocked by OOM during `next build`.  
4. **Founder creative approval** — required before any catalogue-wide presentation-style application.  
5. **Export crop fidelity** — some `#ticket-artwork` captures remain sparse for image-heavy templates; use full desktop-open screenshots + live links for artwork judgment.

---

## 8. Security notes

- Preview / Studio guest / fixture serials are demo-only; design-preview payloads cannot admit.  
- Guest retrieve requires order ownership via account or retrieval key.  
- Lifecycle labels are display-only; admission APIs remain authoritative.  
- `/dev/ticket-preview-review` stays development-oriented and host-local — do not expose publicly.  
- Live payments were not enabled.

---

## 9. Exact identity

- Base: `2003682b91d5f2defb1aa8f8f1def4216bda939b`  
- Checkpoints: `3d130940` · `631f7b11`  
- Preview dist: `.next-ticket-preview-a01`  
- Evidence pack: `artifacts/ticket-preview-a01/A01-CREATIVE-REVIEW-PACK.zip`  
