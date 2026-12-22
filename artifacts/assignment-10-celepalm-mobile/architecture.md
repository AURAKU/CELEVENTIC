# Assignment 10 architecture notes

## Enrollment

Signed-in owner → consent → password/PIN step-up → smartphone RGB channel record → left/right attempt → matcher refusal → `BLOCKED_MATCHER`. No template write. Suspend/revoke/preferences persist without biometrics.

## CeleYou discovery

Capture → recognition (fail-closed) → policy gates → resolve only to the existing canonical public profile. Public 1:N off. QR/NFC assisted 1:1 still fail closed on the matcher. Guests never receive private contact, wallet, or candidate lists.

## CelePay authorization

Scan Palm identifies a recipient only after a future approved match. Today it refuses. Debit still requires Assignment 09 PIN or passkey bound to recipient, amount, currency, fee, and source. Recipient palm recognition never authorizes debit. Merchant scan cannot debit. Terminal biometric payment authorization is disabled.
