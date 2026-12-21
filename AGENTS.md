# AGENTS — Celeventic integration

Permanent instructions for Cursor and Grok agents working in this repository.

## Brand

**CELE — Connecting Everyday Life & Experiences.** *Life. Connected.*

## Authoritative standards (read these)

1. **Full mandate:** [`docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md`](docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md)
2. **Service ownership:** [`docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md`](docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md)
3. **Always-on Cursor rules:** [`.cursor/rules/`](.cursor/rules/)
   - `cele-ecosystem-mandate.mdc` — preserve visual identity; service-by-service only; no mass redesign
   - `cele-service-review.mdc` — ownership, consolidation, admin, Guide, i18n, verification
   - `cele-environment-safeguards.mdc` — workspace, ports, production protection
   - `cele-assignment-12b.mdc` — permanent data-preservation, admin, connectivity, and release gates
4. **Assignment 12B constitution:** [`docs/engineering/assignment-12b/`](docs/engineering/assignment-12b/)

## Workspace

| Item | Value |
|---|---|
| Path | `/home/celeadmin/apps/celeventic-integration` |
| Branch | `integration/post-hetzner-migration` |
| Preview | port **3000** |
| Production | port **3001** — do not disturb without explicit authorization |

## Non-negotiables (summary)

- Preserve existing visual identity; no general UI redesign.
- Refine only the service/page the founder names; inspect before changing.
- Consolidate onto authoritative owners (CelePay, CeleMe, CelePocket, CeleYou, CeleRewards, CelePalm, CeleFind).
- Admin enforcement, Guide sync, and EN / 简体中文 / Français coverage ship in the same scope.
- Do not present sandbox/mock/unavailable capability as live.
- Completion requires evidence and the mandated status labels — a green build is not enough.
- Icon registry replacement remains a separate founder-approved workstream.
- Assignment 12B release gates are permanent. No future release may introduce: Unexplained customer data loss; Broken existing permanent links; Disconnected operational frontend features; Unauthorized administrative capabilities; Uncontrolled financial changes; Unreviewed destructive database migrations; Misleading functionality claims; Unresolved critical security defects.
- Do not deploy, restart production, or execute production migrations without founder approval. Existing release infrastructure blockers stay in force.

## Complementary docs (not competing mandates)

- `docs/ECOSYSTEM_ARCHITECTURE.md` — architecture snapshot  
- `docs/ECOSYSTEM_FEATURE_REGISTRY.md` — historical readiness evidence (older status vocabulary)  
- `docs/FEATURE_INTEGRATION_MATRIX.md` — cross-service connections  
- `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` — mobile/AI/performance directive  
- `docs/engineering/assignment-12b/` — Assignment 12B architecture, preservation, admin, API, and configuration inventories  
- `docs/engineering/assignment-14/` — Assignment 14 commercial defect register, verifier scripts, completion report (honest BUILD/BROWSER statuses)

When those docs disagree with the consolidation standards on **process** (when to redesign, how to complete a review, verification labels), **the consolidation standards win**.
