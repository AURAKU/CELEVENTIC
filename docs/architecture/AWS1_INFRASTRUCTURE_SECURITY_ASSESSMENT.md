# AWS-1 — Infrastructure Security Assessment

**Scope:** Dedicated development EC2 stack under `infrastructure/terraform/aws-1-dev`  
**Classification:** Non-production  
**Date:** 5 December 2026

## 1. Trust boundaries

| Boundary | Control |
|---|---|
| Internet → EC2 | No public PostgreSQL/Redis; SSH optional and off by default |
| Operator → EC2 | SSM Session Manager + IAM MFA preferred |
| EC2 → Internet | Egress for apt/npm/GitHub only |
| Dev vs Prod | Separate account/VPC recommended; no prod IAM on instance role |
| Secrets | Not in Terraform; not in Git; `.env.local` gitignored on host |

## 2. Implemented controls (Terraform)

- Dedicated VPC CIDR `10.61.0.0/16` isolated from future staging/prod CIDRs.  
- Security group: egress-all; **no** 5432/6379 ingress; SSH only if explicitly enabled with CIDR.  
- IMDSv2 **required** (`http_tokens = required`).  
- EBS gp3 **encrypted**; `delete_on_termination = false`; DLM daily snapshots (7 retain).  
- IAM instance profile: SSM + CloudWatch agent only — no S3 prod, no RDS admin.  
- `lifecycle.prevent_destroy` on EC2.  
- Budget alerts at 50/80/100% of USD 200 (when email set).  
- Weekday stop/start schedules to reduce exposure window and cost.  
- Default resource tags for ownership and cost attribution.

## 3. Bootstrap controls (scripts)

- Postgres/Redis via Docker published as **`127.0.0.1` only**.  
- Explicit verify script checks loopback bind.  
- Clone script refuses missing acceptance evidence commits.  
- Warns against production-like `.env.local` markers.

## 4. Residual risks & mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Public IP on instance | Medium | SSM only; no app listen on 0.0.0.0 for PG/Redis; optional restrict SSH |
| Local Docker DB password in bootstrap default | Low (localhost) | Change on first login; never reuse in staging/prod |
| Operator copies prod DB to AWS-1 | High | Policy forbidden; guide + scripts state ban |
| Long-lived AWS keys on MacBook | Medium | Prefer SSO; rotate; never commit |
| Auto-stop interrupts long tests | Low | Disable schedules temporarily with approval |
| Shared Hostinger history on laptop | Medium | Do not sync Hostinger `.env` to AWS-1 |

## 5. Explicit non-goals (this stack)

- Not a production ALB/ECS deployment.  
- Not multi-AZ HA.  
- Not customer PII hosting.  
- Not Cursor DB hosting.

## 6. Acceptance for security gate (pre-apply)

- [ ] Plan shows no SG rules for 5432/6379  
- [ ] IMDSv2 required  
- [ ] Encryption true on root volume  
- [ ] Budget resource present  
- [ ] No secrets in `*.tf` / tfvars committed files  
