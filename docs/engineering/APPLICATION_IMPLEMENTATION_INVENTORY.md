# Application implementation inventory

Recorded 2026-12-28 on `local/mac-consolidated-candidate`. Statuses are honest. Page load is not design acceptance.

| Application | Route | Transformation | Functionality | Status |
|---|---|---|---|---|
| Super-app home | `/dashboard` | Greeting, families, activity, reminders, recommendations from real account data | Unified consumer shell | IMPLEMENTED — VERIFICATION PENDING |
| CeleYou & CeleID | `/dashboard/celeid` | Identity hub plus family navigation | Real card and device queries; verification gated | IMPLEMENTED — VERIFICATION PENDING |
| CelePay & CeleWallet | `/dashboard/celepay` | Finance family navigation | Sandbox wallet; live money gated | PARTIAL |
| Gift wallet | `/dashboard/gifts` | Finance family navigation | Existing gift wallet | PARTIAL |
| CelePalm | `/dashboard/celeid/celepalm` | Identity family navigation | Consent and enrollment; matching gated | PARTIAL |
| CeleFind | `/dashboard/celefind` | Intelligence family navigation; localized discovery chips | No fabricated locations | PARTIAL |
| CeleMe | `/dashboard/messages` | Intelligence family navigation | Existing messaging; live calls gated | PARTIAL |
| CelePocket | `/dashboard/celepocket` | Intelligence family navigation | Local memory and tasks; remote models off | PARTIAL |
| CeleMarket | `/celemarket`, `/dashboard/celemarket` | Commerce family navigation | Existing catalogue and workspace | PARTIAL |
| EventOS | `/dashboard/events` | Events family navigation | Existing event operations | PARTIAL |
| Invitations | `/dashboard/invitations` | Events family navigation | Existing invitation studio | PARTIAL |
| Ticketing | `/dashboard/tickets` | Events family navigation | Existing catalogue | PARTIAL |
| Seating | `/dashboard/seating` | Events family navigation | Existing seating studio | PARTIAL |
| Studio Editor | `/dashboard/design-studio` | Creative family navigation | Existing studio | PARTIAL |
| Memory Vault | `/dashboard/memory` | Memories family navigation | Existing vault | PARTIAL |
| MemoryBook | `/studio/memorybook` | Memories family navigation | Fulfillment remains gated | PARTIAL |
| CeleRewards | `/dashboard/celerewards` | Memories family navigation | Points stay separate from wallet funds | PARTIAL |
| Admin Command Center | `/admin` | Localized command header | Existing authorization and analytics | PARTIAL |

Visual acceptance screenshots for this transformation are **NOT VERIFIED**. Production remains **NO-GO**.
