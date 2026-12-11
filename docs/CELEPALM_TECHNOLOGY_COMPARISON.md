# CelePalm technology comparison

Checked 11 December 2026 from vendor pages. Accuracy figures below are vendor claims, not Celeventic measurements. Recognition stays off. `getCelePalmMatcher()` still returns `matched: false` and cannot authorize a payment.

An isolated proof of concept may start only after the owner signs a trial licence, names the data region, and accepts that no production flag changes.

## Direction A — ordinary smartphone camera

An RGB camera can photograph skin creases. It cannot see palm veins. Do not treat a photo as a match.

| Vendor | What is documented | Accuracy | Cost | Limit |
| --- | --- | --- | --- | --- |
| Redrock Biometrics PalmID | Mobile Edge SDK for RGB phones. Matching server is SaaS or on-premises. https://palmid.com/ | Vendor says its false-match rate is 10,000 times lower than other palm solutions, from internal tests. The full report is “on request”. PAD Level 1 and SOC 2 Type 2 are claimed. | Not published. | Phone path is palmprint only. Vein requires their RGB+IR scanner. |
| Amazon One | Consumer palm network at amazon.com. | Not published as an SDK. | Not an integration we can licence from the public docs. | Closed network. Not a CeleYou provider. |

Only one commercially documented phone SDK was confirmed in this pass. That is a real limit, not a shortlist of three.

Proof of concept for Direction A: Redrock Mobile Edge SDK trial, one Android phone and one iPhone, enrollment of staff volunteers under the existing consent record, then a Celeventic-run false-accept and false-reject set. No customer palms. No payment hook.

## Direction B — dedicated hardware

| Vendor | Hardware | Docs | Accuracy | Cost found |
| --- | --- | --- | --- | --- |
| Fujitsu PalmSecure | F-Pro+ near-infrared vein sensor, USB. SDK for Windows and Linux. https://fujitsufrontechna.com/wp-content/uploads/2023/09/2023-PalmSecure-SDK.pdf | C/C++, Java, C#. Sensor talks to a client PC, not a phone browser. | Not stated on the datasheet reviewed. | Developer bundle listed at USD 3,399 (Fulcrum) and about EUR 3,750 before tax (CardShop). SDK SKU listed near USD 4,477. |
| Keyo Wave+ | Infrared plus RGB terminal. REST API and webhooks. https://keyo.com/developers and https://keyo.com/palm-scanner-and-biometric-solutions | Enrollment and identification on the vendor device. 1:N claimed up to 100 million. | Vendor claims FAR 0.0000032% and FRR 0.01%. Not independently reproduced here. | Device and cloud price not published. |

Proof of concept for Direction B: one Fujitsu F-Pro+ or one Keyo Wave+ on a bench PC, USB or the vendor LAN, templates stored only in the trial tenant, revoke and delete tested, then a decision. Event-gate use needs a second terminal and a documented anti-passback test. Neither device is cleared for a phone browser.

CeleYou QR and NFC stay the live identity paths. Palm does not authorize money.
