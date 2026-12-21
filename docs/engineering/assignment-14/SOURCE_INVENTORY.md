# Assignment 14 — scoped source inventory (for rebuild / commit)

Use a **scoped** add (not `git add -A`). These paths implement or document Assignment 14 defects **A14-01–09, A14-18** plus verification tooling.

## Platform URL + auth

- `src/lib/app-url.ts`
- `src/lib/__tests__/app-url.test.ts`
- `src/lib/auth/local-callback-origin.ts`
- `src/lib/auth/__tests__/local-callback-origin.test.ts`
- `.env.runtime.template` (preview env comments)

## Marketplace + venues + QR

- `src/services/vendor-os/vendor-directory.service.ts`
- `src/services/vendor-os/__tests__/category-match.test.ts`
- `src/app/vendors/[slug]/vendor-profile-client.tsx`
- `src/app/venues/page.tsx` (committed in `57c72feb`)
- `src/app/qr/scan/page.tsx` (committed in `57c72feb`)
- `src/app/qr/[token]/page.tsx` (token `scan` guard if modified)

## Invitations + legal

- `src/components/invitation-mvp/invitations-landing-content.tsx`
- `src/components/invitation/experience3/experience3-shell.module.css`
- `src/components/invitation/experience3/modules/ix3-rsvp-experience.tsx`
- `src/components/invitation/experience3/modules/ix3-rsvp-experience.module.css`
- `src/components/legal/legal-content-renderer.tsx`
- `src/lib/legal/__tests__/legal-content-renderer.test.ts`

## Guide locale (API)

- `src/lib/celeventic-guide/guest-article-i18n.ts` (committed in `57c72feb`)
- `src/services/celeventic-guide/guide.service.ts`
- `src/lib/celeventic-guide/search.ts`
- `src/lib/celeventic-guide/__tests__/guide-card-locale.test.ts`

## Docs + verify scripts

- `docs/engineering/assignment-14/` (register, baseline, HTTPS evidence, device matrix, `post-rebuild-verify.sh`, `scoped-stage.sh`)

## Packaging (review only until memory gate clears)

- `scripts/ci-package-build-artifact.mjs` (**modified vs HEAD** — `restoreCopiedNodeModuleSymlinks`; not committed)
- `scripts/ci-verify-artifact-portability.mjs` (review; commit only in approved packaging checkpoint)

After swap gate clears: run packaging + `ci-verify-artifact-portability.mjs` from an isolated checkout; do not bundle unrelated WIP.

**Also staged by `scoped-stage.sh`:** `AGENTS.md` (assignment-14 index link for agents). Remove from the script’s `paths` array if you want a code-only commit.

**Note:** `guest-article-i18n.ts` shipped in `57c72feb`. A rebuild from current `origin/integration/post-hetzner-migration` includes it.