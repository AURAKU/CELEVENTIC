# CelePalm — AWS research architecture (prep only)

**No provisioning in this phase.**

## Isolation

Private subnet services for BioCore · KMS-encrypted private buckets (never public CDN) · Secrets Manager · CloudWatch · IAM least privilege · cost alarms.

## Compute options

CPU inference first · GPU only with explicit approval · prefer hybrid: device guidance + server verification later.

## Data plane bans

No raw biometrics in Redis, outbox payloads, public S3, or profile API responses.

## Cost

Track research GPU-hours separately; document before purchase.
