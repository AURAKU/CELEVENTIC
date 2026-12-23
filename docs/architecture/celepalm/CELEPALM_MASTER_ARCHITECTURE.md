# CelePalm — Master Architecture

**Product:** CelePalm · **Tagline (provisional):** Your Identity. In Your Hands.  
**Parent:** Celeventic · **Primary resolve target:** existing CeleYou public identity via CeleID  
**Status:** RESEARCHED / DESIGNED foundations — **not** accepted biometric verification, **not** deployed  

## Mandate

Contactless palm-based **authorized profile sharing**, complementary to TAP / SCAN / SHARE / SEARCH.  
**No match ≻ wrong match.** Presentation must never invent recognition success.

## Modular components (provisional names)

| Component | Responsibility | Public exposure |
|---|---|---|
| CelePalm Vision | Hand detect, pose/quality cues | Capability status only |
| CelePalm Capture | Camera lifecycle, guided capture | Browser/native UI |
| CelePalm BioCore | Model research, templates, versions | **Never** public APIs |
| CelePalm Live | PAD / liveness research | Binary/uncertain fail-closed |
| CelePalm Match | Session-bound **verification** only | No open-world ID search |
| CelePalm Trust | Consent, retention, revocation | Contracts + audit |
| CelePalm Resolve | Map authorized result → CeleYou public URL | Public profile only |
| CelePalm Shield | Rate limit, replay, kill-switch | Ops / admin |

## Identity methods (CeleYou)

1. TAP — NFC · 2. SCAN — QR · 3. SHARE — URL · 4. SEARCH — username · 5. PALM — gated biometric share  

All resolve to the **same** authorized CeleYou public card. No duplicate CelePalm profile.

## Phase gates

| Phase | Scope | Gate |
|---|---|---|
| PALM-0 | Research & feasibility | Docs |
| PALM-1 | Camera UX + hand guidance | Flag `celepalmCameraPreview` |
| PALM-2 | Enrollment UX + consent | Flag `celepalmEnrollmentUi` — **no real biometrics** |
| PALM-3+ | Matching / PAD / templates | Explicit owner + security/privacy acceptance |
| Production | Hostinger / AWS | Separate release approval |

## Non-goals (current)

- Unrestricted “upload palm → identify stranger”  
- Palm-based payments / wallet unlock  
- Silent enrollment · minor enrollment · admin enroll-on-behalf  
- Stock OS camera recognizing CelePalm without OS support  

## Related docs

See sibling `CELEPALM_*` files in this folder and `docs/progress/CELEPALM_PROGRESS_REGISTER.md`.
