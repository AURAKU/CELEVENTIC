# Terraform — Celeventic AWS-1 Development Environment

**Do not `terraform apply` without explicit written operator approval.**

## Contents

| File | Purpose |
|---|---|
| `versions.tf` / `providers.tf` | Terraform + AWS provider |
| `variables.tf` | Inputs (region locked to eu-west-1/2 or af-south-1) |
| `vpc.tf` | Isolated VPC + public/private subnets |
| `security_groups.tf` | No public DB/Redis; SSH optional |
| `iam.tf` | SSM instance role + scheduler |
| `ec2.tf` | Ubuntu 24.04, t3.xlarge, 200 GB encrypted gp3, IMDSv2, DLM snapshots |
| `cloudwatch.tf` | CPU / status alarms |
| `budgets.tf` | USD 200 planning budget alerts |
| `scheduler.tf` | Weekday stop/start |
| `outputs.tf` | Instance id / SSM hint |
| `environments/dev.tfvars.example` | Copy to gitignored `dev.tfvars` |
| `backend.hcl.example` | Remote state template |

## Quick commands (MacBook)

```bash
cp backend.hcl.example backend.hcl          # edit
cp environments/dev.tfvars.example environments/dev.tfvars
terraform init -backend-config=backend.hcl
terraform plan -var-file=environments/dev.tfvars -out=tfplan
# WAIT FOR WRITTEN APPROVAL
# terraform apply tfplan
```

Operator guide: `docs/ops/aws-1/AWS1_OPERATOR_PROVISIONING_GUIDE.md`