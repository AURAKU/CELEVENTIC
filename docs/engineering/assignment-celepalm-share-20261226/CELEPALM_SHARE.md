# CelePalm Share — 2026-12-26

**Matching status:** `unavailable` (`MATCHER_NOT_CONFIGURED`).  
**Do not advertise live palm recognition.** RGB smartphone cameras are not palm-vein or payment-grade hardware.

## What this assignment adds

Consent-based, owner-authorized sharing sessions so a guest scanner can later resolve the **existing** public CeleYou URL (`/u/…` or `/c/…`) after a verified biometric match.

| Capability | Status |
|------------|--------|
| Left/right enrollment records (no templates stored) | Existing, fail-closed |
| Guided RGB camera + quality heuristics | Existing (guidance only) |
| Explicit consent + public-discovery opt-in | Existing |
| Short-lived share sessions (15 min) | **Implemented** |
| Guest join without an account (`/share/palm/{token}`) | **Implemented** |
| Session-bound verify API + decision states | **Implemented** — never `VERIFIED_MATCH` today |
| QR / NFC fallback | **Implemented** (honest copy) |
| Owner revoke / delete session | **Implemented** |
| Admin privacy-preserving session counts | **Implemented** |
| Genuine palmprint / palm-vein matching | **EXTERNAL DEPENDENCY** |
| Auth / Pay / admission via palm | **NOT IMPLEMENTED** (hard-separated) |

## Decision states

`VERIFIED_MATCH` · `INSUFFICIENT_QUALITY` · `UNCERTAIN_MATCH` · `NO_VERIFIED_MATCH` · `CONFLICTING_FEATURES` · `PRESENTATION_ATTACK_SUSPECTED` · `SHARING_DISABLED` · `SESSION_EXPIRED` · `UNSUPPORTED_DEVICE` · `SERVICE_UNAVAILABLE`

A configured matcher still cannot skip session, consent, quality, or PAD gates. Closest-profile fallback is forbidden.

## External dependency to complete matching

A licensed, independently evaluated smartphone **palm-print** SDK (evaluation candidates already recorded in `src/lib/celepalm/technology-decision.ts`: Innovatrics SFE / PalmID Mobile Edge). Required before `VERIFIED_MATCH`:

1. Founder-approved purchase and DPA.
2. Held-out accuracy evaluation (FMR/FNMR, PAD, left/right, devices, lighting) — not claimed 99.9%.
3. Template encryption, key management, and retention policy.
4. Physical-device acceptance on iOS Safari and Android Chrome.

Until then, verify returns `SERVICE_UNAVAILABLE` / `MATCHER_NOT_CONFIGURED` and offers QR/NFC.

Histogram / hand-landmark matching from the intelligence worktree is **not** taken: it is not identity-grade and must not be presented as recognition.

## Browser compatibility (honest)

getUserMedia camera preview can work on HTTPS iOS Safari and Android Chrome when permission is granted. The stock Camera app does **not** recognize CelePalm. Native iOS/Android inference is not shipped.
