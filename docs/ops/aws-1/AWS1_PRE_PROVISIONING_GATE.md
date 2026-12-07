# AWS-1 Pre-Provisioning Gate

**Amendment — 7 December 2026:** AWS provisioning is DEFERRED. Hetzner is the next primary provider. This gate and the Terraform under `infrastructure/terraform/aws-1-dev/` stay in the repository. Do not apply them in the Infrastructure Guardian phase. Authoritative strategy: `docs/architecture/infrastructure-guardian/directives/SECTIONS-20-35-HETZNER-FIRST-AMENDMENT.md`.

**Commit:** `cad2cff9`  
**Branch:** `feature/celeventic-unified-ecosystem` (clean working tree)  
**Distinction:** `terraform validate` (syntax/providers) ≠ authenticated `terraform plan` ≠ `terraform apply` / paid provisioning.

AWS Budgets / `$200` ceiling = **alerts and planning only**, not a hard spend hard-cap.

---

## 1. Verified locally (no apply)

| Check | Result |
|---|---|
| Terraform + lockfile + docs committed | **YES** under `infrastructure/terraform/aws-1-dev/` (includes `.terraform.lock.hcl`) |
| Working tree | **Clean** at `cad2cff9` |
| Upstream / GitHub sync | **NO upstream** — branch **not confirmed pushed** to `origin`; remote exists `https://github.com/AURAKU/CELEVENTIC.git` |
| `terraform validate` | **PASS** (prior); local provider cache /tmp binary **cleared** (restorable) |
| Restore Terraform CLI | Download from `https://releases.hashicorp.com/terraform/` (pin ≥1.6; validated with 1.9.8) |
| Restore providers | `terraform init -backend=false` (or with `backend.hcl`) uses lockfile → HashiCorp registry |
| AWS CLI on MacBook | **Not installed** — required for plan/apply/SSM |
| Authenticated plan | **NOT RUN** (no AWS credentials in this environment) |
| Prod secrets / customer DB transfer in scripts | **Forbidden by design** — localhost sandbox PG/Redis only; no Hostinger `production.db`; no Cursor DB |

### Security config present in Terraform/scripts

- IMDSv2 `http_tokens=required`  
- EBS gp3 `encrypted=true` + DLM snapshots  
- SSM `AmazonSSMManagedInstanceCore`  
- SG: no public 5432/6379; SSH off by default  
- Isolated VPC `10.61.0.0/16`  
- Schedules stop `20:00` / start `07:00` UTC weekdays (`enable_schedules=true`)  
- Budget resource alerts at planning amount — **not a hard limit**

### Instance availability

`t3.xlarge` is a standard current-gen type in **eu-west-1 / eu-west-2 / af-south-1**, but **AZ-level offering is unverified here** (needs authenticated):

```bash
aws ec2 describe-instance-type-offerings --region <REGION> \
  --filters Name=instance-type,Values=t3.xlarge \
  --location-type availability-zone
```

---

## 2. Itemized regional cost estimates (USD / month, On-Demand)

**Assumptions (planning; re-verify in AWS Pricing Calculator after login):**

| Component | Basis |
|---|---|
| Compute | `t3.xlarge` Linux ≈ **$0.192** (Ireland) / **$0.198** (London) / **$0.239** (Cape Town) per hour |
| Hours | 8h/day→**240** h/mo · 12h→**360** · 24h→**730** |
| gp3 200 GiB | ≈ **$0.08–0.104**/GiB-mo → **~$16–21** |
| Snapshots (DLM, 7 retain, incremental) | planning **~$5–15**/mo (not full 7×200 GiB) |
| Public IPv4 | ≈ **$0.005**/hr while associated (~running hours for auto-assigned) |
| CloudWatch alarms (2) | ≈ **$0.20**/mo (+ metrics beyond free tier small) |
| EventBridge Scheduler | typically negligible at this volume |
| AWS Budgets | first budgets often **$0**; alerts ≠ hard stop |
| Data egress | variable; light git/npm **~$1–10** planning |
| Taxes / VAT | **extra** where AWS invoices VAT (e.g. EU/UK) — **not included** below |

### Monthly totals (approx., ex-tax)

| Region | 8 h/day | 12 h/day | 24 h/day (always-on) |
|---|---:|---:|---:|
| **eu-west-1** | ~$70–85 | ~$95–115 | ~$165–185 |
| **eu-west-2** | ~$72–88 | ~$98–118 | ~$170–190 |
| **af-south-1** | ~$85–105 | ~$115–140 | ~$205–230 (**may exceed $200 planning ceiling if always-on**) |

**Recommendation remains `eu-west-1` + weekday schedule (~effective ~10–12h pattern in Terraform cron)** to stay under the **$200 planning** alert level. Budgets will **notify**, not guarantee cutoff.

---

## 3. Exact operator commands (after approval)

### A. MacBook — one-time tooling

```bash
# Install AWS CLI v2 + Session Manager plugin + Terraform (>=1.6)
# Authenticate (SSO preferred). Do NOT paste keys into Cursor chat.
aws sts get-caller-identity
```

### B. MacBook — state backend + plan (still unpaid until apply)

```bash
cd "/Users/auratheking/Documents/Aura Group Innovative/Celeventic/CELEVENTIC-main"

# Push branch so AWS-1 can clone (REQUIRED)
git push -u origin feature/celeventic-unified-ecosystem

cd infrastructure/terraform/aws-1-dev
cp backend.hcl.example backend.hcl          # edit bucket/table/region
cp environments/dev.tfvars.example environments/dev.tfvars
# set aws_region, owner_tag, enable_budget_email_alerts, budget_alert_email

# Create encrypted state bucket + DynamoDB lock table in Console/CLI first

terraform init -backend-config=backend.hcl
terraform plan -var-file=environments/dev.tfvars -out=tfplan
terraform show tfplan
```

**STOP** until written: `AWS-1 provisioning APPROVED — apply aws-1-dev, cap USD 200/mo planning alerts, region <x>.`

```bash
terraform apply tfplan    # ONLY after explicit approval — CREATES PAID RESOURCES
```

### C. MacBook — SSM + Cursor

```bash
INSTANCE_ID=$(terraform output -raw instance_id)
REGION=$(terraform output -raw region)
aws ssm start-session --target "$INSTANCE_ID" --region "$REGION"
# Cursor: use infrastructure/terraform/aws-1-dev/ssm_cursor_ssh.example.conf
```

### D. AWS Dev Server — bootstrap (no prod data)

```bash
sudo bash scripts/aws-1/bootstrap-dev-server.sh
export CELEVENTIC_GIT_URL="git@github.com:<ORG>/<REPO>.git"   # your private URL
bash scripts/aws-1/clone-and-checkout.sh
cd ~/CELEVENTIC && cp .env.example .env.local   # DEV-ONLY values
npm ci
bash scripts/aws-1/verify-dev-environment.sh
bash scripts/aws-1/phase10_2g-remote-execute.sh
```

**Never copy** Hostinger `production.db`, live payment keys, or Cursor `state.vscdb`.

### E. Phase 10.2G sequence (remote)

1. verify-dev-environment  
2. typecheck + lint  
3. Redis fail-closed  
4. foundations + PG16×30 + GHS100  
5. SPA login browser check  
6. Playwright / a11y as storage allows  
7. Preserve evidence under `docs/acceptance-evidence/phase10_2/`  
8. `npm ci` in `apps/celeyou-connect/{desktop,agent}` before hardware  

### F. Native mobile requirements (later on AWS-1 / EAS — not MacBook now)

- Expo dev builds + Expo Router; Node 24  
- EAS profiles: development / preview / production  
- Android: EAS or Linux CI  
- **iOS: macOS (EAS macOS workers)** — Ubuntu EC2 cannot replace Xcode  
- Apple Developer + Google Play accounts — purchase only when approved  
- Wire `@celeventic/contracts` + design-tokens; no WebView product  

---

## 4. Remaining pre-provisioning requirements (operator)

1. Install/authenticate **AWS CLI** (+ SSO/MFA) and Session Manager plugin.  
2. Confirm **`t3.xlarge` offerings** in chosen region AZs.  
3. Re-check costs in **AWS Pricing Calculator** (include IPv4, gp3, snapshots, VAT).  
4. Create **Terraform state** S3 bucket + DynamoDB lock table.  
5. Fill local **`backend.hcl`** + **`environments/dev.tfvars`**.  
6. **`git push -u origin feature/celeventic-unified-ecosystem`**.  
7. Run authenticated **`terraform plan`** and review.  
8. Send written **apply approval** (spend is real; budget alert ≠ hard limit).  
9. Only then **`terraform apply`**.  
10. SSM/Cursor connect → bootstrap → 10.2G remote pack.  

**Do not apply, change DNS, touch Hostinger, migrate customer data, or start Phase 10.3 until separately authorized.**
