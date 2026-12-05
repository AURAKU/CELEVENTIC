# AWS-1C — Operator Provisioning Guide (Beginner-Friendly)

**Status:** Ready for use after written **provisioning approval**  
**Budget ceiling (planning):** USD 200 / month — actual spend still requires your explicit approval  
**Do not** paste passwords, access keys, or private SSH keys into Cursor chat.

Legend:

- **[MacBook]** — run on your laptop Terminal  
- **[AWS Console]** — click in the browser  
- **[AWS Dev Server]** — run after you are connected to the EC2 instance  

---

## 1. AWS account creation or existing account preparation

**[AWS Console]**

1. Sign in at https://aws.amazon.com/ or create an account.  
2. Prefer a **dedicated non-production account** for development (recommended).  
3. Confirm you can open the Billing dashboard.

---

## 2. Root account MFA

**[AWS Console]** → IAM / Account security  

1. Enable **MFA on the root user** (authenticator app).  
2. Store recovery codes offline.  
3. Do **not** use root for daily work after this step.

---

## 3. IAM administrative access

**[AWS Console]** → IAM  

1. Create an IAM user or IAM Identity Center (SSO) user for yourself.  
2. Attach a strong admin policy **only for bootstrap** (or `AdministratorAccess` temporarily).  
3. Enable MFA on that user.  
4. Create access keys **only if** you cannot use SSO/`aws configure sso` — prefer SSO.

Never paste access keys into Cursor.

---

## 4. AWS CLI authentication

**[MacBook]**

```bash
# Install AWS CLI v2 if needed: https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html
aws --version

# Preferred: SSO
aws configure sso
aws sts get-caller-identity
```

If using access keys (avoid if possible), run `aws configure` locally and keep keys only in `~/.aws/credentials` on the MacBook — **never commit them**.

---

## 5. Billing and budget configuration

**[AWS Console]** → Billing → Budgets  

1. Enable billing alerts.  
2. Note the Terraform stack will also create a **$200** tagged budget for Workstream `aws-1-dev` when you apply (after approval).  
3. Add your email in local `dev.tfvars` as `budget_alert_email` (file is gitignored).

**[MacBook]** optional verify:

```bash
aws budgets describe-budgets --account-id "$(aws sts get-caller-identity --query Account --output text)"
```

---

## 6. Region selection

Read `docs/architecture/AWS1_REGIONAL_COST_COMPARISON.md`.

**Recommendation (evidence-based planning):** start with **`eu-west-1` (Ireland)** unless Ghana latency tests clearly favor another region.

Set in local tfvars:

```hcl
aws_region = "eu-west-1"
```

---

## 7. Terraform initialization

**[MacBook]**

```bash
cd "/Users/auratheking/Documents/Aura Group Innovative/Celeventic/CELEVENTIC-main/infrastructure/terraform/aws-1-dev"

# One-time: create encrypted S3 state bucket + DynamoDB lock table in YOUR account
# (names must be globally unique — choose your own; do not commit the real names if sensitive)

cp backend.hcl.example backend.hcl
# Edit backend.hcl with YOUR bucket/table/region

cp environments/dev.tfvars.example environments/dev.tfvars
# Edit environments/dev.tfvars — set owner_tag, budget_alert_email, region

terraform init -backend-config=backend.hcl
```

---

## 8. Infrastructure plan review

**[MacBook]**

```bash
cd "/Users/auratheking/Documents/Aura Group Innovative/Celeventic/CELEVENTIC-main/infrastructure/terraform/aws-1-dev"
terraform plan -var-file=environments/dev.tfvars -out=tfplan
terraform show tfplan
```

Review: VPC, single EC2 `t3.xlarge`, 200 GB encrypted gp3, no public 5432/6379, SSM role, budget, schedules.

---

## 9. Explicit provisioning approval

**Stop here until you write something equivalent to:**

> “AWS-1 provisioning APPROVED — apply terraform for aws-1-dev in \<region\>, monthly cap USD 200.”

Only then:

**[MacBook]**

```bash
terraform apply tfplan
```

Record the `instance_id` output.

---

## 10. Secure connection to the development server

**Preferred — SSM (no SSH port):**

**[MacBook]**

```bash
# Install session manager plugin if needed
INSTANCE_ID="$(cd infrastructure/terraform/aws-1-dev && terraform output -raw instance_id)"
REGION="$(cd infrastructure/terraform/aws-1-dev && terraform output -raw region)"
aws ssm start-session --target "$INSTANCE_ID" --region "$REGION"
```

You are now on **[AWS Dev Server]**.

---

## 11. GitHub authentication

**[AWS Dev Server]** (inside SSM session)

```bash
# Option A — GitHub CLI device login (follow prompts on the server; do not paste codes into Cursor)
sudo apt-get update && sudo apt-get install -y gh
gh auth login

# Option B — SSH deploy key generated ON THE SERVER
ssh-keygen -t ed25519 -f ~/.ssh/celeventic_deploy -N ""
cat ~/.ssh/celeventic_deploy.pub
# Add the PUBLIC key in GitHub → Deploy keys (read-only). Keep the private key on the server only.
```

---

## 12. Cursor Remote SSH / SSM connection

**[MacBook] Cursor**

1. Install Remote SSH / AWS toolkit as needed.  
2. For SSM, configure SSH config ProxyCommand using AWS SSM (AWS docs: “Session Manager port forwarding / SSH over SSM”).  
3. Open remote folder: `/home/ubuntu/CELEVENTIC` (after clone).  
4. Do **not** sync `node_modules` or `.next` back to the MacBook.

---

## 13. Development environment verification

**[AWS Dev Server]**

```bash
# First boot packages + localhost Postgres/Redis
curl -fsSL -o /tmp/bootstrap-dev-server.sh   # or git pull once repo exists
# Prefer running from the repo after minimal clone of infra/scripts, or paste from repo after gh auth:
sudo bash ~/CELEVENTIC/scripts/aws-1/bootstrap-dev-server.sh

export CELEVENTIC_GIT_URL="git@github.com:YOUR_ORG/YOUR_REPO.git"   # your private URL
bash ~/CELEVENTIC/scripts/aws-1/clone-and-checkout.sh

cd ~/CELEVENTIC
cp .env.example .env.local
# Edit .env.local with DEV-ONLY values (sandbox). Never copy Hostinger production secrets.

npm ci
bash scripts/aws-1/verify-dev-environment.sh
```

When green, Phase 10.2G remote plan: `docs/architecture/AWS1_PHASE_10_2G_REMOTE_EXECUTION_PLAN.md`.

---

## Hostinger / production reminders

- Do **not** change DNS, production DB, media, payments, or Hostinger deploy scripts.  
- Do **not** copy `production.db` or Cursor `state.vscdb` to AWS-1.  
- MacBook remains a thin client after AWS-1 is live.
