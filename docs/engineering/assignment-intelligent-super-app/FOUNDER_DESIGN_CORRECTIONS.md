# Founder design and product architecture corrections

**Status:** `IMPLEMENTED — VERIFICATION PENDING` for functional consolidation. Icon concepts are **review-only**. Production `:3001` was not deployed.

## 1. CeleYou icon — preserved

The official production orb remains `public/digital-cards/brands/celeyou-mark.png` (`CELEYOU_MARK_PATH`). It is founder-locked (`CELEYOU_MARK_FOUNDER_LOCKED`). `CeleventicIcon` renders that PNG for `contact-card` and does not regenerate the mark as SVG geometry. Admin download for that id points at the official PNG.

## 2. CelePay + CeleWallet — unified customer experience

CelePay is the customer-facing product. CeleWallet remains the ledger namespace (`/api/v2/celewallet/*`, admin ledger, double-entry books). `/dashboard/celewallet` still aliases onto `/dashboard/celepay`. Launcher and You hub expose one financial app. Quick actions are Scan & Pay, Send, Receive, and Add money — all inside CelePay. Event gift wallets at `/dashboard/wallet` stay a separate EventOS book.

## 3. CeleYou + CeleID — unified identity embodiment

CeleYou remains the customer-facing identity, with the approved icon. `/dashboard/celeid` redirects to `/dashboard/business-card`. `/dashboard/celeid/celepalm` is unchanged. Privacy stays at `/dashboard/privacy-center`. Copy states this is platform identification, not a government credential. Card URLs, QR, and NFC mappings are not rewritten.

## 4. CelePay, CeleMe, CelePocket icon concepts — review only

Nine original vector concepts live in `src/lib/icons/proposals.ts` and `design/icons/proposals/`. They are **not** wired into `CELEVENTIC_ICONS`. Review at `/admin/icons/proposals` (and `/dev/icon-proposals` in non-production). Each has SVG, monochrome, adaptive, and multi-size previews.

| Product | Concepts |
|---|---|
| CelePay | incoming value, money in motion, pay card |
| CeleMe | thread, relay, presence (messaging — supersedes portrait/account marks) |
| CelePocket | companion, aura, presence (intelligence — not calendar/robot/sparkle) |

## 5. Product boundaries

Recorded in `src/lib/ecosystem/product-boundaries.ts`: CeleMe (messenger), CelePocket (personal intelligence), CelePay (payments + wallet), CeleYou (cards / NFC / platform ID), CeleFind (finding), CelePalm (biometric inside CeleYou). See `FOUNDER_VISION_CORRECTION.md`.

## 6. Navigation and aliases

Standalone CeleWallet and CeleID launcher tiles stay off. Historical routes redirect. Settings exposes CelePay beside event wallets. Admin labels: CelePay ledger, Users & accounts.

## Honesty

Live money, live palm matching, and production cutover remain gated. This work continues the isolated `feature/intelligent-super-app` assignment. It does not replace production icons until founder approval.
