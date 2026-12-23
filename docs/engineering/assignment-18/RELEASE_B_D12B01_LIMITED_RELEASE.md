# D12B-01 dependency assessment — Release B limited release

**Captured:** 2026-12-23T12:59Z; identity refreshed 17:30Z  
**Frozen deploy identity:** `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` (supersedes `be3c392a` / `Itox_9aEAXCmPSUz3hTvT`)  
**D12B-01 status:** **NOT IMPLEMENTED**

## What D12B-01 requires

Assignment 12B requires one centralized configuration engine with typed schemas, server-side validation, safe defaults, version history, draft/publish, rollback, cache invalidation, and concurrency protection.

Current stores (`AdminSetting`, invitation flags, env flags, Addendum A `api_settings`) persist values. They are not that engine. `PATCH /api/admin/settings` still accepts untyped keys.

Implementing the engine now would create a new release candidate, new CI, and a new artifact. That is outside this gate-closing pass.

## Dependent functionality

| Dependent claim or control | Current state | Limited-release treatment |
|---|---|---|
| Unified configuration engine as a live admin product | Absent | Remains disabled / not advertised as live |
| Assignment 12B commercial completion | **NOT COMPLETE** | Remains incomplete |
| Admin settings persistence | Existing PARTIAL store | Keep current behavior; do not present as typed engine |
| Addendum A `/admin/integrations` | Implemented on this candidate | Keep; providers without credentials stay disabled |
| Live money / Paystack | `connected: false` | Remains separately controlled |
| Invitation feature-flag cache invalidation (D12B-04) | PARTIAL | Unchanged; not a config-engine substitute |

## Limited-release proposal

Authorize Release B **only** as a limited production release of frozen `e2518b70` if the founder accepts in writing:

1. D12B-01 remains **NOT IMPLEMENTED**.
2. No claim of centralized configuration-engine completion.
3. Dependent “12B commercially complete” claims stay withheld.
4. Unconfigured providers stay disabled.
5. Live financial activation stays separately controlled.
6. Existing admin settings and Addendum A integration controls remain the operational surfaces.

Without that written limited-release acceptance, D12B-01 remains a production Gate B blocker.
