# Founder Directive 13A — Calling deferral and voice messaging

**Status:** IMPLEMENTED — VERIFICATION PENDING  
**HEAD:** fail-closed codec/duration source closure on `integration/post-hetzner-migration`  
**Captured:** 2026-12-19T06:55:37Z  
**Preview:** `:3000` BUILD `je9djNHTy7CCdxEHKfR0Q` — stale relative to HEAD  
**Production:** `:3001` BUILD `GeUDPVA1srqOZmr7GsAjB` — protected, not mutated  

Assignment 13 remains **QUEUED — not started** as a full CeleMe transformation. Directive 13A is a founder-authorized CeleMe commercial-release change for calling deferral and voice messaging only.

## Founder decision

Real-time audio calling, video calling, group calling, and screen sharing are removed from the current customer-facing CeleMe scope.

Classification: **DEFERRED — NOT AVAILABLE TO CUSTOMERS**

Voice recording and asynchronous voice messaging remain current-release capabilities.

## Calling flags

| Flag | Current integration value | Role |
|---|---|---|
| `CELEME_CALLS_ENABLED` | `false` | Existing calling flag. Necessary later, not sufficient now. |
| `CELEME_CALLS_FOUNDER_ACTIVATION` | unset | Must be `APPROVED` before customer calling can open. Ordinary admin cannot set this through `/admin/celeme`. |

Missing or invalid calling configuration fails closed. Authenticated GET capability, history, pending, recover, and POST invite/signal return 501 while deferred, with no ICE servers and no TURN/SFU provider status. The preserved call service also fails closed on invite, accept, reject, hangup, signaling, pending, recover, and history, so a modified request cannot open a call session or issue a call notification while calling is deferred. The customer realtime stream withholds `celeme.call.*` events while calling is deferred. Historical call rows stay stored.

## Preserved calling implementation

Preserved, not deleted:

- `src/components/messages/celeme-call-panel.tsx`
- `src/services/messages/call.service.ts`
- `src/lib/celeme/call-capability.ts`
- `src/lib/celeme/turn-credentials.ts`
- `src/app/api/messages/calls/route.ts`
- `CeleMeCallSession` and related outbox events
- Existing calling tests

The customer inbox no longer mounts the call panel, so ordinary messaging does not initialize WebRTC, fetch call history, or request calling permissions. Historical call records remain in the database and are not shown in customer calling UI.

## Voice messaging

Implemented in source:

- Hold or tap to record, hands-free stop, pause/resume where `MediaRecorder` supports it, including live waveform updates after resume, tap or slide-left cancel, duration limit, a live waveform that refreshes every 100 ms, and a 32 kbps recording target when the browser honors `audioBitsPerSecond`
- Preview before send; delete and rerecord. The recording stays local until Send, then uploads through `/api/v2/media/upload` with `purpose=voice`
- Persisted upload through `/api/v2/media/upload` with `purpose=voice`
- Server checks availability, MIME allowlist, size, codec, and a server-measured duration. Codec and format must be identified by host FFmpeg/ffprobe inspection under a 5-second timeout and duration cap. Decoded duration is preferred. Container duration is accepted only after that inspection identifies the recording. Unknown or disallowed codecs are rejected. Client-reported duration is not authoritative. If codec or duration cannot be verified, the upload is rejected.
- Runtime hosts that accept voice messages need `ffmpeg` and `ffprobe`. This integration host has FFmpeg 6.1.1. GitHub CI does not currently install those tools.
- Historical voice waveforms load only after playback starts
- Authorized download uses the existing private-media route with `download=1`
- Failed uploads can be retried from the same file; failed sends retry the same attachment so a duplicate message is not created
- Retrying a send with the same attachment reuses the existing message
- A client `clientMessageId` reuses the existing `EcosystemOutboxEvent.idempotencyKey` so a retried text or voice send does not create a second row
- Lead-thread replies now keep the same attachment and nonce fields
- Playback: play/pause, seek, remaining duration, 1x/1.5x/2x, exclusive playback, loading/error retry
- Admin `/admin/celeme` can persist voice availability, duration, size, allowed formats, and retention days through `/api/admin/celeme/settings`
- Admin settings also report stored messaging audio asset count and total bytes from existing `PrivateMediaAsset` rows. No commercial storage allowance was invented.
- Customer microphone stays hidden until `/api/messages/voice-config` succeeds. Missing or failed configuration fails closed.
- Deleting the last remaining message that references a messaging attachment retires that `PrivateMediaAsset`. Forwarded copies keep the asset available.
- Voice uploads honor configured retention on existing `PrivateMediaAsset.retentionUntil`
- Transcription and translation remain off. Private recordings are not sent to external AI providers.
- Customer Guide, journey, assistant, and storyboard copy describe messaging and voice notes without advertising calling.
- Conversation actions used with voice messages — reply, forward, react, star, pin, edit, delete, search, attach, delivery status, upload/send notices, and playback speed — are localized in EN / FR / 简体中文.
- Remaining CeleMe inbox chrome — compose, gallery, group admin, presence, block/report, and conversation preference notices — is also localized in EN / FR / 简体中文.
- Source `Permissions-Policy` allows `microphone=(self)` so voice notes can request the microphone. The running preview BUILD still sends `microphone=()`.
- Private-media uploads are rate-limited per signed-in user. The inbox localizes the 429 notice in EN / FR / 简体中文.
- Admin CeleMe report rows use localized thread and message labels.
- Message-level star and pin reuse existing `CeleMeMessageReaction` rows with reserved marks. No schema migration.
- Switching or leaving a conversation remounts the recorder, aborts an in-flight upload, clears pending attachments, and pauses playback so microphone and audio resources are released.
- Invalid stored voice configuration fails closed by disabling voice messages. A missing setting still uses the documented defaults.
- Recordings that exceed the configured maximum size are rejected before preview. Voice upload errors are localized in EN / FR / 简体中文.
- Inbox previews, thread search hits, and CeleMe message notifications localize the stored `Voice message · Ns` body. Message notification titles and CeleMe report details are also localized in EN / FR / 简体中文.
- The recorder and attachment picker honor the admin-configured allowed audio formats. Audio attach choices are omitted while voice messages are disabled.
- Recording fails closed without requesting a lasting microphone stream when no allowed format is supported. Permission denial and unsupported recording are reported separately. Voice files use the matching `.webm`, `.m4a`, `.ogg`, or `.mp3` extension.
- Send failures, including the message rate limit, are localized in EN / FR / 简体中文. Leaving the inbox aborts an in-flight upload. On small screens the conversation pane follows `visualViewport` so the composer stays usable when the keyboard opens.
- Remaining inbox action errors — share draft, forward, edit, create group, add member, leave group, gallery, start conversation, reactions, CeleYou return-token reasons, and unsafe upload rejects — are localized in EN / FR / 简体中文. Unmapped API errors fall back to the localized action failure instead of showing a raw English API string.
- Playback retry reloads both the audio element and the decoded waveform after a playback or waveform failure.
- Admin `/admin/celeme` localizes the deferred calling registry, report statuses, and settings-save failures in EN / FR / 简体中文.
- Stored `Voice message · Ns` and `(attachment)` bodies are localized in inbox previews, thread search, message bubbles, notifications, and global search. Guide coverage notes no longer advertise calling as a customer capability.
- Global search uses `messageService.searchAuthorizedMessages`, so only non-deleted direct messages the signed-in person sent or received, and group messages from groups they currently belong to, are returned. Hits open the matching CeleMe thread.
- Global search group labels, result counts, and the search placeholder are localized in EN / FR / 简体中文 and mention messages as a searchable CeleMe surface.
- Outgoing and incoming conversation bubbles are visually distinct. Inbox timestamps follow EN / FR / 简体中文 locale. The customer inbox ignores `celeme.call.*` realtime events.
- Audio attachments now measure duration in the browser and upload as voice messages. Audio without a measured or reported duration is rejected.
- The notifications page, header bell, and home notifications panel localize CeleMe message titles and voice bodies, follow EN / FR / 简体中文 locale, and hide deferred calling notifications.
- The notification service withholds deferred calling notifications from customer list, unread counts, direct fetch, mark-read, mark-all-read, delete, and clear-all, and refuses to create new calling notifications while calling is deferred. Customer notification surfaces also hide calling notices by type. Historical rows stay stored.

Safe defaults, not commercial prices: enabled, 120 seconds, 10 MiB, `audio/webm|mp4|ogg|mpeg`.

## Modified file inventory

Modified:

- `.env.runtime.template`
- `src/app/admin/celeme/admin-celeme-client.tsx`
- `src/app/api/messages/calls/route.ts`
- `src/app/api/notifications/route.ts`
- `src/app/api/search/route.ts`
- `src/app/api/messages/route.ts`
- `src/app/api/v2/media/[attachmentId]/route.ts`
- `src/app/api/v2/media/upload/route.ts`
- `src/app/api/v2/realtime/stream/route.ts`
- `src/app/dashboard/messages/messages-client.tsx`
- `src/app/dashboard/messages/page.tsx`
- `src/app/dashboard/notifications/page.tsx`
- `src/components/ecosystem/home-notifications.tsx`
- `src/components/layout/global-search.tsx`
- `src/components/notifications/notification-bell.tsx`
- `src/components/messages/voice-attachment-player.tsx`
- `src/lib/celeme/__tests__/call-capability.test.ts`
- `src/lib/i18n/extra-translations.ts`
- `src/lib/i18n/zh-messages.ts`
- `src/lib/celeme/call-capability.ts`
- `src/lib/celeventic-guide/catalog-completeness.ts`
- `src/lib/celeventic-guide/coverage-matrix.ts`
- `src/lib/celeventic-guide/catalog.ts`
- `src/lib/celeventic-guide/guest-catalog.ts`
- `src/lib/celeventic-guide/guide-assistant-knowledge.ts`
- `src/lib/celeventic-guide/platform-journey.ts`
- `src/lib/celeventic-guide/search.ts`
- `src/lib/celeventic-guide/storyboards/index.ts`
- `src/lib/celeventic-guide/__tests__/guide-assistant.test.ts`
- `src/lib/celeventic-guide/__tests__/guide-completeness.test.ts`
- `src/lib/celeventic-guide/__tests__/guide-platform.test.ts`
- `src/lib/celeventic-guide/__tests__/invite-guest-help-fab.test.ts`
- `src/lib/commercial/readiness-registry.ts`
- `src/lib/ecosystem/private-media.ts`
- `src/lib/i18n/default-translations.ts`
- `src/quality/route-inventory.json`
- `src/services/messages/__tests__/celeme-synthetic-acceptance.test.ts`
- `src/services/messages/call.service.ts`
- `src/services/messages/message.service.ts`
- `src/services/notifications/notification.service.ts`

Added:

- `docs/engineering/assignment-13a/README.md`
- `artifacts/assignment-13a/README.md`
- `src/app/api/admin/celeme/settings/route.ts`
- `src/app/api/messages/voice-config/route.ts`
- `src/components/messages/celeme-voice-recorder.tsx`
- `src/lib/celeme/notification-copy.ts`
- `src/lib/celeme/voice-config.ts`
- `src/lib/celeme/voice-duration.ts`
- `src/lib/celeme/__tests__/directive-13a.test.ts`
- `src/lib/celeme/__tests__/voice-config.test.ts`
- `src/lib/celeme/__tests__/voice-duration.test.ts`
- `src/lib/celeme/__tests__/voice-message-acceptance.test.ts`

Preserved undeleted:

- `src/components/messages/celeme-call-panel.tsx`
- `src/lib/celeme/turn-credentials.ts`
- `CeleMeCallSession`

No destructive migration.

## Evidence

| Check | Result | Status |
|---|---|---|
| Locale, calling, 13A source gates, voice config, duration, synthetic CeleMe acceptance | 36/36 assertions on 2026-12-19T02:43Z; test runner hung after completion and was stopped | AUTOMATED TEST VERIFIED |
| Isolated two-account voice-message service acceptance + 13A source gates | 17/17 on 2026-12-19T02:46Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale | 36/36 on 2026-12-19T02:50Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, Guide | 86/86 on 2026-12-19T02:54Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 40/40 on 2026-12-19T02:57Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 40/40 on 2026-12-19T02:59Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 41/41 on 2026-12-19T03:01Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:03Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:04Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:06Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:07Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:09Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:12Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 on 2026-12-19T03:13Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1 calling unavailability | 55/55 on 2026-12-19T03:16Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 on 2026-12-19T03:17Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 on 2026-12-19T03:19Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 on 2026-12-19T03:20Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 on 2026-12-19T03:22Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 on 2026-12-19T03:24Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 on 2026-12-19T03:25Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 on 2026-12-19T03:26Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 on 2026-12-19T03:27Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice duration decode, voice service acceptance, synthetic messaging | 66/66 on 2026-12-19T06:10Z | AUTOMATED TEST VERIFIED |
| Scoped locale catalog against HEAD defaults plus 13A keys | 4/4 on 2026-12-19T06:10Z | AUTOMATED TEST VERIFIED |
| Focused 13A / calling / voice duration / voice config after codec fail-closed | 42/42 on 2026-12-19T06:55:15Z | AUTOMATED TEST VERIFIED |
| Real WebM duration decode | 2-second Opus fixture measured between 1.5s and 3s | AUTOMATED TEST VERIFIED |
| Unknown codec with container duration | Rejected; server duration withheld | AUTOMATED TEST VERIFIED |
| Disallowed FLAC-in-Ogg codec | Rejected by the MIME codec allowlist | AUTOMATED TEST VERIFIED |
| Client-only duration without server measurement | Rejected | AUTOMATED TEST VERIFIED |
| Missing server duration | Rejected | AUTOMATED TEST VERIFIED |
| Preview unauthenticated `GET /api/messages/calls` | 401 | VERIFIED on stale preview |
| Preview `/dashboard/messages` and `/admin/celeme` | 307 to login | VERIFIED route exists |
| HEAD inbox UI on preview | Preview BUILD predates 13A source; `GET /api/messages/voice-config` is 404 on that BUILD | IMPLEMENTED — VERIFICATION PENDING |
| Two-account voice persist/receive/react/forward/deny/delete | Isolated sqlite service test passed | AUTOMATED TEST VERIFIED |
| Authorized global message search | Recipient finds voice notes; outsiders do not; group members find group voice notes; deleted notes stay hidden | AUTOMATED TEST VERIFIED |
| Two-account record/send/play browser journey | Not run on HEAD preview | BLOCKED by memory gate / stale preview |
| iPhone Safari / Android Chrome recording | Not run | BLOCKED |
| Authenticated calling POST rejection on live HEAD | Source rejects; HEAD not promoted | IMPLEMENTED — VERIFICATION PENDING |
| Memory gate | available 12292 MiB; swap 2077 MiB; REFUSE compile. Production `:3001` was not touched. | BLOCKED |
| Scoped 13A commit | `90adcc7ae3e9b8f91fe56a4aa565ae96cad24aa7` | VERIFIED in source |
| Fresh 13A BUILD_ID | Not compiled | BLOCKED |
| Source Permissions-Policy | `microphone=(self)` in `next.config.ts` | VERIFIED in source |
| Preview Permissions-Policy | stale BUILD still sends `microphone=()` | IMPLEMENTED — VERIFICATION PENDING |
| Production mutation | None | NOT APPLICABLE |

## Database compatibility

No schema migration. `CeleMeCallSession` rows remain. Voice messages continue to use `UserMessage.attachmentId` and `PrivateMediaAsset`. Admin voice settings use existing `AdminSetting` key `celeme.voice.config`. Send retries reuse existing `EcosystemOutboxEvent.idempotencyKey`.

## Outstanding defects

- D13A-01: HEAD is not live on preview because swap 2983 MiB refuses compile. Browser star, pin, download, retry, nonce, localized inbox chrome, pause/resume waveform, compressed recording, upload rate limiting, conversation-change resource release, preview-before-send, localized voice previews, admin-configured audio formats, recorder permission handling, localized send errors, remaining inbox action-error localization, playback retry, deferred calling GET 501, localized admin calling registry, mobile keyboard layout, fail-closed microphone, deleted-audio retirement, deferred calling-event filtering, membership-safe global message search, localized search chrome, distinct outgoing bubbles, locale-aware timestamps, duration-required audio attachments, localized notification surfaces, and server-side calling-notification withhold remain pending. The stale preview BUILD still sends `microphone=()`, which would block recording until HEAD is promoted.
- D13A-02: Isolated two-account voice persist/receive/deny/delete/star/pin passed. Browser recording and playback on HEAD remain BLOCKED.
- D13A-03: Physical-device recording and playback BLOCKED.
- D13A-04: Message-level star and pin are implemented in source via existing reactions. HEAD preview acceptance remains pending.
- D13A-05: Transcript search is NOT IMPLEMENTED because transcription stays off.
- D13A-06: Client-reported duration is no longer accepted on its own. Server inspection must identify codec and format. Decoded duration is preferred. Container duration is accepted only after that identification. Unknown codec, disallowed codec, and missing server duration are rejected. Isolated tests decoded a real 2-second WebM fixture and rejected a malformed payload. Browser and device duration acceptance remain pending. Hosts that cannot identify codec or duration fail closed.
- D13A-07: Attachment, voice, and text retries now reuse an existing message in source. HEAD preview acceptance remains pending.
- D13A-08: Calling remains unfinished for future activation: TURN/SFU, device media, security, and founder approval.
- D13A-09: Admin voice settings do not invent subscription prices or commercial storage allowances. Subscription entitlements remain unapproved.

## Future calling activation

Calling may be reconsidered only after founder approval, verified infrastructure, provider configuration, security acceptance, physical-device testing, actual audio and video transmission, performance acceptance, and an approved production release. An administrator toggle is not sufficient.

Do not deploy automatically.
