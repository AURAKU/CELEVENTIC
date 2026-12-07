# PALM-0 — Research & feasibility

**Date:** 2026-12-07 · **Branch:** `feature/celepalm-rnd` · **Baseline:** `6bd4b8aa` / tag `celeventic-pre-aws-2026-12-05`  
**Classification:** RESEARCHED — not validated production accuracy  

## 1. Problem statement

Deliver a QR/NFC-comparable **authorized** palm-share experience for CeleYou without claiming zero-error recognition or universal phone-camera competence.

## 2. Sensing modalities (literature summary)

| Modality | Notes | Smartphone readiness |
|---|---|---|
| Contactless palmprint (visible light) | Principal lines, creases, texture ROI | Promising research; lighting/pose sensitive |
| Hand geometry | Coarse shape/landmarks | Weak uniqueness alone |
| Palm-vein (NIR) | Stronger liveness/uniqueness in lab | **Unsupported** on ordinary phone RGB cameras |
| Multimodal (face+palm, etc.) | Research fusion | Out of initial CelePalm scope |

**Implication:** Phone-only RGB systems must treat vein claims as **unsupported** unless dedicated hardware exists.

## 3. Candidate CV / ML stack (evaluation — not installed locally)

| Candidate | Role | Licensing / risk | Local MacBook |
|---|---|---|---|
| MediaPipe Hands | Landmarks / ROI guidance | Apache-2.0; not a biometric matcher | **Defer install** (~disk); evaluate on AWS |
| OpenCV | Preprocess / quality metrics | Apache-2.0 | Defer heavy wheels |
| PyTorch + research models | BioCore training | Check model/dataset licenses case-by-case | **No** local GPU frameworks |
| ONNX Runtime / WASM / WebGPU | Portable / browser inference | Runtime license OK; model separate | Defer until model selected |
| WebRTC `getUserMedia` | Capture | Browser permission model | **Implemented foundation** |

Disk at authorship: ~5 GiB free — **no large datasets or ML packages downloaded**.

## 4. Datasets & provenance rules

- Use only properly licensed research datasets or synthetic fixtures.  
- **Forbidden:** scraping social media; using Celeventic customer photos; enrolling real customers in research.  
- Document license, commercial terms, demographic coverage gaps for every dataset considered.  
- Keep train/eval split leakage controls in PALM-3 protocol.

## 5. Hard problems (unresolved)

1. **Cross-device RGB consistency** (optics, ISP, autofocus).  
2. **Owner-device-independent guest share** with meaningful consent (not “public profile ⇒ biometrically searchable”).  
3. **Presentation attacks** on phone screens / prints without depth/NIR.  
4. **Demographic / skin-tone / injury / aging** performance variation.  
5. **Template protection** — password hashes are **not** adequate for biometric templates.

## 6. Architecture decision (PALM-0)

| Decision | Choice | Rationale |
|---|---|---|
| Matching mode | **1:1 verification** in owner-authorized short sessions only | Avoid open-world identification abuse |
| Capture UX | MediaDevices + guided outline first | Safe without claiming BioCore accuracy |
| Hand guidance | Landmark research later (MediaPipe on AWS) | Disk + honesty |
| Enrollment | UI + consent contracts; biometric write path gated | Privacy acceptance required |
| Fail mode | Fail closed / generic “not verified” | No account enumeration |

## 7. Peer-reviewed / public research themes to track

Document in evaluation logs (title, year, license, limitations) when cited in PALM-3:

- Contactless palmprint ROI + Gabor / CNN embeddings  
- Touchless palm under unconstrained illumination  
- PAD for biometric presentation attacks (ISO/IEC 30107 concepts)  
- Mobile biometric usability and False Non-Match under blur/motion  

*This file does not reproduce copyrighted papers; engineers must retrieve sources under license.*

## 8. Feasibility verdict

| Claim | Verdict |
|---|---|
| Guided camera + hand presence UX | **Feasible now** (PALM-1) |
| Research-grade verification pilot | **Conditional** — needs AWS lab + licensed data + PAD |
| Production CeleYou palm share | **Not ready** — privacy, security, accuracy gates open |
| Universal stock-camera recognition | **Not promised** |
| Zero false accepts | **Impossible to guarantee** |

## 9. Next approved engineering

PALM-1 camera foundations + PALM-2 consent/enrollment **UI** behind flags.  
PALM-3+ requires explicit approval and non-MacBook compute.
