# CelePalm hardware procurement specification

Status: founder approval required before any purchase.
Genuine matching remains disabled until this hardware and its SDK are integrated and accepted.

## Why ordinary phones are not sufficient

CelePalm needs a palm-vein or equivalent certified biometric reader. A smartphone RGB camera is not a palm-vein sensor and must not be treated as one.

## Required device class

Procure a commercial palm-vein reader that provides all of the following:

1. Near-infrared palm-vein capture, not a colour photograph of a hand.
2. On-device or vendor-SDK liveness detection that rejects printed, screen, and silicone presentations.
3. A vendor SDK for Linux server verification or a vendor cloud with a documented REST API.
4. Device identity: unique device serial plus a public-key or certificate reference that Celeventic can store. Templates stay inside the vendor boundary or an approved HSM. Celeventic stores credential references only.
5. USB, Ethernet, or serial integration suitable for a staffed kiosk or admission desk.
6. Documented revocation: a lost device can be disabled without deleting the person's Celeventic account.
7. Alternative authentication remains available: PIN, session, Smart QR, NFC.

## Candidate vendors to quote

These are procurement candidates, not approved suppliers:

| Candidate | Device class | Notes |
|---|---|---|
| Fujitsu PalmSecure | Palm-vein reader + SDK | Long-running commercial palm-vein line. Request current SDK licence, Linux support, and liveness statement. |
| Armatura palm / multimodal terminals | Access-control terminal | Confirm palm-vein (not only palm-print) and whether templates leave the device. |
| ZKTeco palm terminals | Access-control terminal | Confirm palm-vein versus palm-print, SDK OS support, and whether templates leave the device. |
| Other ISO/IEC 19794 or vendor-certified palm-vein OEMs | Reader or kiosk | Accept only if the vendor supplies liveness, SDK, and a template-handling statement. |

Browser WebUSB or WebHID must not be assumed to support proprietary palm hardware on iOS, Android, or desktop. Integration may need a native terminal app, Android SDK, Linux SDK, local device bridge, or a network terminal service.

Do not buy a generic USB fingerprint reader or a phone camera kit for CelePalm matching.

## Quantity for first acceptance

- 2 identical readers for two-device software acceptance.
- 1 spare reader.
- Vendor SDK development licence covering the integration host.
- Optional: 1 kiosk enclosure if the reader is not already housed.

## Estimated cost

Exact prices require vendor quotes. Budget planning range, unverified until a written quote:

- Reader hardware: typically mid-hundreds to low-thousands USD per unit, depending on OEM and SDK bundle.
- SDK / developer licence: vendor-specific; some OEMs include it with a starter kit, others invoice separately.
- Optional kiosk housing, mounts, and spare units.

No purchase is authorised by this document.

Supplier answers must be collected with `docs/engineering/CELEPALM-SUPPLIER-QUESTIONNAIRE.md`. Integration against sample hardware uses `src/lib/celepalm/hardware-adapter.ts` and synthetic fixtures only until approved devices arrive.

## Information Celeventic must receive before integration

1. SDK or API that returns a match / no-match decision or a credential reference, never a raw template for Celeventic to store.
2. Liveness result separate from match result.
3. Device serial and attestation method.
4. Data-processing terms covering biometric templates.
5. Supported OS for the integration host.
6. Sample synthetic or vendor test identities. Live customer palms stay uncollected until privacy approval.

## Configuration procedure after founder approval

1. Record the purchase approval, vendor, serials, and SDK licence in the admin hardware register.
2. Keep `matcher` unconfigured until the SDK handshake succeeds in an isolated environment.
3. Register each device through `POST /api/v2/celepalm/devices` with the vendor public-key or serial reference.
4. Activate the device, run enrollment against synthetic vendor fixtures first.
5. Confirm enrollment still fails closed if liveness or matching is unavailable.
6. Keep payment authorization on CelePay PIN. CelePalm must not debit a wallet.
7. Browser and kiosk acceptance: EN / FR / 简体中文, consent withdraw, device revoke, and alternative QR/NFC/PIN.

## Explicitly out of scope until approval

- Live biometric collection from customers
- Production matching
- Using CelePalm as payment authority
- Purchasing hardware without founder approval
