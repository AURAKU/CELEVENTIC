variable "aws_region" {
  type        = string
  description = "AWS region for the development environment (eu-west-1 | eu-west-2 | af-south-1)."

  validation {
    condition     = contains(["eu-west-1", "eu-west-2", "af-south-1"], var.aws_region)
    error_message = "aws_region must be one of: eu-west-1, eu-west-2, af-south-1."
  }
}

variable "environment" {
  type        = string
  description = "Environment name — must remain non-production."
  default     = "dev"

  validation {
    condition     = var.environment == "dev"
    error_message = "This stack is restricted to environment = \"dev\"."
  }
}

variable "project_name" {
  type        = string
  description = "Short project prefix for resource names."
  default     = "celeventic"
}

variable "owner_tag" {
  type        = string
  description = "Human owner tag (email or handle) — not a secret."
  default     = "principal-engineer"
}

variable "monthly_budget_usd" {
  type        = number
  description = "Planning budget ceiling in USD for AWS Budgets alerts. Spending still requires operator approval."
  default     = 200
}

variable "enable_budget_email_alerts" {
  type        = bool
  description = "When true, attach 50/80/100% budget email notifications (requires budget_alert_email)."
  default     = false
}

variable "budget_alert_email" {
  type        = string
  description = "Email for budget notifications. Set via local tfvars only — do not commit if undesired."
  default     = ""
}

variable "instance_type" {
  type        = string
  description = "EC2 instance type delivering ~4 vCPU / 16 GB RAM (x86_64)."
  default     = "t3.xlarge"
}

variable "root_volume_gb" {
  type        = number
  description = "Encrypted gp3 root volume size in GiB."
  default     = 200

  validation {
    condition     = var.root_volume_gb >= 150 && var.root_volume_gb <= 500
    error_message = "root_volume_gb should be between 150 and 500 for AWS-1."
  }
}

variable "vpc_cidr" {
  type        = string
  description = "VPC CIDR — isolated from staging/prod."
  default     = "10.61.0.0/16"
}

variable "public_subnet_cidr" {
  type        = string
  description = "Public subnet for the bastion-less SSM-managed instance (egress via IGW)."
  default     = "10.61.0.0/24"
}

variable "private_subnet_cidr" {
  type        = string
  description = "Private subnet reserved for future private services (no public IPs)."
  default     = "10.61.10.0/24"
}

variable "allowed_ssh_cidr" {
  type        = string
  description = "Optional operator IP CIDR for SSH (port 22). Leave empty to disable SSH and use SSM only (recommended)."
  default     = ""
}

variable "enable_ssh" {
  type        = bool
  description = "If true and allowed_ssh_cidr is set, open TCP/22 from that CIDR. Prefer SSM Session Manager."
  default     = false
}

variable "schedule_stop_cron" {
  type        = string
  description = "EventBridge schedule (UTC) to stop the instance — default weeknights 20:00 UTC."
  default     = "cron(0 20 ? * MON-FRI *)"
}

variable "schedule_start_cron" {
  type        = string
  description = "EventBridge schedule (UTC) to start the instance — default weekdays 07:00 UTC."
  default     = "cron(0 7 ? * MON-FRI *)"
}

variable "enable_schedules" {
  type        = bool
  description = "Enable automatic stop/start schedules to control cost."
  default     = true
}

variable "ubuntu_ami_name_filter" {
  type        = string
  description = "AMI name filter for Ubuntu 24.04 LTS amd64."
  default     = "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"
}

variable "github_repo_hint" {
  type        = string
  description = "Non-secret documentation hint for the private GitHub repo (not used by Terraform)."
  default     = "PRIVATE_CELEVENTIC_REPO"
}