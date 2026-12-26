# Founder vision correction — CeleMe messenger and CelePocket intelligence

**Status:** `IMPLEMENTED — VERIFICATION PENDING` for the isolated `feature/intelligent-super-app` worktree. Production `:3001` was not deployed. Production data, wallets, QR/NFC mappings, and public links were not migrated.

This supersedes the earlier reading of CeleMe as a personal-account app and CelePocket as a conventional productivity app.

## Product identity

| Product | Customer role | Notes |
|---|---|---|
| CeleMe | Messenger (CeleMessenger) | Private chats, groups, event rooms, business threads. CeleYou still owns cards. |
| CelePocket | Personal intelligence | Workspace plus contextual docks. No customer-facing CeleAI brand. |
| CelePay + CeleWallet | One financial product | Unchanged from the previous founder correction. |
| CeleYou + CeleID | One identity product | Official CeleYou PNG remains founder-locked. |

CeleMe copy states that transport uses HTTPS and that **end-to-end encryption is not claimed**.

## CeleMe — what is working

Persisted private threads, groups, receipts, replies, reactions, edit/delete, forward, search, voice notes, attachments, block/report, thread mute/pin/archive, CelePay draft sharing, CeleYou card sharing, event-linked groups (authorized event access), disappearing timers (file-backed `.data/celeme-thread-extras.json`, no production SQLite migration), realtime outbox fan-out, and a TLS honesty banner.

CelePocket on a conversation only runs when the person types what to remember. Threads are not uploaded to a remote model.

## Honest blockers (external / native / not implemented)

| Capability | Lane |
|---|---|
| Voice/video calling | `BLOCKED_EXTERNAL` — media path / SFU / native background calling |
| End-to-end encryption | `NOT_IMPLEMENTED` |
| Multi-device encrypted sync | `NOT_IMPLEMENTED` — signed-in sessions share the inbox only |
| Remote-model translation/summaries | Not enabled — local deterministic commands only |
| Hidden/continuous microphone | Not implemented and not claimed |

## CelePocket

- Assistance levels: on demand, contextual (default), proactive, approved routines. Stored on the assistant profile (`permissionsJson.assistanceLevel`). Sensitive actions stay confirmation-gated.
- Short onboarding: start with defaults, optional customization, review/disable under Identity, Trust, and Memory.
- Contextual docks on CeleMe, CelePay, CeleYou, CeleFind, and Events. User-typed reminders via `POST /api/v2/celepocket/command`. Payments, palm, and messaging other people stay refused.
- Voice remains Web Speech API tap-to-speak. No wake word. No background listening.

## Icons — review only

Six replacement concepts (plus the existing three CelePay concepts) live in `src/lib/icons/proposals.ts` and `design/icons/proposals/`. They are **not** wired into `CELEVENTIC_ICONS`.

| Product | Concepts |
|---|---|
| CeleMe | thread, relay, presence |
| CelePocket | companion, aura, presence |

The approved CeleYou PNG is unchanged. Do not replace production icons until founder approval.

## Payment repair

This assignment did not change live payment rails, production SQLite, or `:3001`.
