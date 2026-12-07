# CelePalm — Security threat model (draft)

## Assets

Authorized sharing sessions · biometric templates · consent audit · CeleYou public resolve mapping · feature kill-switch.

## Adversaries

Curious guest · malicious guest with photos/video · compromised client · insider admin · bulk scrapers · model attackers.

## Threats & mitigations

| Threat | Mitigation |
|---|---|
| Open-world ID search | **Forbidden** API; 1:1 session-bound verification only |
| Replay capture | Short-lived session, nonce, single-use outcome |
| Screen/print spoof | PAD research (PALM-5); fail closed if uncertain |
| Account enumeration | Generic NOT_VERIFIED responses |
| Template exfiltration | Isolated store, KMS, no public media, no Redis raw biometrics |
| Admin override match | Disallowed |
| Log leakage | Redaction policy; no image attachments |
| Rate abuse | Shield rate limits + device/session caps |

## Kill switch

Feature flags default **off**; emergency disable without DB wipe of consent audits.
