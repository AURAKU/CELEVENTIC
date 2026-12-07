# Containerized release architecture

**Phase:** GUARDIAN-17  
**Kubernetes:** not introduced.  
**Docker build:** not run. Classification: `BLOCKED_LOCAL_RESOURCES`.

The production process model remains Hostinger PM2 (`ecosystem.config.js`, fork mode, one web instance while SQLite is the database) until a container path is tested and approved.

## Design, not an image

- Immutable image identified by the git commit.
- Compose is sufficient for the first development and staging hosts.
- Configuration comes from the environment, not from baked secrets.
- Health check hits the existing application health route.
- The web process and the video worker are separate processes with separate limits.
- The database file and customer media are named volumes, not anonymous container layers.
- Application rollback and database rollback are separate decisions. A rolled-back build must tolerate the schema that is actually on disk, or the database change must itself have been backward compatible.
- Image scan and dependency scan run on the development server, where disk and CPU are available.
- A registry is chosen when the first image exists. No registry was created.

`scripts/deploy-production-sqlite.sh` and `scripts/deploy-vps.sh` still target PM2. Their failure path may restore a previous `.next` build. It does not copy an older SQLite file over the live database.
