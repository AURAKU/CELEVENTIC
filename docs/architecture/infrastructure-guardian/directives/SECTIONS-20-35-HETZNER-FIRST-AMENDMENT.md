# CELEVENTIC INFRASTRUCTURE GUARDIAN

Mandatory Architecture Amendment — Hetzner First, AWS Ready

Effective date: December 7, 2026

This amendment forms part of the original CELEVENTIC INFRASTRUCTURE GUARDIAN Principal Engineering Directive.

All original engineering, security, data protection, testing, GitHub preservation and production activation restrictions remain mandatory unless explicitly superseded below.

## 20. OWNER-APPROVED INFRASTRUCTURE STRATEGY

The project owner has revised the infrastructure strategy.

Celeventic will adopt Hetzner as its next primary infrastructure provider instead of immediately migrating to AWS.

The strategic objectives are:

* Minimize infrastructure expenditure during product development and early commercial growth.
* Complete the entire Celeventic unified ecosystem.
* Establish sustainable revenue and profitability.
* Maintain professional engineering and operational standards.
* Avoid unnecessary infrastructure vendor lock-in.
* Preserve the ability to migrate to AWS or adopt hybrid infrastructure when commercially and technically justified.

AWS is deferred, not permanently abandoned.

Do not delete existing AWS architecture documents, Terraform configurations, research, engineering work or migration preparation.

Mark AWS-specific provisioning as DEFERRED.

Do not provision Hetzner, AWS or other paid cloud resources during this implementation phase.

## 21. GUARDIAN-13 — CLOUD-INDEPENDENT INFRASTRUCTURE ARCHITECTURE

Infrastructure Guardian must not be tightly coupled to any individual cloud provider.

Design a modular provider architecture supporting:

* Hostinger VPS.
* Hetzner Cloud.
* Hetzner dedicated infrastructure where justified.
* AWS.
* S3-compatible object storage providers.
* External encrypted backup providers.
* Local development environments.
* Future hybrid infrastructure.

Establish provider-independent contracts for:

* Infrastructure identity.
* Environment identification.
* Server inventory.
* Resource measurements.
* Storage health.
* Backup destinations.
* Deployment execution.
* Release management.
* Network health.
* Database operations.
* Object storage.
* Alert delivery.
* Incident management.
* Recovery operations.

Separate core infrastructure logic from provider-specific implementations.

Implement only the adapters that can be genuinely tested within the authorized environment.

Unconfigured providers must report NOT_CONFIGURED.

Do not fabricate cloud connectivity, infrastructure inventory or operational metrics.

## 22. GUARDIAN-14 — HETZNER INFRASTRUCTURE ARCHITECTURE

Design the future Hetzner infrastructure with isolated environments:

* CELEVENTIC-DEV.
* CELEVENTIC-STAGING.
* CELEVENTIC-PRODUCTION.
* CELEVENTIC-RECOVERY.
* CELEVENTIC-RND, when justified.

Evaluate and document:

* Shared versus dedicated vCPU instances.
* x86-64 versus ARM64 compatibility.
* CPU and memory requirements.
* NVMe storage requirements.
* Private networking.
* Cloud firewalls.
* Public IPv4 and IPv6 requirements.
* Load balancing.
* Server backups and snapshots.
* Additional storage volumes.
* Object storage.
* Regional availability.
* Network latency from Ghana.
* Infrastructure availability.
* Data protection requirements.
* Operational responsibilities.
* Infrastructure costs.

Do not assume every Hetzner feature is available in every location.

Do not assume server snapshots alone constitute complete application or database backups.

Do not hardcode unverified server prices, locations, instance types or service availability.

Prepare a Hetzner infrastructure selection checklist requiring owner approval before provisioning.

## 23. GUARDIAN-15 — REMOTE DEVELOPMENT ENVIRONMENT

Prepare a secure remote development architecture suitable for the complete Celeventic ecosystem.

The existing MacBook Air M1 has limited memory and available local storage.

The future remote development environment should support:

* Cursor Remote SSH.
* GitHub integration.
* Node.js.
* TypeScript.
* Next.js.
* Prisma.
* PostgreSQL.
* Redis.
* Docker.
* Background workers.
* Automated acceptance testing.
* Browser end-to-end testing.
* Native mobile development tooling where supported.
* Controlled AI and biometric research environments.

Requirements:

* Dedicated non-root development user.
* SSH key authentication.
* Restricted administrative privileges.
* Secure firewall configuration.
* Environment-specific credentials.
* No production customer data.
* Synthetic development datasets.
* Separate development database.
* Resource monitoring.
* Controlled dependency installation.
* Reproducible environment bootstrap.
* Documented environment recovery.

Do not transfer Cursor’s internal databases to the remote server.

Do not download large datasets or AI models to the MacBook.

Do not assume a Linux development server can perform native iOS compilation.

Document the separate macOS or approved cloud build requirements for iOS.

Prepare scripts and documentation only until the Hetzner server is provisioned and explicitly authorized.

## 24. GUARDIAN-16 — POSTGRESQL INFRASTRUCTURE RELIABILITY

Hetzner-based PostgreSQL operations may require self-managed database administration or a separately selected managed database provider.

Design and prepare operational controls for:

* Database installation.
* Database network isolation.
* Authentication.
* TLS.
* Connection pooling.
* Database migrations.
* Transaction consistency.
* Query performance.
* Slow query monitoring.
* Connection utilization.
* Database growth.
* Backup scheduling.
* Logical backups.
* Physical backups.
* WAL archiving.
* Point-in-time recovery.
* Replication.
* Failover.
* Recovery testing.
* Database upgrades.
* Maintenance windows.
* Financial reconciliation.

Preserve the existing SQLite production environment until the PostgreSQL migration has been separately rehearsed and approved.

Do not run SQLite migration files directly against PostgreSQL.

Do not expose PostgreSQL or Redis publicly.

Do not claim high availability from a single database server.

Clearly distinguish proposed capabilities from implemented and verified capabilities.

## 25. GUARDIAN-17 — CONTAINERIZED RELEASE MANAGEMENT

Prepare a portable container-based release architecture.

Evaluate and design:

* Docker images.
* Docker Compose for appropriate initial environments.
* Immutable release artifacts.
* Environment-specific configuration.
* Container health checks.
* Graceful application shutdown.
* Background worker isolation.
* Resource limits.
* Persistent database storage.
* Persistent customer media storage.
* Container image vulnerability scanning.
* Dependency scanning.
* Container registry integration.
* Release promotion between environments.
* Application rollback.
* Database compatibility during rollback.
* Deployment audit history.

Do not introduce Kubernetes merely for architectural prestige.

Select infrastructure complexity according to demonstrated operational requirements.

Preserve compatibility with the current Hostinger PM2 deployment until its replacement has been tested and approved.

## 26. GUARDIAN-18 — PROVIDER-INDEPENDENT OBJECT STORAGE AND OFFSITE BACKUPS

Supersede the AWS-only emphasis in GUARDIAN-09.

Prepare a portable encrypted offsite backup architecture supporting evaluation of:

* Hetzner Object Storage.
* AWS S3.
* Cloudflare R2.
* Backblaze B2.
* Other suitable S3-compatible providers.

Evaluate actual provider compatibility, including:

* API support.
* Encryption capabilities.
* Versioning.
* Object locking or immutability.
* Lifecycle policies.
* Multipart uploads.
* Access controls.
* Credential restrictions.
* Data residency.
* Recovery performance.
* Storage charges.
* Request charges.
* Retrieval charges.
* Network egress charges.

Do not assume every S3-compatible provider implements every AWS S3 capability.

Separate primary application object storage from independent disaster recovery storage.

Support client-side backup encryption where appropriate.

Protect recovery keys independently from the infrastructure being backed up.

Maintain a documented 3-2-1 backup strategy where feasible.

A backup stored exclusively on the same server or within the same failure domain must not be classified as independent disaster recovery protection.

Do not upload production data or create paid storage resources.

## 27. GUARDIAN-19 — EDGE NETWORK AND APPLICATION PROTECTION

Evaluate a provider-independent edge architecture.

Cloudflare may be considered for:

* DNS.
* CDN.
* DDoS mitigation.
* Web application firewall.
* Rate limiting.
* Bot protection.
* TLS management.
* Cache management.
* Origin protection.

Do not change live DNS records.

Do not change existing SSL certificates.

Do not enable caching for authenticated, financial, biometric or private customer endpoints.

Design explicit cache policies for:

* Public landing pages.
* Public CeleYou profiles.
* Public event pages.
* Static assets.
* Authenticated dashboards.
* Ticketing operations.
* QR admission.
* Payment endpoints.
* Private messaging.
* Customer media.
* Biometric verification.

Protect the origin infrastructure against unauthorized bypass where feasible.

Preserve payment webhook authenticity and application-level authorization.

Document all provider limitations and required subscription tiers before recommending activation.

## 28. GUARDIAN-20 — COMPLETE ECOSYSTEM INFRASTRUCTURE READINESS

Infrastructure Guardian must account for the operational requirements of the entire Celeventic ecosystem:

* Celeventic EventOS.
* Invitation Studio.
* Ticketing Studio.
* CeleTickets.
* CeleYou.
* CeleYou Connect.
* CeleID.
* CeleMe.
* CeleFind.
* CelePalm.
* CelePocket.
* CeleWallet.
* CelePay.
* CeleBusiness.
* CeleMarket.
* CeleRewards.
* Vendor Marketplace.
* Template Marketplace.
* Memory Vault.
* Native iOS application.
* Native Android application.
* Shared APIs and infrastructure services.

For each product, document:

* Infrastructure dependencies.
* Database requirements.
* Storage requirements.
* Background processing requirements.
* Network requirements.
* Security classification.
* Backup requirements.
* Recovery requirements.
* Monitoring requirements.
* Scaling requirements.
* External provider dependencies.
* Production acceptance requirements.
* Regulatory or research dependencies.
* Current implementation status.

Do not implement unrelated unfinished product features inside the Infrastructure Guardian branch.

Create a cross-product infrastructure dependency register to ensure no product is omitted from future infrastructure planning.

## 29. GUARDIAN-21 — HOSTINGER TO HETZNER MIGRATION

Supersede the immediate Hostinger-to-AWS migration direction in GUARDIAN-10.

Prepare a controlled migration sequence:

1. Protect the existing Hostinger production environment.
2. Verify independent backups and recovery procedures.
3. Establish Hetzner development infrastructure.
4. Establish secure remote development.
5. Complete ecosystem implementation and acceptance.
6. Rehearse SQLite-to-PostgreSQL migration.
7. Establish isolated staging.
8. Rehearse customer media migration.
9. Verify database and application compatibility.
10. Establish production infrastructure.
11. Perform controlled migration rehearsals.
12. Establish transaction reconciliation procedures.
13. Prepare final migration and write-quiescence strategy.
14. Obtain explicit owner approval.
15. Execute controlled production migration.
16. Verify application and customer-facing functionality.
17. Monitor production stability.
18. Preserve Hostinger as a temporary recovery environment under an approved rollback strategy.
19. Decommission legacy infrastructure only after explicit approval.

Preserve:

* Existing customer accounts.
* Password hashes and authentication compatibility.
* Public profile URLs.
* Invitation links.
* Ticket identifiers.
* QR codes.
* NFC card identifiers.
* Customer media.
* Payment records.
* Wallet and ledger records.
* Subscriptions.
* Vendor records.
* SEO continuity.
* Existing domains.
* Customer privacy controls.

Do not allow independent writable production databases to diverge during migration.

Document recovery procedures for transactions received after production cutover.

Do not promise zero downtime or zero data loss without demonstrated evidence.

## 30. GUARDIAN-22 — INFRASTRUCTURE COST INTELLIGENCE

Design a cost-awareness module for infrastructure planning.

Track or prepare contracts for:

* Server expenditure.
* Storage expenditure.
* Backup expenditure.
* Network expenditure.
* Database expenditure.
* Email expenditure.
* SMS expenditure.
* Video and voice infrastructure expenditure.
* AI processing expenditure.
* Third-party service expenditure.
* Infrastructure cost per active customer.
* Infrastructure cost per transaction.
* Infrastructure cost per event.
* Infrastructure cost relative to revenue.

Distinguish actual measured expenditure from estimates.

Do not invent revenue, customer counts or infrastructure costs.

Support configurable budget thresholds and capacity recommendations.

Do not automatically purchase, resize or provision infrastructure.

## 31. GUARDIAN-23 — FUTURE AWS AND HYBRID MIGRATION READINESS

Preserve the existing AWS engineering work.

Maintain compatibility with future adoption of:

* Amazon EC2.
* ECS and Fargate.
* RDS PostgreSQL.
* ElastiCache.
* S3.
* CloudFront.
* AWS WAF.
* Secrets Manager.
* KMS.
* CloudWatch.
* Managed backup services.

Design migration readiness around portable interfaces, PostgreSQL compatibility, containerized releases, documented data contracts and tested recovery procedures.

Do not make future AWS adoption a mandatory dependency of current product completion.

Do not migrate to AWS solely because the company becomes profitable.

Future migration must be justified by measurable requirements involving scale, reliability, compliance, international expansion, specialized computing or operational efficiency.

## 32. GUARDIAN-24 — EXPANDED ADMIN INFRASTRUCTURE CONSOLE

Expand GUARDIAN-12 to include architecture and API contracts for:

* Multi-provider infrastructure overview.
* Environment health.
* Server inventory.
* Database health.
* Container health.
* Background worker health.
* Queue health.
* Storage utilization.
* Backup verification.
* Recovery readiness.
* Deployment history.
* Security incidents.
* TLS health.
* Infrastructure expenditure.
* Capacity planning.
* Product infrastructure dependencies.
* Migration readiness.
* Provider connectivity.

Apply strict role-based access control.

Separate infrastructure viewing permissions from operational approval permissions.

All record lists must support pagination or lazy loading.

Do not expose unrestricted shell execution.

Do not expose secrets, raw customer databases or private backup downloads.

Do not fabricate dashboards or infrastructure statistics.

This remains architecture and API contract design only unless separately authorized.

## 33. COMPLETION AND TRACEABILITY GOVERNANCE

Maintain a permanent Infrastructure Guardian requirements traceability matrix.

Every requirement must have:

* Unique requirement identifier.
* Parent Guardian phase.
* Description.
* Dependencies.
* Implementation status.
* Source file references.
* Test references.
* Acceptance criteria.
* Evidence references.
* Outstanding blockers.
* Next required action.

Use the original status classifications:

* VERIFIED.
* IMPLEMENTED.
* DESIGNED.
* PARTIAL.
* BLOCKED.
* NOT_STARTED.

Additionally, track DEFERRED as a scheduling disposition, not as a substitute for engineering completion status.

No requirement may disappear from the register because it is difficult, expensive or dependent on future infrastructure.

No requirement may be marked complete merely because documentation exists.

Distinguish implementation completion, engineering verification, production acceptance and commercial readiness.

## 34. ADDITIONAL REQUIRED DOCUMENTATION

Extend the original Infrastructure Guardian documentation directory with:

* CLOUD_INDEPENDENT_PROVIDER_ARCHITECTURE.md
* HETZNER_INFRASTRUCTURE_ARCHITECTURE.md
* HETZNER_SERVER_SELECTION_CHECKLIST.md
* REMOTE_DEVELOPMENT_BOOTSTRAP.md
* POSTGRESQL_RELIABILITY_ARCHITECTURE.md
* CONTAINERIZED_RELEASE_ARCHITECTURE.md
* OBJECT_STORAGE_AND_OFFSITE_BACKUP_STRATEGY.md
* EDGE_NETWORK_SECURITY_ARCHITECTURE.md
* ECOSYSTEM_INFRASTRUCTURE_DEPENDENCY_REGISTER.md
* HOSTINGER_TO_HETZNER_MIGRATION_RUNBOOK.md
* INFRASTRUCTURE_COST_INTELLIGENCE.md
* AWS_AND_HYBRID_MIGRATION_READINESS.md
* GUARDIAN_REQUIREMENTS_TRACEABILITY_MATRIX.md

Update the original master architecture, acceptance manifest, progress register and production activation checklist to reflect the revised infrastructure strategy.

Avoid duplicated or contradictory documentation.

## 35. FINAL EXECUTION AUTHORIZATION

Execute the original authorized local Infrastructure Guardian foundation with this amendment.

Prioritize:

* GUARDIAN-00 through GUARDIAN-08.
* Security and operational controls.
* Lightweight automated acceptance tests.
* Provider-independent interfaces.
* Hetzner architecture preparation.
* Requirements traceability.
* GitHub preservation.

Implement the additional phases only within the authorized local scope. Infrastructure-dependent capabilities must remain architecture-only, NOT_CONFIGURED, BLOCKED or otherwise accurately classified until their prerequisites exist.

Before changing branches, verify the current workspace and preserve all existing work.

Use an isolated worktree or another safe isolation strategy if switching branches would interfere with active ecosystem development.

Do not overwrite the current ecosystem branch.

Do not merge into main.

Do not deploy to Hostinger.

Do not provision Hetzner.

Do not provision AWS.

Do not modify production databases.

Do not enable unfinished features.

Do not purchase infrastructure.

Do not introduce unrelated product changes.

Commit and push only reviewed Infrastructure Guardian engineering work to the dedicated infrastructure branch.

Return the complete engineering report, including actual tests, unresolved risks, exact Git commit, remote verification, storage impact and next controlled execution step.

Stop before infrastructure provisioning or production activation and await explicit owner approval.
