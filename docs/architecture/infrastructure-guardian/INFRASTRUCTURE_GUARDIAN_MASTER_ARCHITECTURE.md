# Infrastructure Guardian master architecture

**Branch:** `fix/infrastructure-guardian`  
**Base:** `6bd4b8aa`  
**Production baseline that must remain deployable without the ecosystem train:** `998b8415`  
**Strategy:** Hetzner first. AWS provisioning deferred. Provider-independent core.

Authoritative text:

- Sections 1–19: not supplied. See `directives/SECTIONS-01-19-NOT-SUPPLIED.md`.
- Sections 20–35: `directives/SECTIONS-20-35-HETZNER-FIRST-AMENDMENT.md`.

Executable behavior lives in `src/lib/infrastructure-guardian/` and in the two deploy scripts. Remote clouds report `NOT_CONFIGURED`. The deploy failure path does not copy an older SQLite database over the live file.

Production acceptance and commercial readiness are not claimed. The traceability register is `src/lib/infrastructure-guardian/requirements-register.ts`.

`feature/celepalm-rnd` and `feature/celeventic-unified-ecosystem` are not this branch and are not merged.
