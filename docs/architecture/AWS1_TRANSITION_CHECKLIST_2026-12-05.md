# AWS-1 transition checklist (preparation only)

**No provisioning in this document.** Owner registers the AWS account separately. Hostinger remains live until independently verified cutover.

## Projects

| Project | Objective | Cursor scope now |
|---|---|---|
| Celeventic Cloud | Hostinger → AWS | Review Terraform, env split, migrate rehearsal plan |
| Celeventic Engineering | Product acceptance | DB integrity, outbox, COM/TIX/CM/CP |
| Celeventic Mobile | iOS/Android | Lightweight MOB-1 contracts — no heavy SDK install on full disk |

## Pre-provision checklist

- [ ] AWS account registration (owner) — MFA, billing alerts, org structure  
- [ ] Region decision (see `AWS1_REGIONAL_COST_COMPARISON.md`)  
- [ ] Separate **dev / staging / prod** accounts or at least isolated VPCs  
- [ ] Secrets Manager layout (DATABASE_URL, NEXTAUTH_SECRET, payment keys)  
- [ ] PostgreSQL 16 + Redis plans (no live money until Phase 10.3 / REG)  
- [ ] S3 media bucket + CloudFront (preserve public media URL strategy)  
- [ ] App + worker container images; health checks; rollback  
- [ ] Domain/TLS continuity — **do not** change Hostinger nameservers yet  
- [ ] Migration rehearsal preserving: identities, auth, public URLs, QR/NFC, invitations, tickets, CeleYou, vendors, subscriptions, financials, media  

## Existing artifacts

- `AWS1_INFRASTRUCTURE_SECURITY_ASSESSMENT.md`  
- `AWS1_EXECUTION_REPORT.md`  
- `AWS1_MOB1_PREPARATION_DELIVERABLES.md`  
- Terraform trees under infra (validate only — **no apply**)

## Cutover rule

Hostinger production stays until: PG migrate rehearsal PASS + staging acceptance + owner cutover approval.
