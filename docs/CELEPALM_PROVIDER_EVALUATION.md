# CelePalm provider evaluation

Status: recommendation for owner approval. Recognition stays off. The code boundary is `getCelePalmMatcher()` in `src/lib/celepalm/matcher.ts`. It returns `matched: false` and `authorizesPayments: false`. It does not score an image or store a template.

## What exists

Consent, consent withdrawal, and a camera-preview flag. The flags default off and do not write a biometric template. There is no matcher, liveness check, or accuracy trial.

## Options

| Approach | Fit for a phone camera | Accuracy evidence we hold | Main cost |
| --- | --- | --- | --- |
| Contactless palmprint | A phone can photograph a palm. Skin creases change with light, angle, and moisture. | None in this repository. Published phone-camera systems are not a substitute for our own false-accept and false-reject trial. | Model licence, template encryption, a liveness test. |
| Palm vein | Needs infrared hardware. A normal phone camera does not see veins. | None. | Dedicated scanner, vendor SDK, residency of templates. |
| Multimodal palm | Vein plus print. Stronger against a photo attack. | None. | Hardware plus two licensed models. |
| On-device match | Template can stay on the phone. Browser support and secure storage vary. | None. | Per-device testing. |
| Server-side match | Easier to update a model. Requires encrypted templates, access control, and a stated data residency. | None. | Hosting, key management, a breach plan. |
| Commercial SDK | A vendor publishes false-accept, false-reject, and presentation-attack numbers and a licence. | Not selected. | Annual licence and a vendor exit plan. |
| Open-source model | Usable only with a licence that allows commercial identification, plus our own accuracy and attack tests. | Not selected. A public model is not approval. | Evaluation labour and a possible commercial-use restriction. |

## Recommendation

Smartphone-camera palm recognition is not reliable enough, on the evidence in this repository, for CeleYou sign-in or for any payment. Do not enroll real palms and do not turn the camera flags on for production.

The next owner decision is a vendor or a licensed model with published false-accept rate, false-reject rate, and a presentation-attack evaluation. Until that decision, CelePalm remains a consent and interface foundation. It must not authorize a financial transaction. CeleYou keeps its own card, QR, and NFC paths so a future matcher can be added behind `getCelePalmMatcher()` without a rewrite.
