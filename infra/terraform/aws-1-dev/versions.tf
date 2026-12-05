terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Remote state is configured via partial backend after operator creates the
  # state bucket. See backend.hcl.example — never commit real state or keys.
  # terraform init -backend-config=backend.hcl
}