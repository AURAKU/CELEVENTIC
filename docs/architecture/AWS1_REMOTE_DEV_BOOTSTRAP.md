# AWS remote development bootstrap (preparation — no provision)

Owner completes **account registration → MFA → billing alarms → IAM** before any EC2/RDS.

## Intended remote lab (after approval)

1. Dev VPC + single small compute (Amazon Linux) for Cursor remote SSH  
2. PostgreSQL 16 (dev instance) + Redis (dev) — **not** production Hostinger  
3. S3 bucket `celeventic-dev-media-*` (blocked public ACLs)  
4. Env: `DATABASE_URL=postgresql://…`, Redis URL, `ALLOW_DEV_RUNTIME=0` for staging-like  
5. Run: migrate deploy on **empty** PG → seed synthetic acceptance accounts → browser suite  

## Reproducible steps (document only)

```text
# On remote host (after owner provisions)
git clone … feature/celeventic-unified-ecosystem
cp .env.example .env.local   # fill from Secrets Manager — never commit
npx prisma migrate deploy
CELEVENTIC_SYNTHETIC_SEED=1 npx tsx scripts/prepare-synthetic-acceptance-accounts.ts
npm run build && npm run start   # or pm2 / container
```

## Explicit non-actions

- Do not change Hostinger nameservers  
- Do not cancel Hostinger  
- Do not `terraform apply` without written owner approval  
- Do not point production domains at unfinished labs
