# Founder Directive 13A — Calling deferral and voice messaging

**Status:** IMPLEMENTED — VERIFICATION PENDING  
**HEAD:** fail-closed codec/duration source closure on `integration/post-hetzner-migration`  
**Captured:** 2026-12-19T06:55:37Z  
**Preview:** `:3000` BUILD `je9djNHTy7CCdxEHKfR0Q` — stale relative to HEAD  
**Production:** `:3001` BUILD `GeUDPVA1srqOZmr7GsAjB` — protected, not mutated  

This artifact mirrors [`docs/engineering/assignment-13a/README.md`](../../docs/engineering/assignment-13a/README.md).

## Current evidence

| Check | Result | Status |
|---|---|---|
| Focused 13A / calling / voice / locale / synthetic suite | 36/36 assertions at 2026-12-19T02:43Z | AUTOMATED TEST VERIFIED |
| Isolated two-account voice-message service acceptance + 13A source gates | 17/17 at 2026-12-19T02:46Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale | 36/36 at 2026-12-19T02:50Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, Guide | 86/86 at 2026-12-19T02:54Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 40/40 at 2026-12-19T02:57Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 40/40 at 2026-12-19T02:59Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 41/41 at 2026-12-19T03:01Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:03Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:04Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:06Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:07Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:09Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:12Z | AUTOMATED TEST VERIFIED |
| Calling, 13A source gates, voice config, duration, voice service acceptance, locale, permissions | 42/42 at 2026-12-19T03:13Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1 calling unavailability | 55/55 at 2026-12-19T03:16Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 at 2026-12-19T03:17Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 at 2026-12-19T03:19Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage | 65/65 at 2026-12-19T03:20Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 at 2026-12-19T03:22Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 at 2026-12-19T03:24Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 at 2026-12-19T03:25Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 at 2026-12-19T03:26Z | AUTOMATED TEST VERIFIED |
| Calling, 13A, voice, locale, permissions, CM-1, Guide coverage, synthetic messaging | 67/67 at 2026-12-19T03:27Z | AUTOMATED TEST VERIFIED |
| Calling implementation files | Present and undeleted | VERIFIED in source |
| Customer inbox mounts call panel | No | VERIFIED in source |
| Preview unauthenticated calling GET | 401 | VERIFIED on stale preview |
| HEAD voice-config on preview | 404 because preview BUILD is stale | IMPLEMENTED — VERIFICATION PENDING |
| Isolated two-account persist/receive/deny/delete | Passed | AUTOMATED TEST VERIFIED |
| Authorized global message search | Recipient, outsider deny, group member find, deleted hide | AUTOMATED TEST VERIFIED |
| Two-account browser recording and physical-device recording | Not run | BLOCKED |
| Memory gate | swap 2077 MiB > 2048. Production `:3001` was not touched. | REFUSE compile |
| Scoped 13A commit | `90adcc7ae3e9b8f91fe56a4aa565ae96cad24aa7` | VERIFIED in source |
| Focused 13A / calling / voice duration / voice config after codec fail-closed | 42/42 at 2026-12-19T06:55:15Z | AUTOMATED TEST VERIFIED |
| Voice duration decode | Real 2-second WebM fixture measured; client-only duration rejected | AUTOMATED TEST VERIFIED |
| Unknown codec / disallowed codec / missing server duration | Rejected | AUTOMATED TEST VERIFIED |
| Source Permissions-Policy | `microphone=(self)` | VERIFIED in source |
| Preview Permissions-Policy | stale BUILD still sends `microphone=()` | IMPLEMENTED — VERIFICATION PENDING |
| Production | untouched | NOT APPLICABLE |

Calling classification: **DEFERRED — NOT AVAILABLE TO CUSTOMERS**

Do not claim commercial completion without HEAD preview, two-account, and physical-device evidence. Do not deploy automatically.
