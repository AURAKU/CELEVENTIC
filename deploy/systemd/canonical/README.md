# Canonical Celeventic systemd drop-ins

Lexical last-wins: `zzz-active-release.conf` and `zzz-active-release-worker.conf` sort after every `zz-*` name.

Helper: `scripts/systemd-dropin-precedence.py`  
Tests: `scripts/__tests__/systemd-dropin-precedence.test.py`

Templates in this directory use `__RELEASE_RUNTIME_WD__`. Substitute the verified overlay path **before** install. Do not install templates verbatim.

Live production on this host (2026-12-26) uses overlay:

`/home/celeadmin/apps/celeventic-production-runtime-ynOItd0kNsKGxdIM3g4j6/verified-20261225T115200Z/runtime-integration-c8a751845cf9-ynOItd0kNsKGxdIM3g4j6`

Environment files (last-wins): production `.env`, then `gate-a-runtime.env` (web only), `gate-b-runtime.env`, `payment-runtime.env`.

`network.conf` stays; drop-ins that set `WorkingDirectory`/`ExecStart` are archived out of the live directory.

No production install from CI. This tree is source of truth for operators.
