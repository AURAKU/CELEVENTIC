# 4. Release candidate commit and BUILD_ID

## Exact identities

| Item | Value |
|---|---|
| Proposed integration source tip | `d005215669207ce623d38ba4ea3415872da5f8ad` |
| Release B BUILD_ID | **none** |
| Release A source tip | `c1c5b0f62091457156807c9d200b653ad54be973` |
| Release A BUILD_ID | **none** (GitHub branch absent; `git ls-remote` returned only `main` and `integration/post-hetzner-migration`) |
| Running production BUILD_ID | `GeUDPVA1srqOZmr7GsAjB` |
| Running preview BUILD_ID | `qAwRHu0suSgRofd1KSHXb` |
| Last successful integration CI | `374a01a7` run `50544022418` **success** |
| Latest integration CI | `d0052156` run [`50786785018`](https://github.com/AURAKU/CELEVENTIC/actions/runs/50786785018) **failure** |

## CI failure (Release B blocker)

Job `integrity` failed at **`npm run typecheck`**. Later steps including production compilation and artifact upload were skipped.

Local typecheck of a detached worktree at committed `d0052156` reproduced:

```
src/components/invitation/experience3/modules/ix3-rsvp-experience.tsx(14,8): error TS2307: Cannot find module '@/lib/invitation/ix3-rsvp-i18n'
src/lib/celeventic-guide/search.ts(4,40): error TS2307: Cannot find module './guest-guide-search'
src/services/celeventic-guide/guide.service.ts(13,43): error TS2307: Cannot find module '@/lib/celeventic-guide/guest-guide-search'
```

Those modules exist only as **untracked working-tree files**. Committed HEAD imports them. CI checks out the commit, so typecheck fails. This is independent of the swap gate.

**Follow-up (2026-12-21):** a detached worktree of `d0052156` plus only those two files completed `npm run typecheck` with **exit 0**. That proves the missing files are sufficient for local typecheck. It is **not** a GitHub CI pass and **not** a BUILD_ID.

Working-tree `npx tsx --test src/lib/invitation/__tests__/rsvp-guest-i18n.test.ts`: **32/32 pass**. That suite imports both missing modules. It is source evidence only.

## Why there is no release candidate artifact

1. Integration CI is red from `57c72feb` onward.
2. Local controlled build is refused: swap used above 2048 MiB.
3. Release A was never published to GitHub, so `release-a-candidate.yml` never ran on GitHub.
4. Packaging portability extract was not run.

**Do not treat `d0052156` or `c1c5b0f6` as a deployable BUILD.**

## 2026-12-22 refresh

GitHub live branch tip remains `d005215669207ce623d38ba4ea3415872da5f8ad`. Commit `57c72feb321f010df551f542db2459cfa088a0cd` is already on that history (parent of eight later docs commits). Re-pushing `57c72feb` as the branch tip would rewind origin and was **not** done.

| Commit | CI run | Conclusion | Artifact |
|---|---|---|---|
| `374a01a7` | [`50544022418`](https://github.com/AURAKU/CELEVENTIC/actions/runs/50544022418) | **success** | last green integration run |
| `57c72feb` | [`50775404244`](https://github.com/AURAKU/CELEVENTIC/actions/runs/50775404244) | **failure** at `npm run typecheck` | none (0 artifacts) |
| `d0052156` | [`50786785018`](https://github.com/AURAKU/CELEVENTIC/actions/runs/50786785018) | **failure** at `npm run typecheck` | none (0 artifacts) |

GitHub annotations on both failed runs: missing `ix3-rsvp-i18n` and `guest-guide-search`. Lint, security tests, regression tests, production compilation, and artifact portability were **skipped**. A re-run without committing those two modules would fail the same way.

`ci.yml` on this branch records `deploy=false` and uses contents:read. A push to `integration/post-hetzner-migration` does not deploy production.

## 2026-12-22T12:12Z follow-up

The tables above describe CI through `d0052156`. They are historical.

| Commit | CI run | Conclusion | Artifact |
|---|---|---|---|
| `52e048a34d64c2972708c5b336ca70d95ddbb15e` | [`51050846598`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050846598) | **success** (no skipped steps) | `integration-build-52e048a34d64c2972708c5b336ca70d95ddbb15e` · 1.21 GB · `sha256:ecc5149df88629fc2ce521d8ec59b81f10a02de4ea6a62778751835c8332bcde` |
| `c1c5b0f62091457156807c9d200b653ad54be973` | [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) | **success** (no skipped steps) | `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973` · 1.3 GB · `sha256:a4ba3864ca32d817b75ef69e50042339c8cf1a9fd191a0eea230f1c56bf4c04f` |

GitHub CI success produced downloadable artifacts. Those artifacts were **not** downloaded on this host (`gh` missing; no token). No new preview or production BUILD_ID was started from them. Do not treat a GitHub artifact digest as a running BUILD_ID.

**Follow-up (2026-12-22T12:18Z):** `gh` **2.63.2** is installed at `~/.local/bin/gh`. Download is still **BLOCKED** without `GH_TOKEN` or `gh auth login` (Actions artifact API). Expected archive name: `integration-build-52e048a34d64c2972708c5b336ca70d95ddbb15e` (tar.gz inside the run artifact). Expected SHA-256: `ecc5149df88629fc2ce521d8ec59b81f10a02de4ea6a62778751835c8332bcde`.
