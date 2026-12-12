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

Redeploy the previous known production build. Leave the live production database in place. The backup taken in step 3 is a reference copy of customer records, not a file to copy back over production. Never restore an older production database automatically, including from a failed-deploy trap. Replacing the live database with that older backup deletes every order, ticket, and payment written after the backup, and it happens only after a separate written owner decision. Do not run `prisma db push` against production to "fix" a rollback.

## Redis

`REDIS_URL` is optional for cache reads. The client uses a lazy connection and does not queue commands while offline. Cache misses fall through to the database.

High-risk rate limits fail closed in production when Redis is absent or the command errors. Standard limits fall back to memory in that process. A deployment that serves login, retrieval, or payment routes needs Redis reachable before traffic, and a rollback does not require deleting Redis keys. Those keys expire on their own.

Confirm readiness with `PING` against the configured host. A `PONG` is not a deployment.

## Recovery bundle

Local commits that are not yet on the remote are in `artifacts/git-recovery/integration-post-hetzner-migration.bundle`. Push that range from the terminal where the GitHub key is loaded. Do not force-push.
