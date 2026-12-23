# CelePalm — Biometric Privacy Impact Assessment (draft)

**Status:** PREPARED for legal/privacy review — **not** a compliance certification.  
**Act references for review:** Ghana Data Protection Act 2012 (Act 843); GDPR / UK GDPR where applicable; Apple/Google store privacy disclosures.

## Data categories

| Category | Example | Default retention |
|---|---|---|
| Raw palm frames | Camera bitmaps | Ephemeral processing only — **no permanent store by default** |
| Derived templates | Model embeddings | Highly restricted domain; TBD protection scheme |
| Consent records | Policy version, timestamp, purpose | Durable audit |
| Session metadata | Session id, expiry, outcome enum | Short-lived + aggregate stats |

## Purpose limitation

Authorized CeleYou **public profile sharing** only.  
**Not** payment auth, account recovery, password replacement, silent tracking, marketing biometrics, or open-world identification.

## Rights & controls (product requirements)

- Informed consent before enrollment or capture  
- Withdrawal / disable palm sharing  
- Delete left / right / all enrollments  
- Alternatives: NFC, QR, URL, username search  
- No admin enroll-on-behalf; no minor enrollment in pilot  

## Separation

Biometric domain ≠ public profile DB ≠ analytics ≠ logs ≠ CDN.  
Never log templates, palm images, or embeddings in APM/error trackers.

## Cross-border / processors

AWS research region TBD; DPA and transfer assessment required before any biometric processing leaves device/lab.

## Residual risks

PAD gaps on RGB phones; re-identification if templates leak; function creep into payments — explicitly gated.
