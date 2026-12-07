# Cloud-independent provider architecture

**Phase:** GUARDIAN-13  
**Status:** local adapters implemented. Remote providers `NOT_CONFIGURED`.

Core decisions live in `src/lib/infrastructure-guardian/providers.ts`. A provider adapter reports one of `MEASURED`, `NOT_CONFIGURED`, `UNSUPPORTED`, or `ERROR`. Describing the registry does not contact a network.

| Provider id | This phase |
|---|---|
| `local-host` | Measures only through an injected or real local probe |
| `local-sqlite` | Read-only SQLite facts for an explicit path |
| `hostinger-vps` | `NOT_CONFIGURED` |
| `hetzner-cloud` | `NOT_CONFIGURED` |
| `hetzner-dedicated` | `NOT_CONFIGURED` |
| `aws` | `NOT_CONFIGURED`. Provisioning disposition: DEFERRED |
| `s3-compatible-object-storage` | `NOT_CONFIGURED` |
| `external-encrypted-backup` | `NOT_CONFIGURED` |
| `cloudflare-edge` | `NOT_CONFIGURED` |

Capabilities covered by the contract: identity, environment, server inventory, resource measurements, storage health, backup destinations, deployment execution, release management, network health, database operations, object storage, alert delivery, incident management, recovery operations.

No inventory, latency, or price is invented for an unconfigured provider.
