# Pre-AWS stabilization — 2026-12-05

**Baseline:** `47689588`  
**This tip:** (git after push)  
**Intent:** Close product gaps + handover docs; **pause major feature expansion** (COM-4 / TIX-5 / CP-5 / CM-4 remain gated).

## Closed gaps

| Gap | Resolution |
|---|---|
| Saved products / wishlist | `commerce_saved_products` + collections; `/shop/saved`; save on PDP; isolation tests PASS |
| Product media editing | Reused `ImageUploadCropper` (crop/aspect/progress); reorder + primary via media API |
| CeleMe lightweight verify | `cm-group-read-and-media` + outbox suite PASS |
| TIX review | `tix1-4-acceptance` PASS (holds, QR preserved, studio routes) |
| CP calendar | Prior CP-4 + suite PASS; externals DISCONNECTED |

## Handover artifacts

- `docs/architecture/AWS1_REMOTE_DEV_BOOTSTRAP.md` (Ubuntu/Node/PG/Redis/Playwright)  
- `docs/architecture/POSTGRES_MIGRATION_REHEARSAL_PREP.md`  
- `docs/acceptance/ECOSYSTEM_ACCEPTANCE_MANIFEST.md`  
- `docs/architecture/MOB1_IMPLEMENTATION_SEQUENCE.md`  

## Still outstanding

- Authenticated browser acceptance (needs AWS disk)  
- PostgreSQL rehearsal execution  
- AWS provisioning (owner)  
- Native Expo scaffold on cloud CI  
- COM-4 / TIX-5 / CP-5 / CM-4 / Phase 10.3  

## Legend

Implemented ≠ Tested ≠ Accepted ≠ Deployed
