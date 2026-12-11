# Progress submission — UX-1F/H/I/J · CM-1–3 · CP-0/1 · Wallet gate (2026-12-05)

Branch: `feature/celeventic-unified-ecosystem` (not merged to main).

## Commit SHAs

| Checkpoint | SHA | Summary |
|------------|-----|---------|
| CM-1–3 (+ CM-4 gate) | `46604565` | Durable messaging, groups, media, presence; calls 501 |
| CP-0 / CP-1 | `b9e3f772` | CelePocket identity onboarding + CP-0 status audit |
| UX-1I + densify + 10.2G prep | `8e72a8b5` | Journey tests, launcher, contracts, remote wallet prep |

Tip of branch at submission: `7f217ec3`.

## Working routes (feature branch)

| Journey | Route | Notes |
|---------|-------|-------|
| Home / launcher | `/dashboard` | Unified shell when `ECOSYSTEM_UNIFIED_NAV` on |
| Discover | `/dashboard/discover` | EventOS catalog — real paths |
| CeleMe | `/dashboard/messages` | Compose, attachments, groups, realtime hook |
| CelePocket | `/dashboard/celepocket` | Gated identity UI (not Coming Soon) |
| CeleWallet | `/dashboard/celewallet` | Sandbox / unavailable honesty; no live money |
| Notifications | `/dashboard/notifications` | Prior UX-1 commit |
| Admin command | `/admin` domains | UX-1H prior |

## API evidence (implemented)

- `POST/GET /api/messages` — send/list/thread (+ replyToMessageId)
- `POST /api/messages/react|typing` · `PATCH /api/messages/thread-prefs`
- `GET/POST/PATCH /api/messages/groups` · `PATCH/DELETE /api/messages/message`
- `GET/POST /api/messages/presence` · `GET/POST /api/messages/calls` → 501 CM-4
- `GET/PUT /api/v2/celepocket/profile` (requires `celeaiPreview`)
- Secure media: `/api/v2/media/upload` + participant/group-aware GET

## Database evidence (local SQLite additive)

Tables present: `celeme_message_reactions`, `celeme_thread_preferences`, `celeme_groups`, `celeme_group_members`, `celeme_presence`, `celepocket_assistant_profiles`.

`user_messages` columns: `replyToMessageId`, `deliveredAt`, `editedAt`, `deletedAt`.

Sample profile row (dev only): assistantName `Aura Assist` for an existing user id — **not** production data.

Migration file: `prisma/migrations/20261205190000_cm1_celeme_and_celepocket` (apply on staging; local `migrate deploy` needs baseline).

## Tests

```text
npx tsx --test src/lib/ecosystem/__tests__/cm1-celeme-capabilities.test.ts \
  src/lib/ecosystem/__tests__/ux1i-consumer-journeys.test.ts \
  src/lib/ecosystem/__tests__/ux1f-shell-catalog.test.ts \
  src/lib/ecosystem/__tests__/ux1c-shell.test.ts
→ 17/17 pass
```

## HTTP smoke (local `next dev` :3015, unauthenticated)

| Path | Result |
|------|--------|
| `/auth/login` | **200** |
| `/dashboard` | **307** → login (session required) |
| `/dashboard/messages` | **307** → login |
| `/dashboard/celepocket` | **307** → login |
| `/dashboard/celewallet` | **307** → login |
| `/dashboard/discover` | **307** → login |
| `GET/POST /api/messages/calls` | **401** `{"error":"Unauthorized"}` (auth wall before CM-4 501) |

## Screenshots / recordings

Auth-gated customer screenshots require an operator session in this environment (no stored credentials). Prior CeleWallet sandbox screenshots remain under `docs/acceptance-evidence/phase10_2/`. Visual acceptance still blocked on owner inspiration images (CEL-UX1-002).

## Remaining defects / gates

- CM-4 A/V calling: infrastructure + physical devices
- Group unread receipts approximate (per-message `isRead` not per-member)
- Hostinger production: no PG16 CeleWallet; do not enable live*
- Phase 10.3 implementation gate **held**
- AWS: provision only after explicit expenditure approval
- Prisma migrate baseline on non-empty local SQLite
- Browser journey recordings pending operator login

## Explicit non-actions

No deploy, no main merge, no production DB changes, no live financial operations, no AWS apply.
