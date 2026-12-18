# CELEVENTIC — CeleMe Engineering Acceptance Record

**Reporting period:** 18 December 2026  
**Parent company:** Aura Group Innovative (AGI)  
**Workstream:** CELEME — Communication and Connectivity  
**Captured at:** 2026-12-18T16:00:24Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Git checkpoint:** `9000d8dfb0d06dfe23916b9adc5a94faaf3122f4` plus uncommitted working-tree corrections listed below  
**Preview:** port 3000, BUILD_ID `je9djNHTy7CCdxEHKfR0Q` (not this source tree)  
**Production:** port 3001, BUILD_ID `GeUDPVA1srqOZmr7GsAjB`, commit `998b84157e11` — left undisturbed  

Classifications: **VERIFIED** · **IMPLEMENTED — VERIFICATION PENDING** · **PARTIAL** · **BLOCKED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

CeleMe is **not complete**. Multi-client real-time acceptance and calling acceptance were not executed. End-to-end encryption is not implemented and is not claimed. Calls remain unavailable.

Existing realtime infrastructure is authenticated SSE over the durable outbox (`/api/v2/realtime/stream`). No new realtime dependency was added.

---

## 1. Existing functionality

| Feature | Classification | Evidence |
|---|---|---|
| Unauthenticated inbox | **VERIFIED** (browser + HTTP, existing preview) | `/dashboard/messages` → login; `GET /api/messages` → 401 |
| Private conversations | **IMPLEMENTED — VERIFICATION PENDING** | `UserMessage` threads; `getThread` requires participant |
| Group conversations | **IMPLEMENTED — VERIFICATION PENDING** | `CeleMeGroup` / `CeleMeGroupMember`; membership asserted |
| Message persistence | **IMPLEMENTED — VERIFICATION PENDING** | Prisma `UserMessage` |
| Inbox / thread pagination | **IMPLEMENTED — VERIFICATION PENDING** | `GET /api/messages` pages inbox and thread windows |
| Group list pagination | **IMPLEMENTED — VERIFICATION PENDING** | Source now pages memberships (limit 50). Client still reads `data.items` |
| Real-time messaging | **IMPLEMENTED — VERIFICATION PENDING** | SSE hook `useCeleMeRealtime`. Multi-client acceptance not run |
| Delivery / read on DM open | **IMPLEMENTED — VERIFICATION PENDING** | Opening a DM marks recipient rows read and sets `deliveredAt` |
| Unread counts | **IMPLEMENTED — VERIFICATION PENDING** | Inbox aggregation uses `isRead` / group cursor |
| Typing indicators | **IMPLEMENTED — VERIFICATION PENDING** | Source now requires thread access and a real peer/member. Not multi-client tested |
| Optional presence | **IMPLEMENTED — VERIFICATION PENDING** | Presence route honours `shareOnlinePresence` and blocks |
| Replies | **IMPLEMENTED — VERIFICATION PENDING** | `replyToMessageId` on send |
| Reactions | **IMPLEMENTED — VERIFICATION PENDING** | Access checked before toggle |
| Edit / delete | **IMPLEMENTED — VERIFICATION PENDING** | Sender-only delete; edit route exists |
| Forwarding | **NOT IMPLEMENTED** | No forward API or control found |
| Search | **IMPLEMENTED — VERIFICATION PENDING** | Thread search requires membership / participation; capped take |
| Pin / mute / archive | **IMPLEMENTED — VERIFICATION PENDING** | Prefs now require thread access |
| Photo / video / document upload | **IMPLEMENTED — VERIFICATION PENDING** | Upload-first `/api/v2/media/upload`, progress in client |
| Voice notes | **IMPLEMENTED — VERIFICATION PENDING** | `MediaRecorder` path in messages client |
| Attachment access control | **IMPLEMENTED — VERIFICATION PENDING** | Messaging attachments use `assertAttachmentAccess` |
| Block / report | **IMPLEMENTED — VERIFICATION PENDING** | Report now requires access to the cited message or thread |
| Privacy settings | **PARTIAL** | Messaging policy and presence sharing exist on ecosystem privacy |
| Multi-device sync | **IMPLEMENTED — VERIFICATION PENDING** | SSE + persistence; not verified with two clients |
| Business / event communication | **PARTIAL** | Event chat and lead reply exist beside CeleMe inbox |
| Authorized announcements | **PARTIAL** | Admin can send a user message via `/api/admin/messages`; not a broadcast product |
| Voice / video / group calling | **NOT IMPLEMENTED** | `POST /api/messages/calls` → 501 `CM4_INFRASTRUCTURE_REQUIRED` after auth. Unauthenticated → 401 **VERIFIED** |
| Call history | **NOT IMPLEMENTED** | Follows calling |
| End-to-end encryption | **NOT IMPLEMENTED** | Not advertised |
| CelePay request / invoice in chat | **NOT IMPLEMENTED** | Chat must not authorize payment |
| CelePocket-assisted chat | **NOT IMPLEMENTED** as a permissioned assistant in thread |
| Call button honesty | **IMPLEMENTED — VERIFICATION PENDING** | Source label “Calls unavailable”. Preview BUILD may still show older chrome |
| EN / FR / zh call unavailability | **IMPLEMENTED — VERIFICATION PENDING** | `ecosystem.messages_calls_unavailable*` in catalogs |

## 2. Missing functionality

- Forwarding
- Working voice, video, and group calls, plus call history
- End-to-end encryption
- In-thread CelePay confirmation workflow
- Permissioned CelePocket assistance
- Genuine multi-client realtime acceptance
- Calling acceptance on physical devices

## 3. Corrective implementation (this pass)

- Thread preferences now require conversation access before upsert.
- Safety reports that cite a message or thread now require the reporter to belong to that conversation.
- Typing events now require thread access and a real peer or group member.
- Group listing is paginated while preserving `items` for the existing client.
- Admin safety-report desk lists metadata and reporter details only; status changes are audited; message bodies are not loaded.
- Call control copy remains an honest unavailable state.
- Guide source states calls are unavailable, E2E is not claimed, and a chat message never authorizes a payment.

No simulated call was presented as connected. No new SFU or websocket dependency was added.

## 4. Changed files

- `src/app/dashboard/messages/messages-client.tsx`
- `src/services/messages/message.service.ts`
- `src/app/api/messages/groups/route.ts`
- `src/lib/i18n/extra-translations.ts`
- `src/lib/i18n/zh-messages.ts`
- `src/app/admin/page.tsx`
- `src/lib/celeventic-guide/catalog-completeness.ts`
- `src/app/api/admin/celeme/reports/route.ts` (new)
- `src/app/admin/celeme/page.tsx` (new)
- `src/app/admin/celeme/admin-celeme-client.tsx` (new)
- `src/services/messages/__tests__/celeme-safety-admin.test.ts` (new)

## 5. Database implications

- No migration in this pass.
- Existing models: `UserMessage`, `CeleMeGroup`, `CeleMeGroupMember`, `CeleMeThreadPreference`, `CeleMeUserBlock`, `CeleMeSafetyReport`, `CeleMePresence`, `CeleMeThreadReadState`, `CeleMeMessageReaction`.
- Admin report status updates write `celeme_safety_reports.status` and an `AuditLog` row.
- Destructive migration: **NOT APPLICABLE**.

## 6. Security architecture

- Session required for message APIs.
- DM thread open refuses a non-participant when the thread exists.
- Group operations assert membership; add/remove/profile require OWNER/ADMIN.
- Attachments for messaging require owner or current participant access.
- Reports cannot be filed against a conversation the reporter cannot open.
- Admins reviewing reports do not receive private message bodies.
- Calls refuse rather than simulate a session.
- Identity for send comes from the session, not a client-supplied sender id.

## 7. External dependencies

| Dependency | State |
|---|---|
| Existing SSE / outbox realtime | Present in source; multi-client acceptance pending |
| Call SFU / TURN | **BLOCKED** — CM-4 infrastructure not provisioned; not purchased |
| Media storage / screening | Existing upload pipeline |

## 8. Actual test results

| Suite | Result | Class |
|---|---|---|
| Message list window | Pass | Internal |
| CeleMe safety / admin source tests | Pass | Internal |
| Locale catalog includes new call keys | Pass | Internal |
| Combined set | 68/68 | Internal |
| tsc | exit 0 | Internal |
| Multi-client SSE conversation | Not executed | Real-time — pending |
| Calling | 501 path confirmed in source; unauth 401 on preview | Not a working call |
| Controlled Next build | **BLOCKED** by memory gate | Resource |

## 9. Browser evidence

Class: **browser, existing preview BUILD `je9djNHTy7CCdxEHKfR0Q`**.

- `/dashboard/messages` unauthenticated → login.
- `GET /api/messages` and `POST /api/messages/calls` unauthenticated → 401.
- `GET /api/admin/celeme/reports` → 404 on this older BUILD (route exists only in HEAD source).
- Signed-in send / receive / two-browser realtime: **not executed**.
- Screenshots: `messages-dash.png`, `guide-celeme.png`.

## 10. Administrative functionality

- New `/admin/celeme` report queue: paginated, status OPEN / REVIEWED / DISMISSED, audit on change.
- `unrestrictedPrivateMessages: false`; `messageBody: null`.
- Existing admin user-message send remains.
- Spam policy engine, service-health board, and incident workflow: **PARTIAL** / **NOT IMPLEMENTED**.
- Existing preview cannot show the new admin page until a gated rebuild.

## 11. Guide updates

Source `/guide/celeme` now states membership, block/report/mute/pin/archive, unavailable calls, no E2E claim, and no payment authorization from chat.

Preview still serves the previous Guide article. Guide FR/zh: **PARTIAL**.

## 12. Remaining blockers

- CM-4 calling infrastructure
- Multi-client realtime acceptance
- Forwarding
- Chat payment confirmation workflow
- HEAD rebuild blocked by memory gate
- Signed-in browser acceptance
- E2E encryption (must not be claimed)

## 13. Exact Git checkpoint

`9000d8dfb0d06dfe23916b9adc5a94faaf3122f4`. No commit and no push in this pass.

## 14. Verified build identity

Preview `je9djNHTy7CCdxEHKfR0Q`. Production `GeUDPVA1srqOZmr7GsAjB`. No verified HEAD BUILD_ID.

---

## 17-point completion report

1. **Existing issues identified:** Calls correctly 501 but needed honest labels; report/prefs/typing lacked conversation checks; no admin report desk; forwarding absent.
2. **Duplicates consolidated:** CeleMe remains the messaging owner. Event chat stays a separate event surface.
3. **Features preserved:** Inbox, groups, attachments, reactions, replies, SSE, block/report.
4. **Functionality improved:** Authorization on prefs, reports, and typing; group pagination; admin report metadata.
5. **New functionality implemented:** Admin safety-report desk. Calls still unavailable.
6. **Admin updated:** `/admin/celeme` without private bodies.
7. **Guide updated:** Source catalog.
8–10. **EN / zh / FR:** Call unavailability keys added. Broader messages chrome still mixed — **PARTIAL**.
11. **Security:** Unauthenticated refusal verified. Membership checks added in source; runtime DB tests pending.
12. **Cross-service:** Chat does not move money. CelePay confirmation in thread not implemented.
13. **Browser:** Login wall and unauthenticated APIs on existing preview only.
14. **Performance:** Inbox, thread, media, search, and groups are bounded. Contacts remain capped.
15. **Screenshots:** `messages-dash.png`.
16. **Commit / preview:** `9000d8df` / `je9djNHTy7CCdxEHKfR0Q`.
17. **Remaining:** Calls, forwarding, multi-client proof, rebuild, signed-in acceptance.
