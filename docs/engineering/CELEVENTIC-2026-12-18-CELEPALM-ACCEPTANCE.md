# CELEVENTIC — CelePalm Engineering Acceptance Record

**Reporting period:** 18 December 2026  
**Parent company:** Aura Group Innovative (AGI)  
**Workstream:** CELEPALM — Biometric Identity and Authorization  
**Captured at:** 2026-12-18T16:00:24Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Git checkpoint:** `9000d8dfb0d06dfe23916b9adc5a94faaf3122f4` plus uncommitted working-tree corrections listed below  
**Preview:** port 3000, BUILD_ID `je9djNHTy7CCdxEHKfR0Q` (not this source tree)  
**Production:** port 3001, BUILD_ID `GeUDPVA1srqOZmr7GsAjB`, commit `998b84157e11` — left undisturbed  

Classifications: **VERIFIED** · **IMPLEMENTED — VERIFICATION PENDING** · **PARTIAL** · **BLOCKED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

A visible control is not classified as functional unless the underlying behavior was tested. Simulated, sandbox, browser, physical-device, and provider-level evidence are distinguished.

CelePalm is **not complete**. Live matching, certified palm-vein hardware, device lifecycle, and payment authorization remain gated.

---

## 1. Existing functionality

| Feature | Classification | Evidence |
|---|---|---|
| Signed-in consent accept | **VERIFIED** (unit / persistence on file store) | `celepalm-consent.test.ts` 7/7. Stores user id, policy version, timestamps only. |
| Consent withdrawal | **VERIFIED** (unit) | Withdraw clears active consent; later accept creates a new row. |
| Consent isolation by signed-in user | **VERIFIED** (unit) | Other-user body returns 403. Anonymous returns 401. |
| Biometric payload refusal | **VERIFIED** (unit) | Extra image/template fields are dropped. Capture always refuses. |
| Matcher | **VERIFIED** (unit) | `matcher.test.ts`: `recognizes=false`, `authorizesPayments=false`, `MATCHER_NOT_CONFIGURED`. |
| Guest recognize API | **VERIFIED** (HTTP + browser on existing preview) | `POST /api/v2/celepalm/recognize` → 200, `matched:false`, `redirectUrl:null`, `authorizesPayments:false`. |
| Guest `/palm` page | **VERIFIED** (browser, existing preview, desktop + 390px) | Present palm shows “Palm recognition is not live…” plus QR/NFC/profile alternatives. |
| Dashboard `/dashboard/celeid/celepalm` unauthenticated | **VERIFIED** (browser) | Redirects to `/auth/login?callbackUrl=/dashboard/celeid/celepalm`. |
| Status API unauthenticated | **VERIFIED** (HTTP) | 401. |
| `/scan/palm` research preview | **VERIFIED** (browser, existing preview) | Flag-off page: matching and identity disclosure not enabled. |
| Add-on bind / activate / confirm | **IMPLEMENTED — VERIFICATION PENDING** | Routes exist under `/api/v2/celepalm/{bind,activate,confirm,status}`. Signed-in Paystack callback was not re-run in this pass. Live Paystack key is empty. |
| Card preference store | **IMPLEMENTED — VERIFICATION PENDING** | `src/lib/celepalm/preference-store.ts`. No biometric payload. |
| Enrollment UI | **PARTIAL** | Flag `celepalmEnrollmentUi` default off. Capture still refuses when flag is on. |
| Camera preview | **PARTIAL** | Flag `celepalmCameraPreview` default off. Ordinary camera UX only. Not certified palm-vein recognition. |
| Alternative authentication | **VERIFIED** (copy + guest scan alternatives) | QR, NFC, public CeleYou link remain the live sharing channels. |
| Payment authorization from palm | **VERIFIED** as refused | Matcher `authorizesPayments=false`. |
| EN / FR / 简体中文 host + guest copy | **IMPLEMENTED — VERIFICATION PENDING** | `src/lib/celepalm/copy.ts` covers every key in three locales (unit). Preview BUILD still serves older English pages. |
| Admin consent ledger | **IMPLEMENTED — VERIFICATION PENDING** | `/admin/celepalm` and `GET /api/admin/celepalm`. Existing preview returns 404 for the new API because that BUILD predates this source. |

## 2. Missing functionality

| Feature | Classification |
|---|---|
| Real biometric enrollment lifecycle and enrollment status from hardware | **NOT IMPLEMENTED** |
| Secure biometric credential / template references | **NOT IMPLEMENTED** (and currently forbidden to store) |
| Compatible device registration, authorization, revocation | **NOT IMPLEMENTED** |
| Hardware-independent vendor SDK | **NOT IMPLEMENTED** |
| Identity matching workflow against enrolled templates | **BLOCKED** — matcher unconfigured; no certified hardware |
| Liveness verification | **NOT IMPLEMENTED** |
| Transaction-bound biometric authorization | **NOT IMPLEMENTED** — and must stay restricted |
| Enrollment revocation | **NOT APPLICABLE** until enrollment exists |
| Security notifications for palm events | **NOT IMPLEMENTED** |
| Admin device management, provider switching, incident queue | **NOT IMPLEMENTED** |
| CelePass / ticket admission / CeleBusiness / CeleRewards palm integration | **NOT IMPLEMENTED** |
| Real-hardware acceptance | **BLOCKED** — no authorized hardware; hardware not purchased |

## 3. Corrective implementation (this pass)

Safe, independently achievable corrections. No fake matching. No real biometric collection.

- Localized CelePalm host, guest, research, camera-preview, and admin surfaces through `celepalmCopy` (EN / FR / zh).
- Guest recognize route rate-limits 20 attempts / 60s per client key and returns localized alternative hints.
- Matcher remains the unconfigured refusal provider.
- Admin consent ledger returns consent metadata only; `templatesStored: false`.
- Camera state copy no longer claims “Verified for authorized sharing.”
- Guide catalog and context map now include `/palm` and state that smartphone cameras are not certified palm-vein readers.
- `.gitignore` keeps local CelePalm ledgers out of git.

## 4. Changed files

Tracked modifications:

- `.gitignore`
- `src/app/admin/page.tsx`
- `src/app/dashboard/celeid/celepalm/celepalm-enrollment-client.tsx`
- `src/app/dashboard/celeid/celepalm/page.tsx`
- `src/app/scan/palm/page.tsx`
- `src/components/celepalm/celepalm-camera-preview.tsx`
- `src/lib/celepalm/__tests__/celepalm-consent.test.ts`
- `src/lib/celepalm/camera-states.ts`
- `src/lib/celepalm/synthetic-capture.ts`
- `src/lib/celeventic-guide/catalog-completeness.ts`
- `src/lib/celeventic-guide/context-map.ts`

Untracked source created or already present in the working tree:

- `src/lib/celepalm/copy.ts`
- `src/lib/celepalm/preference-store.ts`
- `src/lib/celepalm/__tests__/copy-and-admin.test.ts`
- `src/app/palm/page.tsx`
- `src/components/celepalm/palm-recognize-client.tsx`
- `src/app/api/v2/celepalm/{activate,bind,confirm,recognize,status}/route.ts`
- `src/app/api/admin/celepalm/route.ts`
- `src/app/admin/celepalm/page.tsx`
- `src/app/admin/celepalm/admin-celepalm-client.tsx`

Unrelated working-tree changes were preserved and are not claimed as CelePalm work.

## 5. Database implications

- No Prisma migration in this pass.
- Consent lives in `.data/celepalm-consent.json` (gitignored). Fields: id, userId, policyVersion, acceptedAt, withdrawnAt.
- Card preference lives in `data/celepalm-card-preferences.json` (gitignored).
- Add-on entitlement uses existing Prisma payment / card grant models. No template table was added.
- Destructive migration: **NOT APPLICABLE**.

## 6. Security architecture

- Session required for status, bind, activate, consent, capture.
- Consent body is bound to the signed-in user; impersonation of another userId is refused.
- Capture never opens a camera and never writes a template.
- Recognize is guest-accessible by design, always unmatched, rate-limited, and never authorizes payment.
- Admin ledger uses `requireAdminSession` and omits biometric material.
- Ordinary smartphone cameras are not treated as certified palm-vein sensors.

## 7. External dependencies

| Dependency | State |
|---|---|
| Certified palm-vein hardware / vendor SDK | **BLOCKED** — not present, not purchased |
| Paystack live keys | Empty in this environment |
| CeleYou public card pages | Existing identity owner |
| Real-hardware acceptance lab | **BLOCKED** |

## 8. Actual test results

| Suite | Result | Class of evidence |
|---|---|---|
| CelePalm unit / honesty tests | Pass (consent, synthetic refusal, matcher, foundations, copy/admin) | Internal automated |
| Combined ecosystem unit set | 68/68 pass — `artifacts/core-ecosystem-2026-12-18/unit-tests.txt` | Internal automated |
| `tsc -p artifacts/typecheck.tsconfig.json --noEmit` | exit 0 | Internal compile check, not a Next build |
| Next controlled build | **BLOCKED** — `check-memory-pressure.sh` refused: swap 2491 MiB > 2048 MiB | Resource gate |
| Real-hardware matching | Not executed | Physical-device — required separately |

## 9. Browser evidence

Evidence class: **browser, existing preview BUILD `je9djNHTy7CCdxEHKfR0Q`**, not uncommitted HEAD.

| Check | Result |
|---|---|
| `GET /palm` desktop and 390×844 | 200; Present palm visible |
| Present palm click | Honest refusal; QR/NFC/profile hints |
| `GET /scan/palm` | 200; flag off |
| Unauthenticated dashboard and admin CelePalm | Login redirect |
| Guide `/guide/celepalm` | 200; older Guide text still on this BUILD |
| Artifacts | `artifacts/core-ecosystem-2026-12-18/` |

Signed-in enrollment, consent toggle, add-on payment, and admin ledger UI were **not** browser-verified in this pass. Those remain **IMPLEMENTED — VERIFICATION PENDING**.

HEAD localization and admin pages are **not** on the running preview. A controlled rebuild is blocked by the memory gate.

## 10. Administrative functionality

- New least-privilege consent ledger: timestamps and active flag only.
- No template, image, or embedding is returned.
- Device, provider, incident, and enrollment-policy admin: **NOT IMPLEMENTED**.

## 11. Guide updates

`/guide/celepalm` source in `catalog-completeness.ts` now states:

- Hosts can bind, pay the add-on, and record or withdraw consent.
- Guest scans at `/palm` refuse until a matcher exists.
- Smartphone cameras are not certified palm-vein readers.
- A palm scan is not payment authority.
- Admins can inspect consent timestamps without templates.

The running preview still shows the previous Guide article. Guide FR/zh catalog translation: **PARTIAL**.

## 12. Remaining blockers

- Matcher / hardware / liveness / enrollment: **BLOCKED**
- Memory gate prevents a verified integration BUILD of HEAD
- Preview `:3000` is an older artifact
- Live Paystack add-on callback not re-verified
- Signed-in browser acceptance not executed
- Assignment 04 promote remains blocked independently

## 13. Exact Git checkpoint

`9000d8dfb0d06dfe23916b9adc5a94faaf3122f4` on `integration/post-hetzner-migration`, working tree dirty. No commit was created in this pass. No GitHub push.

## 14. Verified build identity

| Surface | Identity | Notes |
|---|---|---|
| Source typecheck | tsc exit 0 | Not a deployable Next BUILD_ID |
| Preview `:3000` | `je9djNHTy7CCdxEHKfR0Q` | Older than HEAD |
| Production `:3001` | `GeUDPVA1srqOZmr7GsAjB` | Untouched |
| HEAD candidate | none | Build gate refused |

---

## 17-point completion report

1. **Existing issues identified:** Matching unconfigured; enrollment flags off; guest scan must refuse; admin lacked a consent ledger; copy was mostly English; camera copy could be read as verification.
2. **Duplicate functionality consolidated:** CelePalm remains a CeleYou channel. QR/NFC stay the live alternatives. No second identity store.
3. **Features preserved:** Consent, bind, add-on activation, guest `/palm`, research `/scan/palm`, matcher refusal.
4. **Functionality improved:** Rate limit, admin consent metadata, honest camera copy, localization, Guide honesty.
5. **New functionality implemented:** Admin consent ledger; localized copy module. No live matching.
6. **Administrative controls updated:** `/admin/celepalm` consent ledger.
7. **Guide documentation updated:** Source catalog only; preview Guide not rebuilt.
8. **English:** Copy module complete.
9. **Chinese:** Copy module complete; preview not rebuilt.
10. **French:** Copy module complete; preview not rebuilt.
11. **Security and permission verification:** Unit + unauthenticated HTTP/browser. Signed-in admin pending.
12. **Cross-service integration verification:** CeleYou bind exists; CelePay payment authority remains off. Tickets / CelePass / CeleBusiness / CeleRewards: not implemented.
13. **Browser test results:** Guest scan refusal verified on existing preview. HEAD UI not served.
14. **Performance verification:** Recognize rate limit added. Consent admin paginated (page size 20).
15. **Screenshots:** `artifacts/core-ecosystem-2026-12-18/palm-*.png`, `scan-palm.png`.
16. **Exact commit and preview build:** HEAD `9000d8df`; preview BUILD `je9djNHTy7CCdxEHKfR0Q`.
17. **Remaining limitations:** Hardware, matcher, devices, liveness, signed-in browser, rebuild gate.
