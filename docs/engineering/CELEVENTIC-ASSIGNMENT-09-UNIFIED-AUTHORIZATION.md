# CELEVENTIC Assignment 09 — Unified Biometric Authentication and Payment Authorization

**Parent:** Aura Group Innovative  
**Ecosystem:** CELE — Connecting Everyday Life & Experiences  
**Captured at:** 2026-12-18T20:05:34Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Source checkpoint:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e` plus uncommitted Assignment 09 work  
**Production BUILD:** `GeUDPVA1srqOZmr7GsAjB` · commit `998b84157e11` · left undisturbed  
**Integration preview BUILD:** `je9djNHTy7CCdxEHKfR0Q` · older than this HEAD  
**Commercial availability:** none  

This assignment continued Assignments 04–08. It did not create a second customer identity store or wallet ledger, did not collect real biometrics, did not purchase hardware, and did not activate live money.

Evidence directory: `artifacts/assignment-09-unified-authorization/`

---

## 1. Existing security architecture inventory

**Status:** VERIFIED by repository inspection.

| Area | Current owner | Finding |
|---|---|---|
| Accounts and sessions | NextAuth JWT, Prisma `User` | 30-day JWT; `forceLogoutUser` writes `sessionInvalidatedAt` |
| Passwords | `src/lib/auth/password.ts` | bcryptjs, 12 rounds; existing hashes preserved |
| Login rate limit | `credentials-login-limit.ts` | 5 / identifier and 10 / IP per hour |
| Payment PIN | CeleWallet `cw_payment_pins` | scrypt, unique salt, 5 attempts / 15 minute lockout |
| Payment tokens | `cw_payment_auth_tokens` | single-use, recipient and amount bound |
| MFA | TOTP + backup codes | setup exists; login enforcement remains planned |
| Recovery | password-reset service | hashed tokens; non-enumerating public message |
| WebAuthn | previously absent | implemented in this assignment |
| CelePalm | matcher unconfigured | consent stored; templates and client match booleans refused |
| CeleYou QR / NFC | public identity sharing | receive QR is lookup, not debit |
| CeleWallet ledger | isolated PostgreSQL 16 `127.0.0.1:55432` | sole financial book |
| Redis | optional locally | high-risk production limits fail closed |
| Native mobile | `apps/mobile` scaffold; `celeyou-mobile` BLE | AuthenticationServices / Credential Manager not shipped |

Duplicate security stores were not added. PIN and passkey assertions mint the same CeleWallet authorization token.

---

## 2. Newly implemented functionality

**Status:** IMPLEMENTED — source and isolated tests. HEAD preview **BLOCKED** by the memory gate.

- Canonical relying-party configuration with a production localhost ban.
- Passkey registration, login, naming, listing, and revocation.
- Signed challenge verification through SimpleWebAuthn.
- Multiple credentials per user; public key and metadata only.
- Shared payment authorization engine. Login does not authorize a transfer.
- Transaction-bound challenges and details hashes covering payer, recipient, amount, currency, fee, source, and action.
- Security centre on Settings → Security, with capability detection.
- Passkey sign-in on `/auth/login` when the browser supports WebAuthn.
- Passkey step-up on CelePay send, after the transfer details are shown.
- Trusted-device records derived from verified passkey use.
- Session invalidation for all sessions.
- Admin authorization policy API that never returns secrets.
- CelePalm provider adapters that stay unconfigured and reject client match booleans.
- Isolated palm research harness that never verifies identity or authorizes payment.
- EN / FR / 简体中文 security strings and Guide update.

Production enrollment stays off until `CELE_WEBAUTHN_ENROLLMENT_ENABLED=true` after the relying-party ID is approved.

---

## 3. Canonical authorization architecture

Authentication, identity proofing, transaction authorization, and financial execution remain separate.

1. Login establishes a session. It does not mint payment authority.
2. The customer sees recipient, amount, currency, and fee.
3. PIN or a passkey assertion bound to those details mints a short-lived CeleWallet token.
4. CeleWallet consumes the token inside the ledger transaction, then checks balance, risk, and regulatory gates.
5. A changed amount, recipient, fee, source, or action invalidates the authorization.
6. Replay and concurrent consumption are refused.
7. CelePalm, QR, NFC, and CelePocket cannot skip this path.

CeleWallet remains the sole ledger. Successful biometric or passkey verification never bypasses balance, risk, or provider checks.

---

## 4. Dependency and SDK decisions

| Decision | Choice | Reason |
|---|---|---|
| WebAuthn library | `@simplewebauthn/server` 14.2.1 and `@simplewebauthn/browser` 14.2.0 | Maintained W3C/FIDO implementation compatible with this Next.js / Node 24 host |
| Password hashing | Keep bcrypt 12 | Existing customer hashes; Argon2id would require a native module and a rehash plan. No silent reset. |
| PIN hashing | Keep scrypt | Low-entropy PIN already protected by unique salt plus online lockout |
| Virtual authenticator | Test-only software authenticator | Crypto acceptance without claiming a physical device |
| Palm SDKs | None purchased | Hardware and licences require founder approval |
| Face verification SDKs | Not purchased | No approved remote KYC requirement in this assignment |

SimpleWebAuthn 14 expects a current Node runtime. This host and CI use Node 24.23.0.

---

## 5. Database implications

SQLite, additive:

- `webauthn_credentials`
- `webauthn_challenges`
- `passkey_login_tickets`
- `security_audit_events`
- `trusted_devices`
- `authorization_policies`

These tables are present on integration `prisma/integration-test.db`. `prisma db push` later refused an unrelated `commerce_sandbox_checkouts` unique-index redefine. That index was left unchanged.

PostgreSQL sandbox, additive `0002_authorization_binding.sql`:

- `fee_minor`
- `payment_source`
- `requested_action`
- `details_hash`

No destructive migration. Production databases were not touched. Production was not pointed at the sandbox.

---

## 6. WebAuthn relying party

| Environment | RP ID | Origins | Enrollment |
|---|---|---|---|
| Isolated development | `localhost` | `http://localhost:3000`, `http://127.0.0.1:3000`, configured local origin | on unless explicitly disabled |
| Public production default | `www.celeventic.com` | `https://www.celeventic.com` only | off until founder flag |

Localhost origins are refused for public production. Apex `celeventic.com` and other subdomains are not enrolled until the founder confirms the RP ID.

Verification checks challenge, origin, RP ID, credential ownership, signature, user verification, expiry, and replay. Authenticator counters are updated. A counter that stays at zero is allowed, because synchronized passkeys are not assumed to be hardware-bound to one device.

---

## 7. Password, PIN, sessions, recovery

- Passwords remain bcrypt hashes. Plaintext is not stored or logged.
- PINs remain scrypt hashes with online attempt limits.
- Incorrect PIN, lockout, rate limiting, and session invalidation were tested.
- Existing credentials were not reset.
- Recovery remains the existing password-reset path plus PIN reset after verified recovery.
- MFA setup remains available. Login-time MFA enforcement is still planned.

Argon2id was evaluated and not introduced in this pass.

---

## 8. CelePay binding and sandbox evidence

**Status:** VERIFIED on isolated PostgreSQL 16.

Authorization is bound to transaction ID lifecycle through a single-use token, payer, recipient, amount, currency, fee, source, action, expiry, and details hash.

Sandbox results:

- Incorrect PIN refused; lockout engaged
- Changed amount refused
- Changed recipient refused
- Replay refused
- Concurrent consumption allowed exactly one consumer
- Enterprise ledger acceptance 30/30
- CelePay sandbox settlement with PIN passed
- Live environment posting remains refused

---

## 9. CelePalm, QR, NFC, face, and research

CelePalm adapters for palm-print, palm-vein, and combined recognition stay unconfigured. 1:1 verification returns matcher-not-configured. Client match booleans are rejected. 1:N identification stays gated.

Smartphone research assesses framing, lighting, and motion only. Hand landmarks are not identity.

Native Face ID or Android biometrics, when later used, are device-authenticator checks. They are not remote facial identity proofing. No face-search database was added. No identity-verification vendor was purchased.

Public QR, NDEF profile links, and NFC tag UIDs remain sharing or lookup. They do not debit CeleWallet.

Hardware procurement notes: `artifacts/assignment-09-unified-authorization/hardware-integration-requirements.md`

---

## 10. Security centre, admin, Guide, i18n

Customer controls added to the existing Settings security section:

- Passkey enroll, rename, revoke
- Capability detection; unsupported methods stay hidden
- Trusted devices
- All-session sign-out
- Paginated security history
- Links to Payment PIN in CelePay and CelePalm consent

Admin `/admin/security` now loads `/api/admin/security/authorization`. The API requires an admin session, stores policy, and returns `passwords/pins/biometricTemplates/authenticatorPrivateKeys: false`.

Guide `privacy-security` now describes passkeys, PIN, CelePalm consent, and that login or a public QR/NFC tap does not authorize payment. Guide catalog copy remains English, matching the existing Guide architecture. Customer UI strings are EN / FR / 简体中文.

---

## 11. Risk and policy engine

Configurable flags, without invented commercial amount thresholds:

- Require user verification
- Payment step-up: PIN or passkey
- New devices require step-up
- Recovery requires an existing factor

Existing CeleWallet risk limits remain the financial policy source. Administrators cannot retrieve biometric templates, passwords, PINs, or authenticator private keys.

---

## 12. Ecosystem integrations

Shared authorization is available to services that already use CeleWallet PIN tokens. CelePay send can step up with PIN or passkey. CelePalm, CeleYou, CelePass, CeleMe, CeleBusiness, EventOS, ticket admission, CeleRewards, and CelePocket keep their owners. CelePocket cannot bypass confirmation. Ticket admission and public identity sharing remain non-debit unless a later authorized payment flow is used.

---

## 13. Standards consulted

Applicable guidance was consulted. This is not a claim of certification or compliance.

- W3C WebAuthn
- FIDO Alliance / FIDO2
- NIST SP 800-63B-4 authenticator and verifier practices
- OWASP authentication and transaction-authorization guidance
- Apple AuthenticationServices / LocalAuthentication, prepared for native work
- Android Credential Manager / BiometricPrompt, prepared for native work
- ISO/IEC 30107 presentation-attack testing, for later palm hardware
- ISO/IEC 24745 biometric information protection, for later palm templates

---

## 14. Privacy and commercial compliance

- Biometric enrollment remains voluntary
- Consent, purpose limitation, and deletion stay on the existing CelePalm consent path
- Public credential material only for passkeys
- Non-biometric alternatives remain password, PIN, QR, and NFC sharing
- Ghanaian data-protection and financial review is required before live biometric payment or live money
- Live biometric payment authorization is not activated

---

## 15. Acceptance testing

Automated results: `artifacts/assignment-09-unified-authorization/test-results.json`

`npm run test:authorization`: 17/17 pass.

Covered with a virtual authenticator and isolated databases:

- Passkey registration, login, revocation
- Incorrect origin, expired challenge, replayed challenge, wrong-user credential
- Payment challenge bound to transaction details
- Changed amount, changed recipient, duplicate and concurrent authorization
- Incorrect PIN, lockout, rate limiting
- Device revocation and session invalidation
- Sandbox payment authorization and balanced ledger
- Admin secret refusal in the API source

Physical-device acceptance: **BLOCKED**. This host has no iPhone, Android, Mac authenticator, Windows Hello device, or security key. Virtual authenticator results are not physical biometric evidence.

Palm hardware acceptance: **BLOCKED**. Matcher remains unconfigured.

HEAD preview browser acceptance of the new UI: **BLOCKED**. Memory gate refused a build. Preview `POST /api/v2/security/webauthn/login/options` returned 404 on BUILD `je9djNHTy7CCdxEHKfR0Q`.

Unauthorized admin HTTP against a HEAD server: **IMPLEMENTED — VERIFICATION PENDING**. The route returns 403 without an admin session in source; that BUILD is not running.

---

## 16. Native, browser, and operational notes

See:

- `artifacts/assignment-09-unified-authorization/native-mobile-requirements.md`
- `artifacts/assignment-09-unified-authorization/browser-compatibility.md`

Production `:3001` and preview `:3000` stayed up. Memory gate: available 12284 MiB, swap 2201 MiB, **REFUSE**.

---

## 17. Git, build, and release restrictions

- Source HEAD `549ab1fb1a40163fde991fc1ed12164ca6fc334e`
- Assignment 09 is uncommitted
- No GitHub push
- No production deploy
- No production interruption
- Memory gate respected
- No hardware purchase
- No real biometric collection
- No simulated commercial biometric success
- No live financial activation

---

## 18. Remaining commercial dependencies and founder decisions

`artifacts/assignment-09-unified-authorization/remaining-commercial-dependencies.md`  
`artifacts/assignment-09-unified-authorization/founder-decisions.md`

The live domain cannot enroll production passkeys until the relying-party ID is confirmed, enrollment is enabled, a HEAD build exists, physical devices pass, and a production release is authorized.

---

## 17-point completion report

1. **Existing issues identified:** no passkey implementation; login and payment authority needed a shared engine; admin security page was status-only; palm matching remains unconfigured; preview BUILD predates this work.  
2. **Duplicate functionality consolidated:** PIN and passkey mint the same CeleWallet token; no second ledger or identity store.  
3. **Features preserved:** passwords, PIN, TOTP, recovery, CeleYou QR/NFC, CelePalm consent, visual identity, production and preview processes.  
4. **Functionality improved:** transaction details hashes; consume checks; session and device revocation; capability detection.  
5. **New functionality implemented:** WebAuthn registration/login/revocation, security centre, passkey payment step-up, admin policy API, palm adapters, research harness.  
6. **Administrative controls updated:** policy GET/POST with secret refusal.  
7. **Guide documentation updated:** `privacy-security` account-security step.  
8. **English:** security centre, login, and payment passkey strings.  
9. **Chinese:** matching `security.*` catalog entries.  
10. **French:** matching `security.*` catalog entries.  
11. **Security:** origin/RP/challenge/PIN/token tests passed on isolated stores. Production enrollment remains off.  
12. **Cross-service:** CelePay sandbox uses the shared token path; CelePalm cannot authorize payment.  
13. **Browser:** preview and production health 200. New HEAD UI not served. Physical devices unavailable.  
14. **Performance:** authorization suite 12.6 s including isolated schema provision.  
15. **Screenshots:** not taken; HEAD UI is not on the running preview.  
16. **Commit / preview:** HEAD `549ab1fb` uncommitted; preview `je9djNHTy7CCdxEHKfR0Q`; production `GeUDPVA1srqOZmr7GsAjB`.  
17. **Remaining limitations:** memory gate; physical devices; RP confirmation; palm hardware; native authenticators; live-money and biometric approvals; Assignment 08 production auth hotfix still undeployed.
