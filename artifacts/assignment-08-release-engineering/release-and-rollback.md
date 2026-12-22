# Release and rollback procedures

Production was not deployed or restarted in Assignment 08.

## Release A — authentication hotfix

1. Build only the production-checkpoint hotfix, not current integration HEAD.
2. Record commit, BUILD_ID, and checksum.
3. Deploy to an isolated directory first if authorized.
4. Verify unsigned `/dashboard` Location is `https://www.celeventic.com/auth/login?...`.
5. Keep the previous production BUILD for rollback.
6. Rollback: point the production process back to the previous BUILD and restart only with authorization.

## Release B — CeleMe messaging

Enable only after signed-in browser acceptance. Keep `CELEME_CALLS_ENABLED` unset or false.

## Releases C–G

Each later release has its own flag. Turning a flag off is the first rollback. Live money and biometric matching stay off until separately approved.

## Monitoring

Use `scripts/assignment-08-public-probes.sh`. Do not create payments or open private customer records from synthetic monitors.
