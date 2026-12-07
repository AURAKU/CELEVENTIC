# Ecosystem infrastructure dependency register

**Phase:** GUARDIAN-20  
**Executable register:** `src/lib/infrastructure-guardian/ecosystem-register.ts`

Every product named in the amendment appears once. `productionAcceptance` is `NOT_ACCEPTED` for each. Presence is based on `git cat-file` at:

- production `998b84157e110792693b12e3f72f402127d695ec`
- guardian base `6bd4b8aae691ef1695c142e61d4bb43d755ecf89`

Products whose schema or routes exist only after the production baseline (ticketing studio, CelePocket services, commerce models, newer CeleMe tables) are not production features of this patch. CelePalm is absent on both commits; its code is on `feature/celepalm-rnd` and is not modified here.

No unfinished product behavior was implemented in this branch.

Customer media files are a shared storage dependency that the SQLite backup does not cover.
