# AWS-1 Execution Report — Infrastructure Code & Mobile Contracts

**Status:** COMPLETE for code preparation — **STOPPED at provisioning gate**  
**Branch:** `feature/celeventic-unified-ecosystem`  
**Date:** 5 December 2026  
**Prior architecture approval:** `96b1cfcd` (no further discovery reports)

## Files created / relocated

| Path | Role |
|---|---|
| `infrastructure/terraform/aws-1-dev/**` | Canonical Terraform (moved from `infra/terraform/`) |
| `infra/terraform/README.md` | Pointer to new path |
| `infrastructure/terraform/aws-1-dev/ssm_cursor_ssh.example.conf` | Cursor Remote SSH over SSM |
| `scripts/aws-1/*.sh` | Bootstrap, clone, verify, 10.2G remote entry |
| `docs/ops/aws-1/AWS1_OPERATOR_PROVISIONING_GUIDE.md` | Beginner operator guide |
| `docs/architecture/AWS1_REGIONAL_COST_COMPARISON.md` | Ireland / London / Cape Town |
| `docs/architecture/AWS1_INFRASTRUCTURE_SECURITY_ASSESSMENT.md` | Security config |
| `packages/contracts/**` | Implementation-ready mobile/web contracts |
| `packages/design-tokens/**` | Shared visual tokens |
| `apps/mobile/README.md` + `eas.json.example` | Mobile scaffold (no npm install) |

## Terraform implementation status

| Item | Status |
|---|---|
| VPC + public/private subnets | Implemented |
| EC2 `t3.xlarge`, Ubuntu 24.04, 200 GB encrypted gp3 | Implemented |
| IMDSv2 required | Implemented |
| SSM instance profile | Implemented |
| Security groups (no public PG/Redis/app ports) | Implemented |
| CloudWatch alarms | Implemented |
| Budget USD 200 + optional email alerts | Implemented |
| Weekday stop/start schedules | Implemented |
| DLM encrypted snapshots | Implemented |
| Tags + `prevent_destroy` | Implemented |
| Remote state template | `backend.hcl.example` |
| **`terraform apply`** | **NOT EXECUTED** |

## Validation results

| Check | Result |
|---|---|
| `terraform fmt` | Applied (cloudwatch.tf, ec2.tf reformatted) |
| `terraform init -backend=false` | Success (provider aws ~> 5.100) |
| `terraform validate` | **PASS** after fixing budget `for_each` (sensitive-driven for_each removed; use `enable_budget_email_alerts`) |
| Provider cache | Removed from MacBook after validate to conserve disk (~648 MiB reclaimed) |
| Lockfile | `.terraform.lock.hcl` retained for reproducible inits |

## Regional cost (planning) & recommendation

| Region | Est. with schedules | Always-on |
|---|---|---|
| **eu-west-1 (recommended)** | ~$70–75/mo | ~$156–160 |
| eu-west-2 | ~$70–80/mo | ~$162–166 |
| af-south-1 | ~$85–95/mo | ~$196–200 (tight vs $200 ceiling) |

**Recommendation:** `eu-west-1`. Operator should re-check Pricing Calculator + Ghana latency before apply.  
**Ceiling:** USD 200/mo planning — **spend requires explicit approval**.

## Security configuration (summary)

- No public 5432/6379; Docker binds `127.0.0.1` on host after bootstrap.  
- SSM preferred; SSH optional + CIDR-locked.  
- IMDSv2; encrypted EBS + DLM; least-privilege instance role; budget alarms; env isolation via dedicated VPC/`environment=dev` validation.

## Exact provisioning instructions

Follow `docs/ops/aws-1/AWS1_OPERATOR_PROVISIONING_GUIDE.md` (MacBook vs Console vs Ubuntu).  
Terraform root: `infrastructure/terraform/aws-1-dev/`.

**Approval phrase required before apply:**  
`AWS-1 provisioning APPROVED — apply aws-1-dev, cap USD 200/mo, region <x>.`

## Native mobile contracts

- `@celeventic/contracts`: CeleID, API v2, capabilities (QR/NFC/BLE/push/secure storage/biometrics), five-tab nav, build profiles, offline policy.  
- `@celeventic/design-tokens`: brand teal, space, type, touch targets.  
- `apps/mobile`: scaffold only — **no dependency install on MacBook**.  
- iOS: EAS macOS workers; Android: EAS or Linux CI.

## Phase 10.2G continuity

After provision + bootstrap: `scripts/aws-1/phase10_2g-remote-execute.sh`  
Restore CeleYou Connect via `npm ci` in `apps/celeyou-connect/{desktop,agent}` before hardware acceptance.  
Do not restart 10.2A–F.

## Remaining blockers

1. Written spending / apply approval.  
2. Operator AWS account MFA, CLI/SSO, state bucket.  
3. Optional Ghana latency confirmation.  
4. Private GitHub auth on the future host.  
5. MacBook disk still insufficient for local G2/mobile installs.

## Estimated monthly operating cost (AWS-1 only)

**~$70–95/mo** with weekday auto-stop in recommended/acceptable regions; keep **≤ $200** ceiling. Always-on Ireland ~$160.

## Verdict

| Gate | Status |
|---|---|
| Infrastructure code + bootstrap + MOB contracts | **READY** |
| Provisioning | **BLOCKED — awaiting operator approval** |
| Hostinger / DNS / main / 10.3 | **UNTOUCHED / NOT AUTHORIZED** |
