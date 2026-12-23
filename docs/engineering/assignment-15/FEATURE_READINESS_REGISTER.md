# 2. Feature readiness register

**Rule:** source or UI existing is not completion. Classification is for **Release B** onto existing production, not a new customer platform.

Calling stays disabled. Live money stays gated. Palm matching stays gated.

| Area | In production BUILD `998b841` | In integration source | Classification | Notes |
|---|---|---|---|---|
| Public site / navigation | Live | Evolved | Requires regression testing | Home/guide/marketplace 200 |
| Auth customer/admin | Live but unauth `/dashboard` → `https://localhost:3001/...` | Release A + integration helpers | **Blocked** until Release A | Gate A |
| EventOS / events / guests / RSVP | Live (`events` 11, `guests` 648) | Evolved | Requires regression testing | Public `/invite/*` 200 |
| WeddingOS / FuneralOS / CorporateOS invitations | Live invite renderer | Contrast/i18n WIP | Requires regression testing | A14 contrast not on prod BUILD |
| Invitation Studio | Present on later source | Present | Requires regression testing | Not accepted on a prod RC |
| Ticketing / Ticket Studio | `/tickets/catalogue` **404** on production | Catalogue exists on preview | Incomplete on production | Preview A14-10 count 82 is catalogue modules, not issued stock. Production `tickets` table count **0** |
| QR admission / Universal Scanner | `/qr/<guest>` works; `/qr/scan` shows Invalid Link | `/qr/scan` → `/dashboard/scan` on A14 source | Requires regression testing | Alias broken on prod and preview BUILD |
| CeleYou / NFC | `/u/*` 200; `/n/<token>` 307 to `/card/<slug>` | Evolved | Requires regression testing | Physical NFC tap **NOT DEVICE VERIFIED** |
| CeleMe messaging / voice notes | Production `user_messages` **0** | Full CeleMe schema in integration | Requires database migration + configuration | Do not claim live CeleMe on current prod DB |
| CeleMe voice/video calling | Not a customer feature | Source preserved, flags fail closed | Intentionally deferred | Must remain hidden |
| MemoryBook | `memory_vaults` 1; **no** `memory_books` tables | Integration has MemoryBook tables | Requires database migration | Tables absent from migrate folders |
| Memory Vault | Tables present | Evolved | Requires regression testing | |
| Vendor Marketplace | `/marketplace` and vendor slug 200; Caterers API total 0 | Category alias fix on A14 source | Requires regression testing | |
| Template marketplace | Invitations catalogue 200 | Evolved | Requires regression testing | |
| Business / storefront | Limited on prod schema | Commerce tables only in integration | Requires database migration | Sandbox checkout must not be shown as live money |
| Wallet / payments | `payments` 36; webhook GET 405 | CelePay intents need new tables | Requires configuration + regression | Live Paystack not claimed |
| Pocket AI | Not in prod schema | Preview-gated | Incomplete / deferred | |
| Customer dashboards | Exist; protected routes redirect to localhost | — | **Blocked** on auth origin | |
| Admin Command Centre | `/admin` same localhost redirect | Evolved | **Blocked** on auth origin | |
| Notifications | Not re-accepted | — | Requires regression testing | |
| Localization EN/FR/zh | Partial on prod | Many HEAD strings uncommitted or unbuilt | Incomplete | CI missing i18n modules |
| Passkeys / WebAuthn | Preview providers include passkey; production providers do **not** | Tables missing from migrate history | Requires database migration | |
| CelePalm / CeleFind / CeleRewards | Not production-complete | Schema only in integration | Intentionally deferred or blocked | Matching/tracking gated |
| Security / ClamAV | Scanner running on this host | — | Requires regression testing | Production media path coupling not re-proven |
| Performance | Not benchmarked this pass | — | Requires regression testing | |

**Production-ready for a traffic switch today:** none of the Release B surfaces. Current production remains the live customer system, with a known auth-origin defect.
