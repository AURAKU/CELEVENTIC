# Assignment 09 threat assessment

This is an engineering assessment, not a certification.

| Threat | Control | Residual |
|---|---|---|
| Login treated as payment authority | Transfer requires a single-use CeleWallet token minted after PIN or passkey | UI must keep showing authoritative amount and recipient |
| Token replay | `consumed_at` plus `FOR UPDATE` | Expired unused tokens remain until TTL |
| Amount or recipient substitution | Token fields plus details hash | Legacy null hashes remain valid until consumed |
| Challenge replay | Challenges consumed atomically and expire in 5 minutes | Client clock is not trusted; server time is |
| Wrong origin / RP | Production RP `www.celeventic.com`; localhost banned in public production | Apex and subdomains need founder confirmation before enrollment |
| Credential theft of passkeys | Server stores public keys only | Synced passkeys are not hardware-bound |
| PIN offline guessing | scrypt + unique salt; PIN never logged | Online lockout remains the primary PIN defence |
| Client-supplied biometric success | Matcher and adapters ignore client booleans | Hardware still absent |
| Public QR / NFC debit | Receive QR is lookup only | Customer confirmation still required for payment |
| Admin secret disclosure | Authorization API never returns passwords, PINs, templates, or private keys | Admin page still contains older status cards |
| Redis outage on high-risk routes | Production high-risk limiter fails closed | Isolated tests used Redis/memory as configured |
