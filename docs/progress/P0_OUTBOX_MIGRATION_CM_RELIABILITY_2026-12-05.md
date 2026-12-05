# P0 outbox / migration / CeleMe reliability — 2026-12-05

**HEAD prior:** `c2c9343e` (reported `afe2c40c` is ancestor)  
**Root cause (local):** `prisma migrate deploy` fails with P3005 on non-empty SQLite → additive SQL applied manually → intermittent missing `ecosystem_outbox_events` when pointing at wrong/empty `file:./dev.db` vs `prisma/dev.db`. Outbox DDL exists in `20261204180000_ecosystem_phase1_foundations`.

## Fixes

| Item | Resolution |
|---|---|
| Missing outbox | `scripts/ensure-local-outbox-table.ts` + verified present on `prisma/dev.db` |
| Migration integrity | `scripts/verify-sqlite-migration-integrity.ts` (isolated temp DB) PASS |
| Silent outbox catch | Replaced with observable attempts + `realtimeDurable` on send |
| Group isRead | `celeme_thread_read_states` per-member cursors |
| Media auth | `assertAttachmentAccess` + media route uses it (removed-member denied) |
| Voice playback | `VoiceAttachmentPlayer` decodes real PCM for waveform |

## Distinction

Implemented + locally tested. **Not** browser-accepted. **Not** deployed. CP/COM/TIX prior work preserved.
