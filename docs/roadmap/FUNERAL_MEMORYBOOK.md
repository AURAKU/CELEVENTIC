# FuneralOS MemoryBook foundation

MemoryBook is a multi-page memorial publication for an existing funeral event. It is not a long invitation, a PDF viewer, or a slideshow. Invitations, guests, and funeral profiles are not rewritten by this module.

## Eligibility

A book can be created only when `Event.eventType` is `FUNERAL` (the existing `EventType` enum). `FuneralProfile` is not required and is not modified. There is no second event system.

`eventId`, `createdById`, and contributor `userId` are scalar ids. `Event` and `User` were not given back-relations.

## Models (`@@map` names)

| Model | Table | Notes |
|---|---|---|
| MemoryBook | `memory_books` | `publicId` unique and stable across revisions. `publishedRevisionId` nullable. `status` `DRAFT` \| `PUBLISHED` \| `ARCHIVED`. |
| MemoryBookRevision | `memory_book_revisions` | `number`, `snapshotJson`, `publishedAt` nullable, `immutable`. |
| MemoryBookChapter | `memory_book_chapters` | `title`, `sortOrder`. |
| MemoryBookPage | `memory_book_pages` | `chapterId` nullable, `pageType`, `layoutJson`, `blocksJson`. |
| MemoryBookMedia | `memory_book_media` | `kind` `IMAGE` \| `VIDEO` \| `AUDIO`. `storageKey`, `posterKey` nullable, `caption`, `transcript` nullable, `attribution`. Extra `byteSize` for the storage allowance. |
| MemoryBookContributor | `memory_book_contributors` | `email`, `userId` nullable, `role`, `status`. Unique `(bookId, email)`. |
| MemoryBookContribution | `memory_book_contributions` | `kind`, `payloadJson`, `status` `PENDING` \| `APPROVED` \| `REJECTED` \| `REVISION_REQUESTED`. |
| MemoryBookExportJob | `memory_book_export_jobs` | `profile` `DIGITAL` \| `PRINT`, `orientation` `PORTRAIT` \| `LANDSCAPE`, `status` `QUEUED` \| `RUNNING` \| `READY` \| `FAILED`, `progress`, `attempt`, `failure` nullable, `downloadTokenHash`. |

`pageType`: `COVER`, `BACK_COVER`, `DEDICATION`, `PROGRAMME`, `BIOGRAPHY`, `EARLY_LIFE`, `EDUCATION`, `CAREER`, `FAMILY`, `FAITH`, `TIMELINE`, `FAMILY_TRIBUTE`, `PROFESSIONAL_TRIBUTE`, `GALLERY`, `VIDEO`, `HYMN`, `BURIAL`, `ACKNOWLEDGEMENT`, `CLOSING`, `CUSTOM`.

Default trim size when width and height are omitted: portrait 210×297 mm, landscape 297×210 mm. Callers may pass other millimetre sizes. Default `readingExperience` is `PAGE_TURN`. `SLIDESHOW`, `PDF`, `PDF_VIEWER`, `INVITATION`, and `LONG_INVITATION` are rejected.

## Revisions

- Draft history lives on revision `number` 0 with `immutable: false`.
- `snapshotJson.kind` is `DRAFT_HISTORY`. `cursor` indexes `entries[]` of `{ at, label, document }`. Undo and redo move the cursor. A new edit truncates the redo tail. Cap is 50 entries.
- Publish inserts a new row, `number` >= 1, `immutable: true`, `kind: "PUBLISHED"`. It copies the live document, media metadata, and **approved** contributions.
- Later draft edits update live rows and the draft revision only (`updateMany` where `immutable: false`). They must not update a published snapshot.
- `publicId` is assigned once (`mb_` + 24 hex chars) and is copied into every published snapshot.

Published snapshot shape:

```json
{
  "kind": "PUBLISHED",
  "schemaVersion": 1,
  "publicId": "mb_…",
  "revisionNumber": 1,
  "publishedAt": "ISO-8601",
  "document": { "title": "", "format": "PORTRAIT", "widthMm": 210, "heightMm": 297, "readingExperience": "PAGE_TURN", "designTokens": {}, "chapters": [], "pages": [] },
  "media": [],
  "contributions": []
}
```

Guests read this snapshot. Organizers read live draft rows unless `view=published`.

## Access policy

Stored on `accessPolicyJson`. Plaintext passwords are never stored. `password` is hashed with a random salt (`sha256(salt + ":" + password)`).

```json
{
  "mode": "FAMILY",
  "audience": null,
  "availableFrom": null,
  "availableUntil": null,
  "serviceEndsAt": null,
  "timeZone": null,
  "passwordSalt": null,
  "passwordHash": null,
  "entitlements": { "pageAllowance": null, "storageBytes": null, "hostingPeriodDays": null }
}
```

`mode`: `IMMEDIATE`, `SCHEDULED`, `FUNERAL_DAY`, `POST_SERVICE`, `POST_EVENT`, `FAMILY`, `PASSWORD`, `PUBLIC`, `ADMISSION`.

Audience is the mode when the mode is `PUBLIC`, `FAMILY`, `PASSWORD`, or `ADMISSION`. Timing modes default audience to `PUBLIC` unless `audience` is set (`PUBLIC`, `FAMILY`, `PASSWORD`, `ADMISSION`, `PRIVATE`).

Enforced by `evaluateMemoryBookAccess` for purposes `json`, `media`, and `download`:

- Editors (organizer, or `EDIT_EVENT` / `MANAGE_MEMORY_VAULT` via `resolveEventAccess`) may read drafts.
- Everyone else is refused until `status` is `PUBLISHED`.
- `PUBLIC` does not require registration or admission.
- `ADMISSION` requires a signed-in user linked to a `Guest` (`userId` or that user's email) whose invitation `admissionState` is `ADMITTED` or `PARTIALLY_ADMITTED`, or whose invitation has a `GuestPass` in those statuses. This uses the existing admission records. It is not required for `PUBLIC`.
- `FAMILY` requires `FuneralFamilyMember` or collaborator role `FAMILY_MEMBER`.
- `PASSWORD` requires the password. Registration is not required.
- `PRIVATE` requires an authenticated family member or editor.
- `SCHEDULED` uses `availableFrom` / `availableUntil`.
- `FUNERAL_DAY` compares the calendar day of `now` and `Event.startDate` in `timeZone`, or UTC when the zone is omitted or invalid.
- `POST_SERVICE` uses `serviceEndsAt`, otherwise `Event.endDate`. It does not guess.
- `POST_EVENT` uses `Event.endDate`. It does not guess.
- `hostingPeriodDays` is measured from the first published revision. Guests lose json, media, and download access afterwards. Editors do not.

Responses omit `passwordHash` and `passwordSalt`. `access.hasPassword` is the public flag.

## Entitlements

Page allowance, storage bytes, and hosting period are nullable fields on `accessPolicyJson.entitlements`. Null means not configured. Package `features.memoryBook` (or `features.memory_book`) may supply them. Caller `entitlements` override the package. Price, fee, and currency keys are rejected or ignored. This module does not charge.

`byteSize` is required on media when `storageBytes` is set.

## Contributions and CelePocket

`submitContribution` always stores `PENDING`. `reviewContribution` is the organizer decision. Publish copies only `APPROVED` rows. Approving does not mutate an existing published snapshot; the next publish does.

`arrangeSuppliedMemoryText` only joins organizer-supplied strings. It returns `FACT_INVENTION` when asked to create biographical facts or when no text was supplied. It does not call a model.

## API

All routes are `runtime = "nodejs"` and `dynamic = "force-dynamic"`. Auth is `getSession` from `@/lib/auth`. Create also calls `verifyEventAccess`.

| Method | Path | Behaviour |
|---|---|---|
| POST | `/api/funeral-memorybook` | Create. Body: `eventId`, `title`, optional `format`, `widthMm`, `heightMm`, `readingExperience`, `designTokens`, `accessPolicy`, `entitlements`. |
| GET | `/api/funeral-memorybook/[publicId]` | Book JSON. Optional `?view=draft\|published`. Public books do not require a session. |
| POST | `/api/funeral-memorybook/[publicId]/document` | Editor operations: `autosave`, `createChapter`, `createPage`, `reorder`, `duplicate`, `undo`, `redo`, `registerMedia`, `submitContribution`, `reviewContribution`, `accessPolicy`. |
| POST | `/api/funeral-memorybook/[publicId]/publish` | Immutable revision. |
| POST | `/api/funeral-memorybook/[publicId]/access` | Decision only. Body: optional `password`, `purpose` `json` \| `media` \| `download`. |

No export or QR route is defined here. `enqueueExport` exists on `memoryBookService` for a sibling: it checks download access, requires an immutable revision, and stores `downloadTokenHash` only.

Import the contract from `@/server/memorybook`.

## Tests

`prisma db push` of this full schema onto a new SQLite file fails on pre-existing `JSONB DEFAULT {}` columns outside MemoryBook. Build the disposable database from the diff, quote those defaults, then run the tests. Do not point this at `prisma/integration-test.db`.

```bash
DATABASE_URL=file:/tmp/memorybook-foundation.db npx prisma migrate diff \
  --from-empty --to-schema-datamodel prisma/schema.prisma --script > /tmp/memorybook-schema.sql
```

Quote these generated defaults so SQLite accepts them: `DEFAULT {}` → `DEFAULT '{}'`, `DEFAULT []` → `DEFAULT '[]'`, `DEFAULT [14,7,1,0,-3,-14]` → `DEFAULT '[14,7,1,0,-3,-14]'`, `DEFAULT ["GHS"]` → `DEFAULT '["GHS"]'`. MemoryBook tables do not use those defaults.

```bash
rm -f /tmp/memorybook-foundation.db
sqlite3 /tmp/memorybook-foundation.db < /tmp/memorybook-schema.sql
DATABASE_URL=file:/tmp/memorybook-foundation.db npx tsx --test --test-concurrency=1 \
  src/server/memorybook/__tests__/policy.test.ts \
  src/server/memorybook/__tests__/routes.test.ts \
  src/server/memorybook/__tests__/service.test.ts
```

The service test refuses any URL other than `/tmp/memorybook-foundation.db`. No migration was applied to a live database.

Result of that command: 18 tests, 18 passed.

## Requirements registry

| Requirement ID | Description | Priority | Existing status | Implementation | Tests | Evidence | Completion | Risks |
|---|---|---|---|---|---|---|---|---|
| FOS-MB-001 | Funeral-only MemoryBook models and creation | P0 | New | `prisma/schema.prisma` MemoryBook models; `assertFuneralEventType` on `Event.eventType` | service.test.ts | Disposable sqlite | IMPLEMENTED — LOCAL TEST | No production migration |
| FOS-MB-002 | Multi-page document, undo/redo, immutable publish, stable publicId | P0 | New | `src/server/memorybook/service.ts` | service + policy tests | Published snapshot unchanged after draft edit | IMPLEMENTED — LOCAL TEST | Immutability is service-enforced, not a DB trigger |
| FOS-MB-003 | Access policies for JSON, media, and downloads | P0 | New | `evaluateMemoryBookAccess`; existing Guest / GuestPass admission | policy.test.ts + service access cases | PUBLIC does not require admission | IMPLEMENTED — LOCAL TEST | Admission matches Guest.userId or User.email |
| FOS-MB-004 | Contributions stay unpublished until organizer approval | P0 | New | PENDING default; publish copies APPROVED only | service.test.ts | First snapshot excludes pending | IMPLEMENTED — LOCAL TEST | No public contribution HTTP route yet |
| FOS-MB-005 | CelePocket formats supplied text and does not invent life facts | P0 | New | `arrangeSuppliedMemoryText` | policy.test.ts | FACT_INVENTION | IMPLEMENTED — LOCAL TEST | No model call |
| FOS-MB-006 | Configurable page, storage, and hosting allowances; no prices | P0 | New | `accessPolicyJson.entitlements`; package `features.memoryBook` | policy + service tests | PRICE_REJECTED | IMPLEMENTED — LOCAL TEST | No checkout and no live charge |
