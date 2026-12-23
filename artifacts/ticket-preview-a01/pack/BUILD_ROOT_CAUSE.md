# Production build failure root cause

## Symptom
`next build` into `.next-a01-promote` was repeatedly SIGKILL'd after compile, during lint/typecheck, when integration `next dev` processes were also running.

## Cause (observed)
- Concurrent `next-server` / `next dev` on `:3000` and `:3017` held ~5.8GB + ~3.6GB RSS.
- Available RAM dropped below ~200MB during the lint/typecheck spike; kernel OOM-killed the build worker.
- Increasing Node heap alone does **not** fix this: the bottleneck was host free memory under concurrent Next workloads, not a single V8 heap ceiling.
- After serializing (pausing preview `next dev` for the build window), compile + lint progressed. Remaining failures were deterministic ESLint/TS errors (`useTemplate` false-positive hook name; `category-tags` concat typing; CelePalm `months` literal inference), not OOM.

## Recovery
1. Serialize resource-intensive builds (no parallel next-dev during `next build`).
2. Protect `:3001` (untouched throughout).
3. Smoke candidate with `next start` on `:3018`, then promote `:3000` to `next start` with `NEXT_DIST_DIR=.next-a01-promote`.
4. Build identity: `BUILD_ID=je9djNHTy7CCdxEHKfR0Q`.
