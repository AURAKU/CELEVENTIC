# Edwin invitation fixture — production recovery and CI packaging

**Status:** Live file **VERIFIED**. RC packaging + guest-path **VERIFIED** in GitHub integrity (`6ecaf3e1`). Live code path remains 37c83149 until RC deploy.

## Incident (2026-12-24)

Production logs on commit `37c83149` / build `BFActTH_BiXXPYf5xkkYv` reported:

`ENOENT …/scripts/fixtures/edwin-lordina-design.json`

during public invitation handling and `/api/admin/events/recover-edwin`.

## Root cause

`scripts/ci-package-build-artifact.mjs` copied only a **fixed whitelist** of `scripts/*.mjs|ts|sh` files into the downloadable runtime artifact. The entire `scripts/fixtures/` tree — including the git-tracked Edwin published design — was **never packaged**, so verified production extracts could not read the recovery fixture even though `src/` and `public/` were present.

## Authentic file

| Field | Value |
|---|---|
| Path | `scripts/fixtures/edwin-lordina-design.json` |
| SHA-256 | `23df1c19a614ea9096e6da6c0b6d120ebefcb35f8cf47ac8aa32bd7b139b713d` |
| Git | tracked since merge of PR #126 (`2077808a822992b7bba4196fe30c749653223bad`, 2026-12-13) |
| Live DB | `invitations.uniqueLink = edwin-and-lordina` retains full `designConfig` (8763 bytes, gate word + hero) |

## Controlled live correction (no DB mutation)

The same file was installed into the active production runtime working directory (and preview RsZ) via `install` from the RC tree — checksum matches git. No invitation rows were overwritten.

## Permanent fixes (RC)

1. Package all of `scripts/fixtures/` into integration runtime artifacts.
2. `scripts/ci-artifact-required-files.mjs` — pinned completeness + SHA checks in package and portability verify steps.
3. `edwinPublishedContentIsCurrent` — guest rendering uses persisted `designConfig` when the fixture is absent; recovery/admin paths still require the file on disk.
4. Public `getInvitationByLink` and `/invite/[link]/event-day` no longer call `applyEdwinPublishedDesign`. That write path stays on admin recovery (`/api/admin/events/recover-edwin`) and `scripts/apply-edwin-live-design.ts`.

## Verification

- Public: https://www.celeventic.com/invite/edwin-and-lordina (expect HTTP 200).
- Tests: `node --test scripts/__tests__/ci-artifact-required-files.test.mjs` and `src/lib/invitation/__tests__/public-invite-alias.test.ts`.