# Assignment 10 — smartphone palm-print recognition technology evaluation

Captured at: 2026-12-18T20:50:00Z  
Workspace: `/home/celeadmin/apps/celeventic-integration`  
Research method: HTTP retrieval of current official vendor, standards, and project pages. Vendor marketing claims are recorded as vendor claims. Independent accuracy is recorded only when an independent evaluation is documented.

This evaluation replaces the earlier category-only note. It does **not** purchase software, collect customer biometrics, enable matching, or activate public 1:N identification.

Structured records: `artifacts/assignment-10-celepalm-mobile/recognition-candidates.json`

---

## Decision

**No independently validated smartphone palm-print recognition solution is available from public evidence.**

Vendor-documented smartphone / standard-camera palm-print products exist. The strongest documented stack is **Innovatrics contactless palm recognition**:

- on-device matching: **SFE Toolkit 4.10.0** (`libsfe_palm`)
- guided capture: **DOT Android Palm**, **DOT iOS Palm**, **DOT Web Palm Capture**
- optional self-hosted 1:1 comparison and liveness: **Digital Identity Service (DIS)**

That stack is the most suitable **controlled-prototype evaluation candidate** if the founder later authorizes a vendor evaluation. It is **not** independently validated for CelePalm commercial matching. Independent FMR/FNMR on ordinary iPhone and Android cameras remains **UNVERIFIED**. FAR/FRR remains **BLOCKED**.

Until that evaluation, the only honest prototype path is:

- fail-closed camera capture and quality guidance
- QR / NFC / public-profile alternatives
- matcher remains `MATCHER_NOT_CONFIGURED`

MediaPipe Hand Landmarker, Apple Vision hand pose, Android ML Kit, and OpenCV may support capture guidance or image-quality processing. They are **not** biometric matching systems. Hand detection is not identity recognition. Ordinary smartphone RGB cameras are **not** palm-vein sensors.

Public 1:N identification stays **OFF**. Biometric payment authorization stays **DISABLED**. Customer biometrics were **not** collected. Nothing was purchased.

---

## Hard constraints observed

| Constraint | Status |
|---|---|
| No purchase | Observed |
| No real customer biometrics | Observed |
| No public 1:N | Observed — remains gated |
| Hand detection is not identity | Observed |
| No simulated matches as commercial evidence | Observed |
| RGB camera is not palm-vein | Observed |
| Production `:3001` and preview `:3000` undisturbed | Observed |
| Prices / licenses / accuracy not invented | Observed — missing fields marked `UNVERIFIED` or `QUOTE REQUIRED` |

---

## Candidate table

Viability key:

- **EVALUATION CANDIDATE** — official docs describe smartphone or standard-camera palm-print matching. Independent validation is still missing.
- **NOT SMARTPHONE RGB** — real palm matching or palm-vein product, but documented capture uses dedicated scanners, NIR, or terminals.
- **NOT IDENTITY** — hand pose, landmarks, or image processing only.
- **RESEARCH ONLY** — published code or dataset without a commercial matching license suitable for CelePalm.
- **UNVERIFIED / NOT DOCUMENTED** — official current documentation could not confirm a smartphone palm-print SDK.

| Candidate | Exact product | Smartphone RGB identity? | Viability |
|---|---|---|---|
| Innovatrics | SFE Toolkit 4.10.0 palm + DOT Palm capture + DIS | Yes, vendor-documented visible-light / standard camera | **EVALUATION CANDIDATE** — not independently validated |
| PalmID / Redrock Biometrics | Mobile Edge SDK; PalmID Sign-In; PalmID SaaS | Yes, vendor-documented phones / RGB camera, palmprint-only on phones | **EVALUATION CANDIDATE** — secondary; matching is vendor SaaS by default |
| Neurotechnology | MegaMatcher 2025.2 palm-print engine | No smartphone RGB palm capture documented | **NOT SMARTPHONE RGB** — AFIS / palm-print scanners |
| Fujitsu PalmSecure | PalmSecure palm-vein | Official current product page not retrievable (HTTP 429 / redirect) | **NOT SMARTPHONE RGB** on available evidence; current page **UNVERIFIED** |
| Keyo | Keyo palm scanners + ID Vault | Dedicated RGB + NIR scanners | **NOT SMARTPHONE RGB** |
| Amazon One | Amazon One | Current official product docs not retrievable | **NOT DOCUMENTED** as a smartphone SDK |
| Aware | Awareness Platform palmprint modality listed | Smartphone SDK **UNVERIFIED** (detail pages HTTP 403) | **UNVERIFIED** |
| HID / DigitalPersona | HID biometrics | Official site HTTP 403; archived homepage did not document palm | **UNVERIFIED** |
| Veridium | Contactless fingerprint / face / gestures | No palm identity product on official homepage | **NOT PALM** |
| NEC | NEC palm / Bio-IDiom | Official pages HTTP 403 | **UNVERIFIED**; historically associated with palm-vein terminals |
| ZKTeco | Palm recognition | Product URL 404 | **UNVERIFIED** |
| Suprema | Suprema palm | Product URL returned a mail stub | **UNVERIFIED** |
| Precise Biometrics | Precise Biometrics | Homepage documents fingerprint / ISP, not palm | **NOT PALM** on retrieved pages |
| Tech5 | T5-OmniMatch BioSDK | Homepage mentioned palm; BioSDK page said face / fingerprint / iris | **UNVERIFIED** smartphone palm SDK |
| Idemia | MorphoWave | MorphoWave page is contactless fingerprint; palm URL 404 | **NOT PALM** on retrieved pages |
| Thales | Thales biometrics | Retrieved pages empty of product detail | **UNVERIFIED** |
| Tencent / YouTu | YouTu | Retrieved product page lacked palm SDK detail | **UNVERIFIED** |
| Megvii / Face++ | Face++ | Official page documents face APIs | **NOT PALM** |
| SenseTime | SenseTime | Retrieved homepage had no palm product | **UNVERIFIED** |
| Tongyi | Tongyi | Official host did not resolve | **UNVERIFIED** |
| Ayonix | Ayonix | Current site documents face recognition | **NOT PALM** |
| BioEnable | BioEnable | Retrieved homepage had no palm product | **UNVERIFIED** |
| BioSec | BioSec | Official host did not resolve | **UNVERIFIED** |
| IDEX Biometrics | IDEX | Official site HTTP 403 | **UNVERIFIED** |
| FaceTec | FaceTec 3D face | Face SDK | **NOT PALM** |
| MediaPipe | Hand Landmarker | Landmarks / handedness only | **NOT IDENTITY** |
| Apple Vision | `VNDetectHumanHandPoseRequest` | Hand pose only | **NOT IDENTITY** |
| Android ML Kit | ML Kit vision APIs | No palm-identity API on official ML Kit overview | **NOT IDENTITY** |
| OpenCV | OpenCV | Image processing | **NOT IDENTITY** |
| CompNet | CompNet palmprint CNN | Research code, CC BY-NC 4.0 | **RESEARCH ONLY** |
| CCNet | CCNet palmprint research code | No LICENSE file found | **RESEARCH ONLY** |
| PolyU-IITD contactless palmprint DB v3.0 | Research dataset | Commercial use prohibited | **RESEARCH ONLY** |

---

## Viable smartphone-camera candidates — required fields

### 1. Innovatrics contactless palm recognition

This is one vendor stack with three official components. Capture libraries do not match identity by themselves.

#### 1a. SFE Toolkit 4.10.0 — matching SDK

| Field | Finding |
|---|---|
| Exact SDK / model / provider | Innovatrics **SFE Toolkit** (SmartFace Embedded Toolkit), documented current release **4.10.0**. Palm library `libsfe_palm` / `sfe_palm.dll`. Palm extraction solver `palm.extraction.resnet50_t3_073` produces template version **1.2.0**. Older `palm.extraction.resnet50` templates (version 1.1.0) are incompatible. |
| Official documentation | https://developers.innovatrics.com/docs/embedded-biometrics/sdks/sfe-toolkit/introduction/ · https://developers.innovatrics.com/docs/embedded-biometrics/sdks/sfe-toolkit/features/ · https://developers.innovatrics.com/docs/embedded-biometrics/solution-composition/ · https://www.innovatrics.com/contactless-palm-recognition/ |
| Licensing | Proprietary Innovatrics license. Packages and `iengine.lic` come from the Customer Portal. Public license text: https://developers.innovatrics.com/docs/license-agreement/ . A 14-day unpaid evaluation is testing-only and “may not be used in the design, development or test of Application(s)” unless a separate evaluation agreement applies. Development and runtime licenses are required after purchase. |
| Supported platforms | SFE Toolkit: Windows, Linux, Android, macOS, iOS, Embedded Linux. Documented mobile packages include Android 7.0+ ARM and iOS 16+ ARM64 Swift package. |
| iOS compatibility | Yes, vendor-documented. SFE Toolkit iOS 16+. DOT iOS Palm capture: iOS 13.0+, Xcode 26.2+ on the retrieved manual. |
| Android compatibility | Yes, vendor-documented. SFE Toolkit Android 7.0+ (API 24). DOT Android Palm: API 24. |
| Enrollment requirements | Contactless palm capture; vendor docs require the whole hand in frame for detection; quality / left-right / palmar-dorsal attributes; several samples recommended; liveness for unattended enrollment. Exact sample-count minimum: **UNVERIFIED**. |
| 1:1 verification | Yes. `sfePalmTemplateMatch`. Score range 0.0–1.0. Vendor docs say example thresholds are illustrative. |
| Scoped 1:N identification | SDK capability exists: `sfePalmTemplateIdentify`. On-device gallery limit cited as about 1:50K; larger galleries use Biometric Identification Service. **CelePalm public 1:N remains OFF.** |
| Independent accuracy evidence | **UNVERIFIED** for palm matching. Embedded Biometrics standards page lists NIST fingerprint, face, iris, age, and ISO PAD items, and does **not** list a NIST palm-print matching evaluation. Vendor marketing states a low FMR without a public independent report. |
| Liveness | Passive palm liveness documented for photographs, prints, and screen replay. Vendor table for `palm.liveness.dinov3_base` is marked indicative. On-device palm liveness has narrower platform coverage than face. Video injection / deepfake are documented as not covered by passive liveness. |
| Processing location | On-device / self-hosted. Docs state biometric data can stay on the integrator device. Hybrid option: on-device capture, integrator-operated server 1:N. Innovatrics states it hosts only a demo instance for evaluation. |
| Privacy implications | Templates are proprietary, 522 bytes. Images and templates are special-category biometric data. On-device processing reduces vendor-cloud exposure. Enrollment of real palms still requires founder approval, consent, and a lawful basis. Ghana Act 843 implications remain a founder review item. |
| Integration complexity | **High** for the current Next.js web preview. Matching SDK is native. A controlled prototype would need native Android/iOS apps or a self-hosted DIS plus web capture. Customer Portal access is required. |
| Cost | **QUOTE REQUIRED**. Public pages instruct contact with `sales@innovatrics.com`. No list price was published on the retrieved pages. |
| Commercial usage restrictions | No standalone sublicensing; branding requirements; no reverse engineering; confidentiality of performance results; runtime licenses per client/server and user count; export-control clause. |

Sources:

- https://www.innovatrics.com/contactless-palm-recognition/
- https://developers.innovatrics.com/docs/embedded-biometrics/
- https://developers.innovatrics.com/docs/embedded-biometrics/sdks/sfe-toolkit/introduction/
- https://developers.innovatrics.com/docs/embedded-biometrics/sdks/sfe-toolkit/features/
- https://developers.innovatrics.com/docs/embedded-biometrics/features/liveness/
- https://developers.innovatrics.com/docs/embedded-biometrics/features/verification/
- https://developers.innovatrics.com/docs/embedded-biometrics/features/identification/
- https://developers.innovatrics.com/docs/embedded-biometrics/standards-and-certifications/
- https://developers.innovatrics.com/docs/license-agreement/

#### 1b. DOT Palm auto-capture — capture only

| Field | Finding |
|---|---|
| Exact SDK | DOT Android Palm v9.2.2; DOT iOS Palm v9.2.3; DOT Web Palm Capture v8.0.5 |
| Official documentation | https://developers.innovatrics.com/docs/enterprise-identity/idv-toolkit/technical/remote/dot-android-palm/latest/documentation/ · https://developers.innovatrics.com/docs/enterprise-identity/idv-toolkit/technical/remote/dot-ios-palm/latest/documentation/ · https://developers.innovatrics.com/docs/enterprise-identity/idv-toolkit/technical/remote/dot-web-palm/latest/documentation/ |
| Role | Guided palm **capture**. Android/iOS manuals document detection and auto-capture. They do not document on-device identity matching. |
| Matching | Comparison and liveness for the IDV path are documented on DIS, not inside the capture library: https://developers.innovatrics.com/docs/enterprise-identity/idv-toolkit/docs/functionalities/palm/palm-verification/ |
| iOS / Android / Web | Android API 24+; iOS 13+; Web tested on Chrome mobile Android/iPhone, Safari iOS 15+, and other listed browsers. |
| Cost | **QUOTE REQUIRED** |
| Identity? | **No.** Capture quality is not a match. |

#### 1c. Digital Identity Service palm verification — server 1:1

| Field | Finding |
|---|---|
| Exact product | Innovatrics Digital Identity Service palm APIs, including `palms/{id}/similarity` |
| Official documentation | https://developers.innovatrics.com/docs/enterprise-identity/idv-toolkit/docs/functionalities/palm/palm-verification/ |
| 1:1 | Yes. Server-side template comparison. Recommended match threshold **0.5** is a vendor recommendation, not a probability. |
| 1:N | This IDV palm-verification page documents comparison, not public identification. |
| Liveness | Passive palm PAD documented. Vendor DIS 1.55+ liveness table: convenience 2.32% APCER @ 0.5% BPCER; balanced 1.04% APCER and BPCER; security 1.87% BPCER @ 0.5% APCER. These are **vendor-reported**, not independent. |
| Matching accuracy | Page defines FMR/FNMR. Published palm **matching** FMR @ FNMR figures were **not** present on the retrieved page. **UNVERIFIED**. |
| Processing | Server-side. Self-hosted DIS is the privacy-preferable option if later licensed. Vendor cloud hosting terms: **QUOTE REQUIRED**. |
| Cost | **QUOTE REQUIRED** |

### 2. PalmID / Redrock Biometrics

| Field | Finding |
|---|---|
| Exact SDK / model / provider | **PalmID** by Redrock Biometrics, Inc. Products named on official pages: **Mobile Edge SDK** for smartphones with RGB camera; **Advanced Edge SDK** for RGB+IR scanners; **PalmID SaaS**; **PalmID Sign-In**; **PalmID Token**. |
| Official documentation | https://palmid.com/ · https://palmid.com/palmid-sign-in · https://palmid.com/palmid-token · https://palmid.com/privacy-policy |
| Licensing | Proprietary commercial service / SDK. Exact license title: **UNVERIFIED**. Contact / quote flow on official pages. |
| Supported platforms | Official copy: phones (palmprint only); scanners (palmprint + palm vein); web and mobile Sign-In; SaaS and on-premise matching. |
| iOS compatibility | Smartphone camera documented. Explicit “iOS SDK” package name: **UNVERIFIED**. |
| Android compatibility | Smartphone camera documented. Explicit “Android SDK” package name: **UNVERIFIED**. Official homepage says “Cross-platform compatibility”. |
| Enrollment requirements | Sign-In: email confirmation, then show palm to the phone camera. Token: staffed or self-service scanner enrollment. Exact sample counts: **UNVERIFIED**. |
| 1:1 verification | Yes, vendor-documented authentication. |
| Scoped 1:N identification | Vendor claims large-scale 1:N. **CelePalm public 1:N remains OFF.** Phone path is palmprint-only, without IR vein. |
| Independent accuracy evidence | **UNVERIFIED**. Homepage accuracy claim is “Based on internal benchmarking with public databases. Full report available on request.” PAD Level 1, SOC 2 Type 2, GDPR, and DEA EPCS are vendor-claimed certifications. Independent lab reports were not retrieved. |
| Liveness | PAD Level 1 claimed. Phone path is palmprint-only; Token FAQ says scanner path checks palmprint and vein. Phone PAD operating details: **UNVERIFIED**. |
| Processing location | Sign-In FAQ: templates stored in PalmID identity service. Privacy policy: Edge SDK converts palm images to signatures; matching in PMS. On-premises option documented for Sign-In and matching servers. Default path is **vendor cloud**. |
| Privacy implications | Vendor cloud biometric processing. Privacy policy says signatures are stored without names/emails in PMS; Sign-In page says a palm is linked only to an email. Optional low-resolution palm images may be stored if the controller requests them. International transfer and Ghana hosting: **UNVERIFIED**. |
| Integration complexity | **Medium** for Sign-In (OpenID Connect). **QUOTE REQUIRED** / portal for Mobile Edge SDK details. Sign-In identity model is email-centric and would need a CeleYou binding design. |
| Cost | **QUOTE REQUIRED**. No list price on retrieved pages. |
| Commercial usage restrictions | **UNVERIFIED** beyond the public privacy policy / DPA. Full commercial terms were not published on the retrieved pages. |

Phone palmprint-only matching is **not** palm-vein recognition.

---

## Non-viable or excluded candidates

### Neurotechnology MegaMatcher 2025.2 palm print

Real palm-print matcher. Official docs describe AFIS-class full-palm images at 500 ppi, Palm Print Client / Matcher components, and a supported-device list of fingerprint and palm-print **scanners**. Smartphone-camera capture is documented for **contactless fingerprints**, not for palm.

- Docs: https://www.neurotechnology.com/megamatcher.html · https://www.neurotechnology.com/megamatcher-palm-components.html · https://www.neurotechnology.com/cgi-bin/fingerprint-scanners.cgi?ref=mm
- 1:1 and 1:N: yes, for scanner palm prints
- Independent evidence: vendor reports a 2019 FVC-onGoing palm-print top result. FVC-onGoing PV benchmarks use **500 dpi optical scanners**, not smartphone RGB. https://biolab.csr.unibo.it/FVCOnGoing/UI/Form/BenchmarkAreas/BenchmarkAreaPV.aspx · https://www.neurotechnology.com/press_release_megamatcher_palm_print_fvc_ongoing.html
- Cost: MegaMatcher 2025.2 Standard SDK **€ 2,590.00**; Extended SDK **€ 4,990.00**. Additional palm component runtime prices were not readable from the static price page: **UNVERIFIED**. https://www.neurotechnology.com/prices-megamatcher.html · https://www.neurotechnology.com/licensing_megamatcher.html
- Platforms: Windows, Linux, macOS, iOS, Android for the SDK family. Android demo app lists fingerprint, face, iris, voice — **not palm**.
- Exclusion: not a documented smartphone RGB palm-print solution.

### Dedicated palm-vein / terminal products

These must not be confused with smartphone RGB.

| Product | Why excluded from smartphone RGB prototype | Source / retrieval |
|---|---|---|
| Fujitsu PalmSecure | Palm-vein product family. Current official URL redirected and then returned HTTP 429, so current SKU details are **UNVERIFIED**. No retrieved page documented a smartphone RGB PalmSecure SDK. | https://www.fujitsu.com/global/products/computing/peripheral/biometric/palmsecure/ |
| Keyo | Official FAQ: RGB + NIR scanners; templates in Keyo ID Vault; hardware devices. | https://keyo.com/ · https://keyo.com/product |
| PalmID Token / Advanced Edge | Scanner path, often RGB+IR. Distinct from the phone palmprint path. | https://palmid.com/palmid-token |
| Amazon One | Current official product pages were not retrieved (404 / unrelated Amazon nodes). Not documented here as a smartphone SDK. | retrieval failed for current official Amazon One pages |
| NEC palm | Official NEC biometrics pages returned HTTP 403. Current product details **UNVERIFIED**. | https://www.nec.com/en/global/solutions/biometrics/ |

Ordinary phone cameras do not perform palm-vein recognition.

### Guidance-only technologies

| Technology | Official docs | License | Why not identity |
|---|---|---|---|
| MediaPipe Hand Landmarker | https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker | Apache-2.0 code; docs CC BY 4.0 | 21 landmarks and handedness. Not a matcher. |
| Apple Vision hand pose | https://developer.apple.com/documentation/vision/detecting-hand-poses-with-vision | Apple platform API | `VNDetectHumanHandPoseRequest` detects hand pose. |
| Android ML Kit | https://developers.google.com/ml-kit | Google ML Kit terms | Face, pose, barcode, and related APIs. No palm-identity API on the retrieved overview. |
| OpenCV | https://github.com/opencv/opencv · https://raw.githubusercontent.com/opencv/opencv/4.x/LICENSE | Apache-2.0 | Blur, lighting, geometry. Not identity. |

### Academic / open models

| Artifact | License / terms | Why excluded |
|---|---|---|
| CompNet | CC BY-NC 4.0 — https://github.com/xuliangcs/compnet · https://raw.githubusercontent.com/xuliangcs/compnet/master/LICENSE | Research implementation. Non-commercial restriction. Not an SDK, PAD, or mobile product. |
| CCNet | Research repository https://github.com/Zi-YuanYang/CCNet . LICENSE file not found at common paths. | Research code. Commercial license **UNVERIFIED**. |
| PolyU-IITD Contactless Palmprint Images Database v3.0 | Commercial use/distribution prohibited. https://www4.comp.polyu.edu.hk/~csajaykr/palmprint3.htm | Dataset, not a matcher. CelePalm will not download or train on it in this assignment. |

Research accuracy numbers from papers are **not** commercial evidence for CelePalm.

### Other named vendors

- **Veridium**: official homepage documents face, contactless fingerprint, gestures, QR, FIDO. No palm. https://www.veridiumid.com/
- **FaceTec**: 3D face verification. https://www.facetec.com/
- **Face++ / Megvii**: face APIs. https://www.faceplusplus.com/
- **Ayonix**: current site is face recognition. https://ayonix.com/
- **Aware**: homepage lists a Palmprint modality. Smartphone SDK, license, and accuracy **UNVERIFIED** because detail pages returned HTTP 403. https://www.aware.com/
- **Tech5**: homepage copy mentioned palm in T5-OmniMatch BioSDK; the BioSDK product page described face, fingerprint, and iris. Smartphone palm support **UNVERIFIED**. https://tech5.ai/ · https://tech5.ai/t5-omnimatch-biosdk/
- **HID, NEC, IDEX**: official sites blocked automated retrieval. Current palm smartphone offerings **UNVERIFIED**.
- **ZKTeco, Suprema, Thales, Tencent YouTu, SenseTime, Tongyi, BioEnable, BioSec**: retrieved pages did not document a usable smartphone RGB palm-print SDK.

---

## Prototype recommendation

### Current honest prototype

**No suitable independently validated smartphone recognition solution is configured.**

Keep:

1. HTTPS `getUserMedia` capture with lighting / blur / motion guidance.
2. Fail-closed matcher (`MATCHER_NOT_CONFIGURED`).
3. QR (`/c/…`), NFC (`/n/…`), and public profile links as the live identity channels.
4. MediaPipe / OpenCV unused unless later approved for **guidance only**.

### If the founder later authorizes a vendor evaluation

**Most suitable evaluation candidate: Innovatrics contactless palm stack**, preferring on-device **SFE Toolkit** matching and **self-hosted DIS** for any server comparison. DOT Palm auto-capture is optional guidance, not identity.

Founder actions — none of these were executed:

1. Approve or decline contacting Innovatrics sales for a written evaluation agreement. The public 14-day trial is testing-only and restricts application development.
2. Request Customer Portal access, Android and iOS SFE packages, optional DOT Palm capture packages, and DIS self-hosting terms.
3. Request a written quote. Cost is **QUOTE REQUIRED**.
4. Request any independent palm-matching accuracy report. None was found publicly.
5. Confirm on-device palm liveness support on the exact iPhone and Android models to be used. Platform coverage is documented as narrower than face liveness.
6. Keep evaluation off customer accounts. Use only founder-approved staff or lab devices after a separate biometric-participant approval. This assignment collected none.
7. Keep public 1:N off even if the SDK can identify.
8. Keep biometric payment authorization disabled.

Secondary evaluation candidate: **PalmID Mobile Edge SDK / Sign-In**, only if the founder accepts vendor-cloud biometric processing or obtains a written on-premises offer.

Until one of those evaluations is approved, licensed, integrated, and independently checked, CelePalm matching stays unconfigured.

---

## QR / NFC alternative status

**Preserved and live.**

- CeleYou Smart QR: `/c/{token}`
- CeleYou NFC: `/n/{token}`
- Universal Scanner QR resolve remains
- CelePalm discovery responses keep `alternatives.qr`, `alternatives.nfc`, and `alternatives.profileLink`
- Palm match failure does not hide QR/NFC

---

## Fields that remain UNVERIFIED or QUOTE REQUIRED

- Independent smartphone FMR/FNMR for Innovatrics palm matching
- Independent smartphone FMR/FNMR for PalmID phone palmprint
- Innovatrics and PalmID list prices
- PalmID explicit iOS and Android SDK package names
- PalmID phone-path PAD operating details
- Aware, HID, NEC, IDEX, ZKTeco, Suprema, Thales, Tencent, SenseTime, Tongyi, BioEnable, BioSec current palm SDK details
- Fujitsu PalmSecure current official product page
- Amazon One current official product page
- MegaMatcher palm component add-on prices beyond published SDK prices
- CCNet commercial license
- Physical-device camera acceptance
- Any FAR/FRR measurement

---

## Runtime confirmation

- `matchingEnabled: false`
- `identificationEnabled: false`
- `publicOneToManyEnabled: false`
- `biometricPaymentAuthorizationEnabled: false`
- `commercialPalmSdkAdded: false`
- `customerBiometricsCollected: false`
- Matcher: `MATCHER_NOT_CONFIGURED`
