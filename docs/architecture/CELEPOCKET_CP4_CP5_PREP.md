# CelePocket CP-4 / CP-5 — Calendar & connected email architecture prep

**Product name:** CelePocket. Slogan: "Your Life. Your Agent. Your Pocket." CeleAI is only the legacy internal id (`celeai`).

**Status:** Architecture preparation only — **no simulated connections**, no OAuth live wiring in this checkpoint. Local calendar storage that already exists stays labeled as a personal calendar, not as live Google or Microsoft sync.

## CP-4 — Calendar (planned)

| Concern | Approach |
|---|---|
| Identity | CeleID session; per-user calendar accounts table |
| Providers | Google / Microsoft via OAuth — feature-flagged, consent in Trust Centre |
| Sync | Read-first sync worker; write-back requires explicit approval |
| Quiet hours | Reuse CP-1 schedule; suppress proactive calendar nudges |
| Data boundary | Calendar events ≠ CeleMe messages ≠ Wallet |
| Failure | Honest “not connected” empty states — never fabricate events |

Proposed additive tables (future migration, not applied here):

- `celepocket_calendar_accounts` (userId, provider, status, scopes, lastSyncAt)
- `celepocket_calendar_events` (accountId, externalId, start/end, title hash, etag)

## CP-5 — Connected email (planned)

| Concern | Approach |
|---|---|
| Consent | Separate Trust Centre toggle; least-privilege scopes |
| Ingest | Metadata-first (subject/from/date); body fetch on demand |
| Memory | Email content enters CP-2 memory **only** with explicit user action |
| Training | Never used for model training without separate consent |
| Disconnect | Revoke tokens; purge cached metadata on request |

Proposed additive tables (future):

- `celepocket_email_accounts`
- `celepocket_email_message_refs` (no full-body default storage)

## Dependencies

- Preview flag remains fail-closed in production
- No paid AI provider for summarization without approval
- AWS workers for sync deferred to AWS-1 acceptance
