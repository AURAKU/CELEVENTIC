# Phase 10.2G — Remote Execution Plan (on AWS-1)

**Status:** Ready after AWS-1 provision + bootstrap verification  
**Do not** restart Phase 10.2A–F implementation.  
**Preserve** all evidence under `docs/acceptance-evidence/phase10_2/`.

## Prerequisites

1. Terraform apply approved and completed.  
2. `scripts/aws-1/bootstrap-dev-server.sh` succeeded.  
3. Repo on `feature/celeventic-unified-ecosystem` with commits `8c7fe139`, `e23a7759`, `4ad22230`, `96b1cfcd` present.  
4. `.env.local` contains **DEV-ONLY** values (`CELEWALLET_DATABASE_URL`, `REDIS_URL`, sandbox flags).  
5. `npm ci` completed from lockfile.  
6. `bash scripts/aws-1/verify-dev-environment.sh` exit 0.  
7. ≥30 GiB free on the instance.

## Execution order (AWS Dev Server)

```bash
cd ~/CELEVENTIC
bash scripts/aws-1/phase10_2g-remote-execute.sh
```

This runs the gated pack:

1. Typecheck  
2. ESLint  
3. Redis fail-closed tests  
4. Ecosystem foundations  
5. CeleWallet PG16 ×30  
6. GHS 100 sandbox demo  
7. Profile audit Playwright (needs server URL)  
8. CeleWallet browser acceptance  

## Manual SPA login verification

```bash
# Terminal A
ALLOW_DEV_RUNTIME=1 NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET=true \
  NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000 NEXTAUTH_URL=http://127.0.0.1:3000 \
  npm run dev -- -p 3000 -H 127.0.0.1

# Then Playwright or SSM port-forward + browser: confirm hard navigation after credentials
```

Confirm `window.location.assign` path (already in code) leaves `/auth/login` successfully.

## Accessibility / browser matrix

Capture screenshots 320–1280 where feasible; dock targets ≥48px already patched — verify visually.

## After success

- Append new logs/screenshots under `docs/acceptance-evidence/phase10_2/` with dated filenames.  
- Commit evidence on the feature branch.  
- **Do not** merge to main or deploy Hostinger.  
- Record residual failures honestly (PENDING / BLOCKED).

## Forbidden

- Copying Hostinger `production.db`  
- Enabling live financial flags  
- Phase 10.3 implementation  
- Deleting prior acceptance artifacts  
