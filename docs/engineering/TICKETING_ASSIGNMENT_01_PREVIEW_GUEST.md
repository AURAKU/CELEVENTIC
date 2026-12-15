# Assignment 01 — Ticket Preview & Digital Guest Experience

**Date:** 15 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**HEAD (base):** `2003682b91d5f2defb1aa8f8f1def4216bda939b`  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Verification preview:** `http://127.0.0.1:3017` (`NEXT_DIST_DIR=.next-ticket-preview-a01`)  
**Protected:** `:3000` (restored `next start`) and production `:3001` — not modified for this assignment  

Working tree includes Assignment 01 implementation (not yet committed unless founder requests).

---

## 1. Existing implementation findings (verified)

| Area | Status |
|---|---|
| 70 published templates / 14 collections | Verified in catalog code |
| Public catalogue `/tickets/catalogue` | Works |
| Prior public preview | Canvas + formats + zoom/fullscreen; **no admission-first strip, no shared guest shell** |
| Ticket Studio | Same `TemplateCanvas`; Preview toggled editor interaction only — **no Preview as Guest** |
| Guest retrieve `/tickets/guest` | Order + key → small QR card — **receipt-like, not a designed digital pass** |
| My Tickets `/tickets/my` | Auth order list (violet TIX-4 styling) |
| Issued design linkage | **Gap:** credentials API does not attach Studio design snapshot to issued tickets |
| PDF/image exports | Guest download of QR PNG only; no shared designed PDF export yet |
| Admin ticket templates | Inventory/review page existed; now shows proposed presentation style |
| Guide / i18n | Catalogue strings present; guest presentation keys added EN/FR/zh |

---

## 2. Competitive research (sources)

| Platform | Strengths | Weaknesses / lesson for Celeventic |
|---|---|---|
| **Ticketmaster + Apple Wallet** ([business.ticketmaster.com wallet guide](https://business.ticketmaster.com/apple-wallet-passes-design-best-practices-and-fan-engagement-guide-2/), [Apple Wallet HIG](https://developer.apple.com/wallet/get-started/), [TM help](https://help.ticketmaster.com/hc/en-us/articles/9612381551761-How-do-I-use-Apple-or-Google-Wallet)) | Wallet as primary entry; large scannable codes; brightness/orientation assist; Know-Before-You-Go messaging | App/account heavy; rotating barcodes frustrate screenshots; cluttered passes hurt scan |
| **Eventbrite** ([Eventbrite app tickets update](https://www.eventbrite.com/blog/eventbrite-app-tickets/), NeatPass Eventbrite notes) | Guest retrieval without always needing an organizer account; static QR can be saved offline | Wallet support inconsistent; PDF removed from email → support load |
| **DICE** ([DICE help offline](https://dicefm.zendesk.com/hc/en-gb/articles/19414143889169-How-to-access-your-tickets-if-you-can-t-get-on-the-app), NeatPass DICE notes) | Strong anti-scalping; offline after first view | App-first barrier; QR late activation; weak Wallet story |
| **Apple / Google Wallet** | Lock-screen relevance, NFC option, offline | Issuer must ship `.pkpass` / Google passes — commercially consequential |

**Celeventic opportunity (not a clone):** design-led ticket artwork (catalogue → Studio) + **admission-first QR** that never waits on cinema reveals + guest retrieval without forced account + clear demo vs real credentials.

---

## 3. Customer experience weaknesses addressed

1. Preview felt like a design canvas, not a guest product.  
2. No immediate gate-ready QR strip.  
3. Studio lacked true guest simulation.  
4. Guest retrieve looked like a support form + tiny QR.  
5. No founder review board for presentation styles A–F.  
6. Lifecycle display was binary (Ready/Admitted).

---

## 4. Implemented (working)

### A. Public template preview
- Route: `/tickets/catalogue/preview/[id]`
- Shared `TicketGuestExperience` (`mode=template-demo`)
- Admission-first sticky QR (demo payload `celeventic-ticket-design-preview`)
- Formats, zoom, fullscreen, replay, event-info side, reduced-motion
- Use this template → login → Studio `?template=&format=`

### B. Studio Preview as Guest
- Ticket Studio control **Preview as Guest** (EN/FR/zh via locale provider)
- Same `TemplateCanvas` snapshot + guest shell
- Demo serial `STUDIO-GUEST-PREVIEW-NOT-VALID`

### C. Guest / issued presentation
- `/tickets/guest` uses `IssuedTicketPass` (admission-first shell)
- Authenticated `/tickets/orders/[orderId]` now uses the same `IssuedTicketPass` shell (replacing violet TIX-4 card)
- `/tickets/my` brand-aligned to Celeventic teal; opens order experience for QR
- Lifecycle labels: upcoming / valid / admitted / expired / cancelled / refunded / revoked / transferred / demo
- Download QR image + share retained

### Presentation styles (proposed, collection-mapped)
`classic | cinematic | luxury | sporting | professional | collectible`  
Mapped per collection in `presentation-styles.ts` — **not** force-applied as a catalogue-wide creative mandate.

### Creative review environment
- Dev-only: `/dev/ticket-preview-review` (`NODE_ENV=production` → 404)
- Representative templates including elite; style override; compare / public / studio / fixture modes

### Admin / Guide / i18n
- Admin inventory shows presentation proposal + creative review link
- Guide steps for preview, Preview as Guest, guest receive, QR access, statuses (DB force-seeded)
- EN/FR/zh guest presentation strings

---

## 5. Proposed (founder approval required)

- Apply one presentation style across all 70 templates  
- Native Apple/Google Wallet pass issuance  
- Secure transfer, NFC credentials, CelePocket event assistance  
- Linking issued orders to immutable Studio design revisions for full artwork on guest pass  
- Post-event commemorative mode productization  

---

## 6. Blocked / incomplete

| Item | Reason |
|---|---|
| Authenticated Studio customize + Preview as Guest E2E | Requires login session in browser matrix |
| Sandbox purchase → real issuance → scan reject demo | Issuance dependency; demo QR uses preview payload only |
| PDF designed-ticket export | No shared designed PDF pipeline for tickets yet |
| Port 3000 serving this WIP | `:3000` is `next start` (prebuilt); verification used **`:3017`** |

---

## 7. Browser evidence

Artifacts: `artifacts/ticket-preview-a01/`

| Check | Result |
|---|---|
| Catalogue | PASS |
| Public preview admission-first + demo QR | PASS |
| Format / fullscreen / replay | PASS (after exit-fullscreen fix) |
| Use this template → Studio login callback | PASS |
| Mobile preview | PASS |
| Creative review + style switch + fixture | PASS |
| Guest retrieve form | PASS |
| Guide Preview as Guest / admission QR copy | PASS |
| Reduced motion hides replay | PASS |
| Demo QR ≠ admission credential | Implemented (preview payload); live scan reject not re-run this pass |

---

## 8. Security notes

- Preview / Studio guest / fixture serials are clearly demo and use non-admission QR payload.  
- Guest retrieve still requires order ownership via account or retrieval key.  
- Presentation lifecycle is display-only; admission APIs remain authoritative.  
- Dev review route is production-gated.

---

## 9. Exact identity

- Base commit: `2003682b`  
- Verify server: `127.0.0.1:3017` · `NEXT_DIST_DIR=.next-ticket-preview-a01`  
- Production `:3001` untouched  
