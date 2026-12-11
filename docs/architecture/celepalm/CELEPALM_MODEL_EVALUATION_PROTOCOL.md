# CelePalm — Model evaluation protocol

**Status:** DESIGNED — no production model selected  

## Metrics (report all; do not cherry-pick)

Capture failure · enrollment failure · FMR · FNMR · FAR · FRR · EER (if applicable) · PAD APCER/BPCER · cross-device · latency p50/p95/p99 · memory · demographic slices.

## Data hygiene

Independent enrollment vs evaluation sets · no customer photos · licensed datasets only · document provenance · prevent train/eval leakage.

## Decision rule

Hand detection ≠ biometric verification.  
Arbitrary similarity score ≠ identity proof.  
Ambiguous scores → **fail closed** (NOT_VERIFIED).  

Promotion to any “pilot” requires written biometric + security reviewer sign-off — not a demo video.
