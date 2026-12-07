# Hetzner infrastructure architecture

**Phase:** GUARDIAN-14  
**Provisioning:** NOT_STARTED. No server, volume, or object store was created.

Planned isolated environments, each with its own credentials and data:

| Environment | Purpose |
|---|---|
| CELEVENTIC-DEV | Complete the unified ecosystem on synthetic data |
| CELEVENTIC-STAGING | Test releases before production |
| CELEVENTIC-PRODUCTION | Future commercial operations |
| CELEVENTIC-RECOVERY | Recovery drills and a standby that is not a second writable production database |
| CELEVENTIC-RND | Only when a research workload is justified |

## Evaluation items

Each item below is **UNVERIFIED** against current Hetzner location pages. Do not treat this list as availability or a price.

- Shared versus dedicated vCPU.
- x86-64 versus ARM64. The MacBook Air M1 is ARM64. Production Node code must be checked on the chosen architecture before a cutover. Native iOS compilation is not a Linux server capability.
- CPU, memory, and NVMe sized from a measured development workload, not from a guess.
- Private networking and cloud firewalls. PostgreSQL and Redis are not public.
- Public IPv4 and IPv6 only where a service must be reached.
- Load balancing only after one server is shown to be insufficient. A single database server is not high availability.
- Server snapshots are not application or database backups.
- Additional volumes for customer media, separate from the database volume.
- Object storage as a candidate primary media store, still separate from disaster-recovery storage.
- Region choice after measuring latency from Ghana. That measurement has not been made.
- Data protection duties remain with Celeventic for a self-managed database.
- Cost recorded only from an actual invoice or a quoted figure the owner attaches. No figure is entered here.

Account registration without a purchase is compatible with this phase. Purchasing is not.
