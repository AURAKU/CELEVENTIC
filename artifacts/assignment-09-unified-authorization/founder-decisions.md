# Assignment 09 founder decisions

1. Confirm the production relying-party ID. Current default is `www.celeventic.com` with origin `https://www.celeventic.com` only. Apex `celeventic.com` and other subdomains are not enrolled.
2. After that confirmation, authorize `CELE_WEBAUTHN_ENROLLMENT_ENABLED=true` on the public production RP. Enrollment is currently off for public production.
3. Provide physical devices for acceptance: iPhone, Android, Mac with a platform authenticator, Windows where available, and an external security key where available.
4. Wait for the memory gate, then authorize a HEAD preview build. Current preview BUILD does not contain Assignment 09 routes.
5. Keep production undisturbed until a verified release is authorized. Assignment 08 Release A remains open.
6. Approve CelePalm supplier outreach only. Do not purchase hardware or SDKs yet.
7. Keep live wallet, live transfers, and biometric payment authorization off.
8. Do not collect real customer biometric data.
9. Decide whether Argon2id should be introduced later as a rehash-on-login path. Existing bcrypt hashes were not reset.
10. Assignment 08 leftovers remain: GitHub key, outgoing push authorization, TURN/SFU, Paystack test keys, production CeleWallet database.
