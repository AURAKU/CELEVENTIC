# Native mobile authentication requirements

Current native trees:

- `apps/mobile` is a scaffold. README forbids creating the Expo app on this storage-constrained host.
- `celeyou-mobile` contains BLE proximity code, not a completed AuthenticationServices or Credential Manager integration.

## iOS

Prepare, do not claim as shipped:

- AuthenticationServices passkeys
- LocalAuthentication
- Face ID / Touch ID through the device authenticator
- Device credentials
- Associated Domains for `www.celeventic.com`
- Secure Enclave-backed keys where appropriate

Do not request raw facial images. Do not imitate Face ID with a camera. WebAuthn does not by itself prove a biometric modality.

## Android

Prepare:

- Credential Manager
- BiometricPrompt
- Strong biometric authenticators
- Device credentials
- Android Keystore
- Cryptographic authorization
- Digital Asset Links for `www.celeventic.com`

Ordinary facial unlock is not equivalent to a strong biometric class.

## Shared rules

- One Celeventic account
- One CeleWallet ledger
- Versioned `/api/v2` APIs already used by the web security centre
- Biometrics never bypass server payment authorization
- Scan and tap classify then confirm; they never silently debit
