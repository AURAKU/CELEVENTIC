# 12. Rollback runbook (prepared, not executed)

## Application rollback (preferred)

1. Stop the new production web process only.
2. Restore the previous application tree / BUILD `GeUDPVA1srqOZmr7GsAjB` (commit `998b841`) and previous unit Environment.
3. Start `celeventic.service` on `:3001`.
4. Confirm `/api/health` BUILD_ID `GeUDPVA1srqOZmr7GsAjB`.
5. Confirm nginx still serves `https://www.celeventic.com`.
6. Leave the production database **as written during the failed window**. Do not copy an older `.db` over it.

The previous BUILD still has the localhost auth redirect defect. Application rollback restores the pre-release customer experience, including that defect. It is not a fix.

## Database rollback (exceptional)

Use only if a migration **corrupted** data, and only with founder approval.

1. Stop writers (web + production worker).
2. Copy the current live DB aside (preserve the failed state).
3. Restore the verified pre-migrate backup.
4. Accept loss of transactions written after that backup, or re-apply them with a reviewed plan.

Never restore a backup over a healthy newer database merely because the new application failed.

## Preview rollback

Private preview is independent. Assignment 14 HTTPS env rollback snapshot is host-only at `/tmp/cele-preview-env-rollback.env` (contains secrets; do not commit).

## What not to do

- Do not point production at `integration-test.db`.
- Do not rotate production auth secrets as part of rollback unless compromise is proven.
- Do not reboot the host as a rollback step.
