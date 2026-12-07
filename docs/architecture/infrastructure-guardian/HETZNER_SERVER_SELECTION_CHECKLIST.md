# Hetzner server selection checklist

**Approval:** NOT APPROVED  
**Do not provision from this checklist.**

The owner completes every row from Hetzner's current console or a written quote. Blank cells stay blank. Do not fill them from memory.

| Check | Owner entry | Verified on |
|---|---|---|
| Account exists and billing alerts are on | | |
| Location chosen after a latency sample from Ghana | | |
| Feature used is listed as available in that location | | |
| Shared or dedicated vCPU, with the current name | | |
| Architecture (x86-64 or ARM64) and Node binary match | | |
| vCPU and memory | | |
| NVMe size and a separate media volume if needed | | |
| Private network and firewall draft (database and Redis closed) | | |
| IPv4 and IPv6 need | | |
| Snapshot policy, recorded as a host snapshot and not a database backup | | |
| Object storage region, if any, and whether it is the DR copy | | |
| Monthly server, storage, traffic, and backup quote with currency and date | | |
| Who administers the OS, PostgreSQL, backups, and restores | | |
| Development server only for the first purchase | | |

Approval signature and date:

`OWNER APPROVAL: ________________________  DATE: ______________`

Until that line is signed, `scripts/infrastructure-guardian/remote-dev-status.sh` reports `NOT_PROVISIONED`.
