# Production readiness

HEAD `f16ad02c` is local. GitHub remote-tracking ref last known from this shell is `292b850a`. Fetch failed with `Permission denied (publickey)`. Recovery bundle:

`artifacts/git-recovery/integration-post-hetzner-migration.bundle`

SHA-256 `e77b9b68e22f61ebe084a0429b06f340ca6705abf71d563b909d26ae42c7a026`. `git bundle verify` succeeded. The bundle was not pushed.

## Not ready to deploy

- Route inventory: 761 discovered, 0 purpose-verified.
- Live wallet, transfers, external rails, and merchant collections default off.
- CelePalm matching is off.
- Shop sandbox settlement throws in production.
- CeleMe calls return 501.
- Invitation motion previews and three silent soundtracks are unfinished.
- This session did not compare the production database schema, applied migrations, workers, or payment keys. Those checks require an approved maintenance window and must not print secrets.

## Live HTTP

11 December 2026: `https://celeventic.com/` responded 301 to `https://www.celeventic.com/`, which responded 200. That is the marketing origin only.

## Owner decisions still required

1. Approve or reject new marketplace tables (group buy, wholesale tiers, digital entitlements, official store).
2. Approve a deployment window. None is authorized.
3. Supply three licensed recordings before silent invitation templates can play music.
4. Decide the palm matcher vendor. Do not enable matching before FAR/FRR evidence.
