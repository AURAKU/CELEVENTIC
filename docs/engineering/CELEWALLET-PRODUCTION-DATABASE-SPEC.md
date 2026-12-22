# Production CeleWallet database specification

Status: specification only. Do not provision without founder authorization. Do not connect production to the isolated sandbox on port 55432.

## Purpose

A dedicated PostgreSQL database for CeleWallet double-entry journals, payment PINs, receipts, and reconciliation. Event-ticket SQLite and the CeleWallet sandbox remain separate books.

## Least-privilege credentials

- Application role: `celewallet_app` with CONNECT, and DML on wallet tables only
- Migration role: `celewallet_migrate` used only during reviewed releases
- Read-only monitor role: `celewallet_monitor` for health and reconciliation queries
- No superuser credentials in the application environment
- Passwords stored only in host secret files, never in git

## Network

- Listen on a private interface
- TLS required for non-loopback clients
- Production application hosts only
- Sandbox `55432` remains unreachable from production

## Backups

- Encrypted daily base backups
- WAL archiving
- Point-in-time recovery where the host PostgreSQL build supports it
- Backup encryption keys stored separately from database passwords
- Restore test into an isolated database at least monthly

## Monitoring

- Connection saturation
- Replication / WAL lag if replicas exist
- Failed authentications
- Disk usage
- Long transactions
- Ledger imbalance alerts from application reconciliation, without exporting customer rows to third parties

## Migration procedure

1. Founder-approved migration inventory
2. Backup and restore drill on a copy
3. Apply additive migrations with `celewallet_migrate`
4. Verify debit equals credit
5. Keep live money flags off until a separate financial release

## Restoration testing

Restore the latest encrypted backup to an isolated instance, run reconciliation, and record the restore duration. A backup that has never been restored is not accepted.

## Explicit prohibitions

- No production use of `celewallet_sandbox`
- No destructive migration without a reviewed recovery plan
- No customer export in git or CI artifacts
