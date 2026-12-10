# Intelligent Ticket Publishing and Personalization

A published ticket face is an immutable snapshot of a studio design plus an event binding. Personalization fills per-holder locked fields from backend records. It does not let an organizer or a holder rewrite seat, gate, holder, event title, venue, date, class, or `{{qr_credential}}`. Editable design fields (artwork, sponsor, unlocked copy) stay on the design, not on the holder.

This phase is a pure module. It does not read or write the network, the database, payments, inventory, admission, or a live QR credential.

## Module

| Piece | Path |
| --- | --- |
| Public API | `src/lib/ticketing-publishing/index.ts` |
| `publishDesign` | `src/lib/ticketing-publishing/publish.ts` |
| `personalize` | `src/lib/ticketing-publishing/personalize.ts` |
| Validation | `src/lib/ticketing-publishing/validate.ts` |
| Tests | `src/lib/ticketing-publishing/__tests__/publishing.test.ts` |

`publishDesign(snapshot, eventBinding)` checks the snapshot, rejects price, order, admission, ledger, payment, owner, and inventory keys, rejects a missing or animated QR, and returns a deep-frozen revision:

- `kind`: `published-ticket-face`
- `designKind`: `ticket-design-v1`
- `productType`: `TICKET_DESIGN`
- `version`: `1`
- `payments`: `not-in-this-phase`

`personalize(published, holder)` returns the variable map for `{{event_title}}`, `{{ticket_holder}}`, `{{venue}}`, `{{event_date}}`, `{{entry_gate}}`, `{{section}}`, `{{row}}`, `{{seat}}`, `{{ticket_class}}`, and `{{qr_credential}}`. Event title, venue, and date come from the binding. Holder, gate, section, row, seat, and class come from the holder record. Gate, section, row, and seat may be empty for general admission. Holder and class may not.

`{{qr_credential}}` is `celeventic-ticket-design-preview` unless the caller passes `qrCredential`. Any other string is rejected, including the editor sample `synthetic-preview-credential`, a padded sentinel, and a URL that merely contains the sentinel.

Holder `text` is untrusted. A locked key, or a value that contains a locked token, throws `TicketPublishingError`. Artwork and sponsor strings in that bag are ignored. The published blocks keep the design's artwork and sponsor content.

The module does not import the collection registry. It accepts a snapshot that already carries `productType: "TICKET_DESIGN"`.

## Dependency map

Read from the integration commit `9635b3eb`. None of these files are modified by this phase.

### Design identity

`src/lib/ticketing-studio/model.ts`

- `TICKET_DESIGN_KIND` is `ticket-design-v1`.
- `TICKET_PRODUCT_TYPE` is `TICKET_DESIGN`.
- `TICKET_QR_PREVIEW_PAYLOAD` is `celeventic-ticket-design-preview`.
- `createTicketSnapshot(kind, format)` returns an `EditorSnapshot`: `{ format, templateKind, schema }`.
- `readTicketDesignDocument` accepts only `kind === ticket-design-v1`, rejects a document over `DOCUMENT_BYTE_LIMIT` (500_000), and requires `schema.productType === TICKET_DESIGN` with canvas dimensions from `TICKET_FORMATS` (portrait 720×1280, landscape 1280×720, compact 800×400).

`src/services/ticketing-studio/draft.service.ts` stores that document on `studioProject`. `createTicketDraft` and `updateTicketDraft` set `productType` to `TICKET_PRODUCT_TYPE` (`TICKET_DESIGN`) and `status` to `DRAFT`. `config` is the JSON document. List and get filter `where: { userId, productType: TICKET_PRODUCT_TYPE }`. The draft test in `src/services/ticketing-studio/__tests__/draft.service.test.ts` asserts the stored `productType` is `TICKET_DESIGN`.

`prisma/schema.prisma` `StudioProject` is a generic row: `userId`, `name`, `productType String`, `config Json`, `status` default `DRAFT`. It has no published-face columns. `Ticket` is a separate sales record (`price`, `quantity`, `soldCount`, `status`, `qrToken`, `inventoryState`). A face must not be written onto `Ticket`.

### Premium and starter snapshot branches

`createTicketSnapshot` (`model.ts`) branches before it builds blocks:

1. Premium. If `isPremiumTemplateId(kind)` from `src/lib/ticketing-studio/catalog/index.ts`, it calls `premiumBlueprint(kind, format, canvas)` and `premiumSchema(...)`. On success it sets `schema.productType = TICKET_PRODUCT_TYPE` and returns. `premiumSchema` sets `template_id`, `templateVersion`, `productType: "TICKET_DESIGN"`, the template tokens, and the full locked variable list. The registry that feeds `isPremiumTemplateId` is `COLLECTION_MODULES` in `src/lib/ticketing-studio/catalog/registry.ts` (elite, live, arena, cinema, festival at this commit). Catalog `marketplace.payments` is already `"not-in-this-phase"` (`src/lib/ticketing-studio/catalog/types.ts`).
2. Starter. Otherwise it uses `TICKET_TEMPLATES` (concert, cinema, sports, theatre, festival, conference, vip), builds a `ticket-studio` schema, and sets `productType: TICKET_PRODUCT_TYPE`. Starter schemas have no `template_id` and no `templateVersion`. Compact starter layouts draw only holder, event, gate, seat, and class, but `schema.variables` still lists every locked field plus `{{qr_credential}}`.

Both branches run blocks through `clampBlock`. For a QR, clamp forces `locked: true`, `variable: "{{qr_credential}}"`, and deletes `content`. It does not clear `motion`. An animated QR can therefore survive the draft reader. This publisher rejects that QR instead of repairing it.

`changeFormat` rebuilds via `createTicketSnapshot` and carries `artwork` and `sponsor` content onto the new design. Those keys are the editable design assets. `patchBlock` refuses content and variable edits when a block is locked, is a QR, or uses a locked variable.

### Locked variables and the preview QR

`LOCKED_TICKET_FIELDS` in `model.ts`:

| Key | Variable |
| --- | --- |
| holder | `{{ticket_holder}}` |
| event | `{{event_title}}` |
| venue | `{{venue}}` |
| date | `{{event_date}}` |
| gate | `{{entry_gate}}` |
| section | `{{section}}` |
| row | `{{row}}` |
| seat | `{{seat}}` |
| class | `{{ticket_class}}` |

The QR variable `{{qr_credential}}` is locked as well. `readTicketDesignDocument` throws unless some block is `type === "qr"`, `locked === true`, and `variable === "{{qr_credential}}"`. Its forbidden keys are exactly `price`, `ticketOrderId`, `admissionToken`, `ledgerId`, `paymentId`, `ownerId`, and `inventory`.

`FORBIDDEN_KEYS` does not include `inventoryState`. The `Ticket` model uses `inventoryState` for sales inventory. This publisher rejects the studio set and any key that is `inventory` or starts with `inventory`.

The preview payload is not stored on the block. `GET src/app/api/ticketing/studio/qr/route.ts` always renders `TICKET_QR_PREVIEW_PAYLOAD`. `isTicketDesignPreviewPayload` treats that string, including when it is embedded in a longer string, as a design preview. `src/lib/qr/__tests__/parse-qr-payload.test.ts` expects `parseQrToken` to return null for the sentinel and for a verify URL that contains it. `src/lib/ticketing-studio/__tests__/preview-qr.test.ts` decodes the PNG back to `celeventic-ticket-design-preview` and expects `qrService.verifyQr` to return `not_found` / `INVALID` without a guest, ticket, or `admittedAt`.

`syntheticTicketContext().qr_credential` is `synthetic-preview-credential`. That string is sample copy for `personalizeText` in `src/lib/template-variables.ts`. It is not the QR image payload. This phase rejects it.

Decorative `motion: "glow"` is legal on non-QR blocks (live templates). `motion` on a QR block, `animated: true`, or QR content that contains `.gif`, `.apng`, or `animated` is an animated QR and is rejected. A QR with any content, or `visible: false`, is rejected because the face would no longer be the empty preview placeholder.

### Sales-page eye icon is a different feature

`src/components/dashboard/ticketing-studio-client.tsx` `togglePublish` looks at `ticket.status === "PAID"` and `PATCH`es `/api/tickets/:id` with `publish` or `unpublish`. The control title is "Publish to sales page" / "Unpublish". `src/services/tickets/ticket.service.ts` `publishTicket` sets `Ticket.status` to `PAID`, and `unpublishTicket` sets `PENDING`. `getPublicEventTickets` then lists `status: "PAID"`.

That flag is sales visibility for an offer. It is not a studio design snapshot, not an event binding, and not holder personalization. This phase does not call it and does not change it.

## What a later integration lead wires

This phase does not add a registry import, a route, or a draft action.

1. Load the draft with the existing draft service (`getTicketDraft`). Pass `document.snapshot` to `publishDesign`. Do not pass the whole `TicketDesignDocument` or the `StudioProject` row.
2. Build `eventBinding` on the server from the event record (`eventId`, title, venue, and the date string the face should show). Do not take title, venue, or date from organizer or holder input at publish time. This module does not format time zones.
3. Persist the frozen revision somewhere other than the editable draft. `StudioProject.config` stays the working design. Do not add that store in `prisma/schema.prisma` until a schema change is explicitly scheduled. Version stays 1 until a later phase defines republish.
4. On a later issuance step, load the holder record from the backend and call `personalize`. Render the map onto a copy of `published.snapshot`. Do not write the filled copy back onto the design. Leave `artwork` and `sponsor` block content as published.
5. Keep using `GET /api/ticketing/studio/qr` and `TICKET_QR_PREVIEW_PAYLOAD` for the image. Do not pass `Ticket.qrToken`, an admission token, or `syntheticTicketContext().qr_credential` into `personalize`.
6. Leave `COLLECTION_MODULES` to the catalog lead. A new collection does not require a change in this module.
7. Leave `togglePublish` / `publishTicket` alone. Publishing a face must not set `Ticket.status` to `PAID` and must not decrement `soldCount`.

`readTicketDesignDocument` still coerces a QR through `clampBlock` (forces the variable, deletes content, keeps `motion`). Call `publishDesign` on the snapshot that will actually be frozen. Do not assume the draft reader removed an animated QR.

## Explicit non-goals

- No payment capture, price, `paymentId`, or ledger write. `payments` is `not-in-this-phase`.
- No inventory decrement, `inventoryState` change, or `soldCount` update.
- No admission token, guest pass, or check-in.
- No live QR credential and no issuance of `Ticket.qrToken`.
- No Prisma migration and no change to `StudioProject` or `Ticket`.
- No catalog registry edit, studio UI edit, draft route, or sales-page publish change.

## Blocked here

These stay untouched so the catalog branch can merge cleanly:

- `src/lib/ticketing-studio/catalog/**`
- `src/lib/ticketing-studio/model.ts`
- `src/components/ticketing-studio/**`
- `src/components/template-engine/**`
- `src/app/api/ticketing/studio/**`
- `prisma/schema.prisma` and migrations
- `package.json`
- `docs/engineering-tracker.md`

A route and a draft action under the studio API are a later lead's job. They are not implemented here.

## Phase 3 connection

Phase 3 keeps this module pure. `personalize()` still rejects any caller-supplied credential other than `celeventic-ticket-design-preview`. `renderIssuedCredential()` overlays a server-loaded admission token at draw time and does not write it back onto the face.

Persistence uses new `StudioProject` rows, not new tables:

- `TICKET_DESIGN_REVISION` freezes the saved draft snapshot. A later edit creates another row.
- `TICKET_DESIGN_ASSIGNMENT` binds one revision to an event and ticket class the organizer owns. The event title, venue, and date come from the event record.
- `TICKET_DESIGN_ISSUED` stores a copy of that face plus the holder variable map. `{{qr_credential}}` in that JSON stays the preview sentinel.

The admission token is minted with `qrService.createTicketQr`. That existing path stores it on `QrCode` and `Ticket.qrToken`. It does not change `Ticket.status` or `soldCount`. `GET /api/ticketing/studio/qr` is unchanged. `GET /api/ticketing/studio/issued/:id/qr` draws the verify URL for that `QrCode` only. Sales-page publish (`Ticket.status = PAID`) is not used.
