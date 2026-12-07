# PostgreSQL reliability architecture

**Phase:** GUARDIAN-16  
**Production database today:** SQLite. This document does not change that.

| Control | State |
|---|---|
| Installation, network isolation, authentication, TLS, pooling | PROPOSED |
| Migrations authored for PostgreSQL, not by replaying SQLite SQL | PROPOSED |
| Transaction consistency, slow-query capture, connection and growth monitoring | PROPOSED |
| Logical backup, physical backup, WAL archive, point-in-time recovery | PROPOSED |
| Replication, failover, upgrade, maintenance window | PROPOSED |
| Recovery test and financial reconciliation after a cutover | PROPOSED |
| High availability | NOT CLAIMED. One server is not high availability. |
| Implemented on a running PostgreSQL instance | NO |
| Verified | NO |

PostgreSQL and Redis are not given public listeners in this design.

SQLite migration files are not to be applied to PostgreSQL. The existing production SQLite file stays in place until a separate rehearsal is approved.

CeleWallet already has a separate Prisma schema at `prisma/celewallet-pg/schema.prisma` on both the production baseline and this branch. Generating that client writes into `node_modules` and is forbidden in this worktree because `node_modules` is shared with the CelePalm checkout.
