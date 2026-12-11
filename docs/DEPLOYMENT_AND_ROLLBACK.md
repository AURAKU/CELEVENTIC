# Deployment and rollback

No deployment is authorized.

## Before any future release

1. The owner approves the commit range in writing.
2. Local commits are on GitHub or the verified bundle is in the owner's hands.
3. A database backup is taken and a restore is rehearsed on a copy.
4. Migrations are reviewed. No reset of production data.
5. Feature flags for live money and CelePalm matching stay off unless that release explicitly opens one gate.
6. Ports 3000 and 3001 are production and dev listeners. Do not stop them as part of an integration-preview restart.

## Rollback

Redeploy the previous known production build. Restore the database only from the backup taken in step 3, and only if a migration in the release is not backward compatible. Do not run `prisma db push` against production to "fix" a rollback.

## This shell

`git fetch` to `git@github.com:AURAKU/CELEVENTIC.git` fails with `Permission denied (publickey)`. Do not generate a new key here. The founder terminal is the push path.

Current recovery artifact: `artifacts/git-recovery/integration-post-hetzner-migration.bundle` through `f16ad02c`.
