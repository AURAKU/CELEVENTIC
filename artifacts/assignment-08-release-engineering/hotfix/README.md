# Release A hotfix candidate

Base: production commit `998b84157e110792693b12e3f72f402127d695ec`.

Files:

- `middleware.production-checkpoint.ts` → `src/middleware.ts`
- `local-callback-origin.production-checkpoint.ts` → `src/lib/auth/local-callback-origin.ts`

This candidate excludes CeleMe, CelePay, CelePalm, landing, icon, avatar, and ticketing work.

It has been applied only to the isolated worktree `/home/celeadmin/apps/celeventic-release-a-998b841`.
It has not been copied into `/home/celeadmin/apps/celeventic-production`.
It has not been compiled on this host because the memory gate refused.
It has not been deployed.

Release A evidence: `artifacts/assignment-08-release-engineering/release-a-candidate/`
