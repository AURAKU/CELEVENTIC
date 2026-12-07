# AWS and hybrid migration readiness

**Phase:** GUARDIAN-23  
**Provisioning disposition:** DEFERRED  
**Engineering status:** DESIGNED. Deferral is not completion.

Existing AWS documents, the pre-provisioning gate, and `infrastructure/terraform/aws-1-dev/` stay in the tree. They were not deleted. `terraform apply` was not run.

Future AWS or hybrid use can adopt EC2, ECS or Fargate, RDS PostgreSQL, ElastiCache, S3, CloudFront, WAF, Secrets Manager, KMS, CloudWatch, and managed backups only through the same portable contracts: provider interfaces, PostgreSQL-compatible data, container images, documented data contracts, and a tested restore.

AWS is not required to finish the product. Profitability alone is not a migration reason. A later move needs a measured requirement: scale, reliability, compliance, international expansion, specialized computing, or operational efficiency.

The Hostinger-to-Hetzner runbook is the active migration document. The older Hostinger-to-AWS checklist remains historical preparation.
