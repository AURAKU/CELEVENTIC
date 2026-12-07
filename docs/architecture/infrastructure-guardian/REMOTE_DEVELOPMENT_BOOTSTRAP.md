# Remote development bootstrap

**Phase:** GUARDIAN-15  
**Execution:** documentation and `scripts/infrastructure-guardian/remote-dev-status.sh` only.

The script prints `NOT_PROVISIONED` and does not SSH, install packages, or call a Hetzner API. Setting `CELEVENTIC_REMOTE_DEV_AUTHORIZED=1` still refuses provisioning.

## Intended server shape, after a signed selection checklist

- Dedicated non-root user for development.
- SSH keys. Password login disabled after the key is confirmed.
- Sudo limited to named commands, not a standing root shell for daily work.
- Firewall default deny, with SSH and the application ports that the environment actually uses.
- Environment-specific credentials. No production `.env`.
- Synthetic databases only. No copy of the Hostinger customer database.
- PostgreSQL and Redis bound to localhost or a private network.
- Resource monitoring before dependency installation.
- Bootstrap is a reviewed script in git, run only after authorization.
- Recovery of the development environment is a re-bootstrap from git plus synthetic seed, not a restore of production.

## Explicit exclusions

- Do not copy Cursor internal databases to the server.
- Do not download large models or datasets to the MacBook.
- A Linux development server cannot produce a native iOS build. iOS builds stay on macOS or on an approved cloud build service, documented separately when one is chosen.
- Browser end-to-end tests and full Next.js builds are `BLOCKED_LOCAL_RESOURCES` on this Mac (about 3.9 GiB free on 7 December 2026) and belong on the development server.
