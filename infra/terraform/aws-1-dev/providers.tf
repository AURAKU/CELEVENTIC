provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project             = "celeventic"
      Environment         = var.environment
      Workstream          = "aws-1-dev"
      ManagedBy           = "terraform"
      CostCenter          = "engineering-dev"
      DataClassification  = "non-production"
      Owner               = var.owner_tag
      BudgetCeilingUSD    = tostring(var.monthly_budget_usd)
      LifecycleProtection = "dev-ec2"
    }
  }
}