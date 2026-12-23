# CELEPALM — Commercial Release Record

**Product owner:** CelePalm, inside CeleYou  
**Captured at:** 2026-12-18T16:32Z  
**Git:** `9000d8df` plus uncommitted source  
**Matcher:** `unconfigured`  
**Templates stored:** false  
**Payment authorization:** false  
**Release candidate:** none  
**Commercial availability:** none  

Simulated matching is not a commercial capability. Genuine biometric credentials were not collected.

---

## Stage

**Assignment 08 correction (2026-12-18):** Software device lifecycle (register, activate, challenge, authenticate, revoke) exists for synthetic fixtures. Genuine matching and customer palm collection stay off. Hardware is not procured.

**A — partial.** Consent, withdrawal, software device lifecycle, capture refusal, guest recognize refusal, and admin consent metadata exist.
**B — partial.** Consent, matcher, copy, and admin honesty tests passed.  
**E — not reached.** No approved physical reader was used.

---

## Feature register (summary)

| Feature | Implementation | Verification | Commercial |
|---|---|---|---|
| Consent / withdrawal | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN ISOLATION | internal preview |
| Enrollment / capture | BLOCKED — EXTERNAL DEPENDENCY | VERIFIED IN ISOLATION (refusal) | unavailable |
| Matching / liveness | BLOCKED — EXTERNAL DEPENDENCY | VERIFIED IN ISOLATION (refusal) | unavailable |
| Device lifecycle | PARTIAL | VERIFIED IN ISOLATION | unavailable |
| Transaction-bound authorization | NOT IMPLEMENTED | VERIFIED IN ISOLATION (payment refuse) | unavailable |
| Alternative QR / NFC / profile | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN INTEGRATION on older preview | fallback only |
| Admin consent ledger | PARTIAL | VERIFIED IN ISOLATION | internal preview |
| CelePay / CelePass / event / business integrations | PARTIAL | IMPLEMENTED — VERIFICATION PENDING | unavailable |

Preview `POST /api/v2/celepalm/recognize` returned `matched: false`, `MATCHER_NOT_CONFIGURED`, `authorizesPayments: false`. Live production `/palm` is 404 on the current production BUILD.

---

## Hardware specification and supplier evaluation

Do not purchase hardware until the founder approves a supplier. Evaluate only devices that document all of the following:

1. Commercial palm-vein or equivalent SDK with a supported Linux/Android/Windows integration path.  
2. Presentation-attack detection and a written liveness method.  
3. Matching performance: FAR/FRR or equivalent, with test population and lighting conditions.  
4. Device authentication: unique device identity, signed firmware or equivalent, revocation.  
5. Firmware update and vulnerability process.  
6. Privacy: template location, encryption, retention, deletion, and prohibition on raw-image resale.  
7. Offline vs online matching and what happens when the matcher is unreachable.  
8. Operator enrollment UX that still offers QR/NFC fallback.  
9. No requirement to store templates in the Celeventic admin UI.  
10. Separate financial-acceptance pack if the device will ever approve a payment.

Ordinary smartphone cameras remain unclassified as palm-vein readers.

---

## Integrations prepared, not activated

| Integration | Current rule |
|---|---|
| CeleYou | Bind/consent/status exist. Matching gated. |
| CelePay | Palm is not debit authority. PIN remains required when the ledger is used. |
| CelePass / event admission | QR remains the live admission channel. |
| CeleBusiness / CeleRewards | No biometric entitlement bypass. |
| Third-party access | Not commercially live. |

---

## Privacy rules in force

- Consent store keeps user id, policy version, timestamps.  
- Capture and recognize refuse genuine matching.  
- Admin API returns `templatesStored: false` and no embeddings.  
- Financial biometric authorization requires a later, separate acceptance.

---

## Guide and i18n

CelePalm Guide states matching is not live, cameras are not certified readers, and a scan is not payment authority. Host/guest copy remains EN/FR/zh in `src/lib/celepalm/copy.ts`.

---

## 17-point completion report

1. **Issues:** No matcher, no hardware, production `/palm` 404, add-on Paystack key empty.  
2. **Consolidation:** CelePalm stays inside CeleYou; no second identity stack.  
3. **Preserved:** Consent, withdrawal, guest alternatives, matcher refusal.  
4. **Improved:** Commercial hardware spec and registry honesty.  
5. **New:** None that collect biometrics.  
6. **Admin:** Consent ledger; commercial desk.  
7. **Guide:** Unchanged honesty; still not live.  
8–10. **EN/FR/zh:** Existing CelePalm copy.  
11. **Security:** Recognize rate limit; payment refuse; admin metadata only.  
12. **Cross-service:** CelePay PIN not replaced.  
13. **Browser:** Preview recognize refuse reconfirmed by HTTP. Physical device not used.  
14. **Performance:** Admin consent list paginates.  
15. **Screenshots:** Not a substitute for hardware acceptance.  
16. **Checkpoint:** `9000d8df` uncommitted; preview stale.  
17. **Blockers:** SDK, hardware, privacy approval, production BUILD, memory gate.

CelePalm is **not** a release candidate.
