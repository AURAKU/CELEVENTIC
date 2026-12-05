# AWS-1 / MOB-1 Preparation — Deliverables Index

**Commit series:** builds on approved AWS-0/MOB-0 (`4ad22230` / consolidated `96b1cfcd`)  
**Gate:** **AWS provisioning approval** — no apply yet  
**Date:** 5 December 2026

## Deliverable map

| # | Deliverable | Path |
|---|---|---|
| 1 | Terraform architecture & files | `infrastructure/terraform/aws-1-dev/**` |
| 2 | Infrastructure security assessment | `docs/architecture/AWS1_INFRASTRUCTURE_SECURITY_ASSESSMENT.md` |
| 3 | Regional cost comparison | `docs/architecture/AWS1_REGIONAL_COST_COMPARISON.md` |
| 4 | Remote bootstrap scripts | `scripts/aws-1/*.sh` |
| 5 | Operator provisioning guide | `docs/ops/aws-1/AWS1_OPERATOR_PROVISIONING_GUIDE.md` |
| 6 | Native mobile ADR | `docs/architecture/ADR_MOB1_NATIVE_MOBILE_FOUNDATIONS.md` |
| 7 | Mobile repository structure | `docs/architecture/MOB1_REPOSITORY_STRUCTURE.md` |
| 8 | Mobile build & release strategy | `docs/architecture/MOB1_BUILD_AND_RELEASE_STRATEGY.md` |
| 9 | Updated RTM | `docs/architecture/PHASE1_REQUIREMENTS_TRACEABILITY_MATRIX.md`, `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md` |
| 10 | Phase 10.2G remote execution plan | `docs/architecture/AWS1_PHASE_10_2G_REMOTE_EXECUTION_PLAN.md` |
| 11 | Outstanding blockers | § below |
| 12 | Exact next operator actions | § below |

## Approved decisions encoded

AWS long-term; EC2 AWS-1 (`t3.xlarge`, 200 GB gp3, Ubuntu 24.04, x86_64); Terraform; PG16; Redis; future ECS Fargate + RDS; S3/CloudFront; RN+Expo; Next.js + CeleYou Connect preserved; evolutionary monorepo; CeleID + CeleWallet authoritative.

**Region recommendation:** `eu-west-1` (see cost doc).  
**Budget ceiling (planning):** USD 200/mo.

## Outstanding blockers

| ID | Blocker | Severity |
|---|---|---|
| B1 | No written **AWS-1 terraform apply** approval yet | P0 |
| B2 | AWS account / MFA / CLI / state bucket not confirmed by operator | P0 |
| B3 | Ghana latency measurements optional but recommended before region lock | P1 |
| B4 | Private GitHub remote URL / deploy key not configured on AWS-1 (host not up) | P0 |
| B5 | MacBook disk still insufficient for local G2 / mobile installs | P0 (mitigated by AWS-1) |
| B6 | CeleYou Connect `node_modules` restore pending (lockfiles OK) | P1 |
| B7 | Apple/Google developer purchases not approved | P1 |
| B8 | Phase 10.3 implementation not authorized | P1 |
| B9 | Production migration not authorized — Hostinger stays live | P0 governance |

## Exact next operator actions

1. Complete AWS account MFA + IAM admin + CLI/SSO (**do not paste secrets into chat**).  
2. Create Terraform state S3 bucket + DynamoDB lock table.  
3. Copy `backend.hcl` / `dev.tfvars` locally; set region (`eu-west-1` recommended) + budget email.  
4. Run `terraform plan` and review.  
5. Send written approval: **“AWS-1 provisioning APPROVED — apply aws-1-dev, cap USD 200/mo, region \<x\>.”**  
6. Only then `terraform apply`.  
7. SSM connect → bootstrap → clone → `npm ci` → verify → Phase 10.2G remote plan.  
8. Defer mobile package install until AWS-1 or CI; defer store enrollments until approved.  
9. Keep Hostinger untouched.

## Verdict

| Item | Status |
|---|---|
| AWS-1A/B/C preparation | **COMPLETE — AWAITING PROVISIONING APPROVAL** |
| MOB-1A/B preparation | **COMPLETE — IMPLEMENTATION GATED** |
| `terraform apply` | **NOT RUN** |
| Production / DNS / 10.3 | **NOT AUTHORIZED** |
