# CELEVENTIC Assignment 10 — CelePalm Mobile Recognition and Ecosystem Integration

**Parent:** Aura Group Innovative  
**Ecosystem:** CELE — Connecting Everyday Life & Experiences  
**Captured at:** 2026-12-18T20:12:00Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Source checkpoint:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e` plus uncommitted Assignment 09 and Assignment 10 work  
**Production BUILD:** `GeUDPVA1srqOZmr7GsAjB` · commit `998b84157e11` · left undisturbed  
**Integration preview BUILD:** `je9djNHTy7CCdxEHKfR0Q` · older than this HEAD  
**Commercial availability:** none  

This assignment continued Assignments 04–09. It did not create a second identity store or wallet ledger, did not collect real biometrics, did not purchase hardware or SDKs, did not simulate a successful palm match, and did not activate live money.

Evidence directory: `artifacts/assignment-10-celepalm-mobile/`

---

## 1. Inspection findings

**Status:** VERIFIED by repository inspection.

| Area | Finding |
|---|---|
| CelePalm matcher | `unconfigured`. Every match returns `MATCHER_NOT_CONFIGURED`. Client match booleans rejected. 1:N gated. |
| Camera preview | MediaDevices outline existed. No quality loop. Research flag default off. |
| Guest `/palm` | Button called recognize and refused honestly. No camera. |
| Universal Scanner | QR camera + paste. No CelePalm or Web NFC mode. |
| Enrollment | Consent, bind, add-on, synthetic capture refusal. No password step-up. Left/right status not persisted as channel prefs. |
| CeleYou | Canonical public profile, Smart QR `/c/…`, NFC `/n/…` remain the live sharing channels. |
| CelePay | Recipient lookup by handle, phone, or Receive QR. PIN/passkey authorize debit. Login is not payment authority. |
| Admin | Consent ledger and device status. No raw templates. |
| Guide / i18n | CelePalm article existed. CelePalm UI used `copy.ts` EN/FR/zh. Catalog required ZH completeness. |
| Duplicates | `/palm` and `/scan/palm` are parallel guest surfaces. Both were kept. `/scan/palm` remains the research-flag camera; `/palm` is the product guest scanner. |

Working lifecycle from Assignments 04–09 was preserved: consent, withdrawal, device register/activate/revoke, challenge consume, synthetic capture refusal.

---

## 2. Technology evaluation

**Status:** VERIFIED as an evaluation. Matching remains **BLOCKED**.

No **independently validated** smartphone palm-print recognition solution is available from public evidence. Vendor-documented smartphone / standard-camera palm-print products exist and are evaluation candidates only. None is licensed, configured, or accepted.

Full candidate records: `artifacts/assignment-10-celepalm-mobile/technology-evaluation.md` and `artifacts/assignment-10-celepalm-mobile/recognition-candidates.json`.

| Option | Decision |
|---|---|
| MediaDevices / getUserMedia | Adopted for capture. HTTPS required. |
| Canvas luminance / sharpness / motion | Adopted for guidance only. |
| MediaPipe Hand Landmarker | Evaluated. Apache-2.0 and maintained. Deferred. Landmarks are not identity. |
| Apple Vision hand pose / Android ML Kit | Evaluated as platform vision APIs. Not palm identity. |
| OpenCV | Evaluated. Not added. Cannot validate palm-print identity. |
| ONNX Runtime Web/Server | Evaluated. No approved licensed model to run. |
| Innovatrics SFE Toolkit 4.10.0 palm + DOT Palm capture + DIS | Strongest documented smartphone/standard-camera evaluation candidate. Quote required. Not purchased. Independent palm-matching accuracy UNVERIFIED. Not configured. |
| PalmID Mobile Edge SDK / Sign-In | Secondary smartphone RGB palmprint candidate. Phone path is palmprint-only. Vendor cloud by default. Quote required. Independent accuracy UNVERIFIED. Not configured. |
| Neurotechnology MegaMatcher palm print | Real matcher for AFIS / palm-print scanners. Not documented as smartphone RGB palm capture. |
| Fujitsu PalmSecure, Keyo, and other dedicated terminals | Palm-vein or dedicated-scanner products. RGB cameras are not palm-vein readers. Current Fujitsu and Amazon One official pages were not retrievable. |
| Academic models such as CompNet / CCNet | Research only. CompNet is CC BY-NC 4.0. Not commercial matching systems. |
| Existing provider adapters | Kept fail-closed. |

Hand landmarks, image hashes, ordinary image similarity, and simulated matches are **not** biometric identity evidence. Unlicensed models were not added. Training data was not collected. Nothing was purchased.

If the founder later authorizes a vendor evaluation, Innovatrics is the most suitable controlled-prototype candidate, with public 1:N still off and customer biometrics still forbidden until a separate approval. Until then the honest prototype path remains QR/NFC-assisted verification plus fail-closed camera capture.

Decision constants: `src/lib/celepalm/technology-decision.ts`

---

## 3. Camera infrastructure

**Status:** IMPLEMENTED — VERIFICATION PENDING on HEAD preview. Physical-device acceptance **BLOCKED**.

`CelePalmCameraPreview` now:

- Checks secure context and `getUserMedia`
- Prefers the rear camera and can switch front/rear
- Handles permission denied, missing camera, and unsupported devices
- Samples frames for lighting, blur, motion, and centre fill
- Offers controlled retries, then QR/NFC alternatives
- Stops tracks on cancel/unmount
- Submits to recognition and always expects a fail-closed result while the matcher is unconfigured
- States that a phone RGB camera is not a palm-vein reader and that the default Camera app does not recognize CelePalm

Hand landmark detection remains unsupported. Quality heuristics never identify a person.

---

## 4. Enrollment architecture

**Status:** IMPLEMENTED — isolated tests. Genuine enrollment **BLOCKED**.

- Voluntary, signed-in, owner-only
- Consent required
- Password step-up before a mobile enrollment attempt; PIN accepted when the CeleWallet PIN service is reachable
- Third-party `userId` refused
- Left/right status stored as `BLOCKED_MATCHER` after a refused attempt
- Smartphone RGB channel recorded as a device class `smartphone-rgb-camera` with a non-biometric channel reference
- Completion still refuses because the matcher is unconfigured
- No raw palm image or template stored
- Suspend, revoke, consent withdrawal, and preference updates available
- Notification written on refused enrollment and revoke

Matching remains fail-closed until a validated provider exists.

---

## 5. Public CeleYou discovery

**Status:** architecture IMPLEMENTED. Resolution **BLOCKED** by unconfigured matching.

A guest may open `/palm` without an account. Capture can run. Recognition always refuses. A profile is never returned.

Resolution, when a future approved matcher exists, will still require:

- reliable match
- active credential
- public discovery opt-in
- published profile
- active entitlement
- not revoked or suspended
- permitted action
- valid challenge
- privacy satisfied

The destination remains the existing canonical CeleYou public profile. URLs, QR, and NFC were not replaced. Private contact, wallet, and restricted fields are never returned. Uncertain or failed match offers QR/NFC. No match was simulated.

Public 1:N stays **OFF**. QR-assisted or NFC-assisted 1:1 still fail closed on the matcher. Uploaded-photo identification and candidate lists are refused.

---

## 6. Universal Scanner

**Status:** IMPLEMENTED — source. HEAD browser verification **BLOCKED**.

`/dashboard/scan` now offers QR, NFC, and CelePalm modes. QR resolve is unchanged. NFC uses Web NFC when the browser exposes `NDEFReader`; otherwise it says NFC is unavailable. CelePalm uses the shared camera preview and `/api/v2/celepalm/discover`.

Stages stay separate: capture → recognition → authorization → resolution → execution. Biometrics never bypass service authorization.

---

## 7. CelePay Scan Palm to Pay

**Status:** sandbox architecture IMPLEMENTED. Recipient resolution **BLOCKED**.

Signed-in Send Money now offers Scan Palm. The journey calls `/api/v2/celepalm/pay-discover` and stops at recognition refusal. Handle, phone, and Receive QR lookup remain. PIN/passkey remain the debit authority.

Evidence: palm match failure did not settle; a sandbox PIN transfer still completed on PostgreSQL `127.0.0.1:55432`.

Recipient palm recognition never debits either account.

Merchant-assisted scan: `/api/v2/celepalm/merchant-scan`. Merchant scan cannot debit. Customer authorization remains required. Matching failure creates no payment request.

Dedicated terminal payment: `/api/v2/celepalm/terminal-pay`. Device lifecycle from Assignment 08/09 remains. Biometric payment authorization is **DISABLED**. PIN or passkey remain required.

---

## 8. Dashboard, guest scanner, admin

**CeleYou CelePalm page:** enrollment status, left/right, public discovery preference, payment recipient preference, device list, suspend, revoke, QR/NFC alternatives, honest matching note. No new account or subscription engine.

**Guest `/palm`:** camera-first, no account required, fail-closed matching, QR/NFC/profile alternatives. Guests cannot access private info, balances, messages, admin, or unauthorized admission.

**Admin:** provider health, flags, enrollment stats, consent pagination, device pagination, recent failure kinds, retention honesty. Ordinary admins still do not receive raw images or templates.

---

## 9. Privacy and security

**Status:** controls IMPLEMENTED. Ghana certification **NOT APPLICABLE** — requirements documented, not claimed as certified.

- Purpose-limited consent and withdrawal
- Voluntary presentation
- Challenge expiry and replay refusal from existing lifecycle
- Rate limits on recognize, discover, pay-discover, and merchant-scan
- Client match boolean rejection
- Uploaded-photo identification refused
- Raw image retention refused
- Non-biometric alternatives preserved
- PAD remains dependent on approved hardware/SDK

Commercial biometric security is not claimed from unvalidated models.

Ghana Data Protection Act, 2012 (Act 843) implications recorded for founder review: lawful basis, purpose limitation, data minimisation, security, and data-subject rights. This assignment does not certify compliance.

---

## 10. Performance and physical devices

**FAR/FRR:** **BLOCKED**. Genuine measurement needs approved participants and a validated provider. No percentages were invented.

**Physical devices:** **BLOCKED**. `lsusb` showed a Linux Foundation root hub and a QEMU Tablet only. No iPhone, Android phone, or security key. Virtual/source tests are not genuine camera acceptance.

**HEAD preview build:** **BLOCKED** by the memory gate (`available=11939 MiB`, `swap_used=2201 MiB > 2048`). New UI was not browser-verified on the older preview BUILD `je9djNHTy7CCdxEHKfR0Q`.

---

## 11. Verification evidence

| Check | Result |
|---|---|
| Assignment 10 mobile tests | 10/10 pass |
| Existing CelePalm matcher/consent/hardware/lifecycle/copy tests | pass |
| Locale catalog ZH completeness | pass |
| Universal Scanner QR retry tests | pass |
| Guide catalog tests | pass |
| Sandbox PIN binding | 3/3 pass |
| Palm fail + PIN settle | pass |
| Preview `:3000` health | 200 · BUILD `je9djNHTy7CCdxEHKfR0Q` |
| Preview recognize | `matched: false`, `MATCHER_NOT_CONFIGURED` |
| Preview new discover / pay-discover | 404 — expected, HEAD not promoted |
| Production `:3001` health | 200 · BUILD `GeUDPVA1srqOZmr7GsAjB` |
| Production `/palm` | 404 — production undisturbed |
| GitHub push | none |
| Production deploy | none |

---

## 12. Database

SQLite additive:

- `celepalm_enrollments.palmSide`, `purpose`, `qualityStatus`
- `celepalm_channel_preferences`

`prisma db push` later refused an unrelated `commerce_sandbox_checkouts` unique-index redefine. The additive CelePalm columns and table are present on `prisma/integration-test.db`. No destructive migration. Production databases were not touched.

---

## 13. Completion report

1. **Existing issues identified** — Matching unconfigured; camera lacked quality guidance; Universal Scanner had no CelePalm mode; Scan Palm to Pay was absent; public 1:N had to stay off; HEAD preview older than source.  
2. **Duplicate functionality consolidated** — Guest discovery, scanner palm mode, and pay discovery share the fail-closed pipeline. QR and NFC remain the live identity channels. `/palm` and `/scan/palm` both remain.  
3. **Features preserved** — Consent, add-on, bind, device lifecycle, QR scanner, CelePay PIN/passkey, CeleYou public URLs.  
4. **Functionality improved** — Camera guidance, honest guest scanner, enrollment step-up, channel preferences, admin provider health.  
5. **New functionality implemented** — Discovery, pay-discover, merchant-scan, terminal-pay refusal, preferences API, quality heuristics.  
6. **Administrative controls updated** — Provider health, flags, stats, retention, paginated consent/devices. No raw biometrics.  
7. **Guide documentation updated** — CelePalm article now covers camera HTTPS, fail-closed matching, guest scan, and CelePay.  
8. **English translation coverage** — CelePalm copy and catalog keys.  
9. **Chinese translation coverage** — Matching ZH catalog keys; locale catalog test passed.  
10. **French translation coverage** — CelePalm copy and catalog keys.  
11. **Security and permission verification** — Isolated tests for fail-closed match, step-up, third-party refusal, client boolean rejection, palm-not-debit. HEAD unauthorized browser checks **BLOCKED**.  
12. **Cross-service integration verification** — CeleYou URLs preserved; CelePay PIN path still settles in sandbox; palm cannot debit.  
13. **Browser test results** — **BLOCKED** for new HEAD UI. Older preview `/palm` 200; production `/palm` 404.  
14. **Performance verification** — FAR/FRR **BLOCKED**. No invented percentages.  
15. **Screenshots** — None captured. Browser recordings were not faked.  
16. **Exact commit and preview build** — Source `549ab1fb1a40163fde991fc1ed12164ca6fc334e` plus uncommitted work. Preview BUILD `je9djNHTy7CCdxEHKfR0Q`. Production BUILD `GeUDPVA1srqOZmr7GsAjB` commit `998b841`.  
17. **Remaining limitations and blockers** — No independently validated or licensed smartphone matcher; Innovatrics and PalmID remain unpurchased evaluation candidates; no MediaPipe runtime; no phones; memory gate refuses HEAD build; public 1:N off; biometric payment authorization disabled; live money off.

---

## 14. Status summary

| Item | Status |
|---|---|
| Technology evaluation | VERIFIED |
| Camera + quality guidance | IMPLEMENTED — VERIFICATION PENDING |
| Fail-closed matching / discovery / 1:N | VERIFIED in isolation |
| Enrollment step-up and channel prefs | IMPLEMENTED — VERIFICATION PENDING |
| Universal Scanner modes | IMPLEMENTED — VERIFICATION PENDING |
| CelePay Scan Palm to Pay sandbox | IMPLEMENTED — VERIFICATION PENDING; settlement of palm path refused VERIFIED in isolation |
| Merchant-assisted and terminal payment | PARTIAL — architecture and refusal only |
| Admin / Guide / i18n | IMPLEMENTED — VERIFICATION PENDING |
| Physical camera acceptance | BLOCKED |
| FAR/FRR | BLOCKED |
| HEAD preview browser verification | BLOCKED |
| Live matching / live money / production completion | NOT IMPLEMENTED |

---

## 15. Founder decisions required

1. Approve or decline a quoted evaluation of Innovatrics SFE Toolkit palm recognition, with PalmID as a secondary candidate. Independent accuracy is still UNVERIFIED. Do not collect customer biometrics during evaluation without a separate approval.
2. Approve or decline palm-vein hardware and PAD.  
3. Decide whether MediaPipe may be added later for guidance only.  
4. Provide iPhone and Android devices for genuine camera acceptance.  
5. Authorize approved participants before any FAR/FRR measurement.  
6. Clear the memory gate before a HEAD preview build.  
7. Keep biometric payment authorization disabled until a separate acceptance.  
8. Keep public 1:N off until accuracy, privacy, scalability, and security acceptance.
