# UX-1 — Unified Super App Experience Transformation  
## UX-1A Live Audit + UX-1B Design Preparation (Approval Gate)

| Field | Value |
|---|---|
| **Workstream** | CELEVENTIC UX-1 |
| **Phase** | **UX-1A / UX-1B only** — stop at approval gate |
| **Date** | 2026-12-05 |
| **Branch (local/feature)** | `feature/celeventic-unified-ecosystem` @ `3474ce6d` |
| **Live production** | `www.celeventic.com` @ `998b8415` (Hostinger, SQLite, PM2 `:3001`) |
| **Authority** | Owner master directive — Global Super App Transform |
| **Forbidden this gate** | Deploy · merge to main · flag flips · prod DB changes · live money · AWS apply · large local builds |

**Extends (do not duplicate):**

- `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md`
- `docs/architecture/PHASE0_UNIFIED_ECOSYSTEM_AUDIT_AND_ARCHITECTURE.md`
- `docs/audits/ECOSYSTEM_PRODUCTION_INTEGRATION_AUDIT_2026-12-05.md`
- `docs/audits/ECOSYSTEM_AUDIT_OWNER_BRIEF_2026-12-05.md`
- `docs/audits/ECOSYSTEM_SCREENSHOT_GAP_REMEDIATION.md`
- `docs/architecture/AWS0_MOB0_INFRASTRUCTURE_AND_MOBILE_ARCHITECTURE_REPORT.md`
- `packages/design-tokens`, `src/components/ecosystem/ecosystem-tokens.ts`

**Disk discipline:** Local volume ~5.6 GiB free. This pack is documentation-only.

---

## 0. Executive judgment (customer lens)

| Question | Answer |
|---|---|
| Have we shipped ecosystem *code* onto the event platform? | **Yes** (routes, hub, branding, sandbox CW lab, flags). |
| Have we delivered a unified Alipay/WeChat-class *consumer experience*? | **No.** |
| Primary gap | **Product shell + maturity + infra + honesty** — not “missing Git SHA alone.” |
| Correct next program | **UX-1** (shell + CX) **in parallel with** AWS-1 / MOB-1 — neither substitutes for the other. |

Success will be judged by **what customers can see, access, and complete** — not commits, routes, or architecture volume.

**Five mandatory gates for every product going forward:** Visual · Functional · Integration · Security · Production.

---

## 1. Live versus development comparison (Deliverable 1)

| Dimension | Live Hostinger | Feature / lab development |
|---|---|---|
| Commit | **`998b8415`** | **`3474ce6d`** (includes FCC readiness UI, integration operational status, CeleMe mobile split, admin IA) |
| Product DB | SQLite `production.db` | Same model locally; CW uses **isolated PG16** in lab only |
| CeleWallet ledger | **Unavailable** (`CELEWALLET_DATABASE_URL` missing) | Sandbox PG16 verified in Phase 10.2 evidence |
| Redis | Not evidenced for CW RL | Required for fail-closed PIN/transfer in prod NODE_ENV |
| Mobile bottom nav | **Legacy:** Home · Events · Marketplace · Messages · Profile | Unified shell **implemented**, flag **default OFF** |
| Ecosystem hub `/dashboard/ecosystem` | In build; **not primary home** | Intelligent home dock + product launcher exist |
| CeleMe | Branded inbox foundation | Same codebase; UX-1D still required for full product |
| CelePay / CelePocket | Not customer products | Spec / contracts only |
| Admin | EventOS-oriented sidebar (live) | Feature branch restructures toward Ecosystem Command Centre (**not on live yet**) |
| Integrations UI | Shows 0 connected / 9 not configured (DB-toggle bias on live build) | Feature branch distinguishes **env-operational** vs not configured |

**Health probe (read-only, 2026-12-05):**  
`{"ok":true,"commit":"998b8415…","builtAt":"2026-12-05T12:16:40Z","environment":"production"}`

---

## 2. Screenshot-based defect inventory (Deliverable 2)

Owner screenshots (admin sidebar, CeleWallet FCC error, CeleMe empty dual-pane, Integrations 0/9, legacy bottom nav) map as follows:

| ID | Surface | Defect | Severity | Root cause class | Honesty / remediation status |
|---|---|---|---|---|---|
| D-NAV-01 | Mobile dock | Legacy event nav; no Scan pillar | **P0 CX** | `NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV` default false | Code ready; **do not enable blindly** |
| D-HOME-01 | Dashboard home | Event management home ≠ super-app home | **P0 CX** | Primary route still EventOS dashboard | Hub at `/dashboard/ecosystem` under-discovered |
| D-ME-01 | CeleMe | No new conversation / discovery / search | **P0 CX** | Foundation messaging only | Registry `FOUNDATION` |
| D-ME-02 | CeleMe | Inbox + conversation stacked on mobile | **P0 UX** | Desktop dual-pane adapted poorly | Partial fix on feature branch (`3474ce6d`) — **not live** |
| D-ME-03 | CeleMe | Empty state wastes space; no CTA | **P1 UX** | Missing product empty-state system | UX-1D |
| D-ME-04 | CeleMe | No voice/media/categories visible | **P1–P2** | Not implemented as product | UX-1D + calling architecture separate |
| D-CW-01 | Admin FCC | `CELEWALLET_DATABASE_URL` error | **P0 Infra** | Hostinger has no CW PG | Expected until AWS-1; **must not use SQLite** |
| D-CW-02 | Admin FCC | Blank / engineering-tone error page | **P1 UX** | Error-only client | Readiness dashboard on feature branch — **not live** |
| D-CW-03 | Consumer | No consumer wallet CX (balances, send/receive) | **P0 CX** | Flag + infra + nav; admin FCC ≠ consumer wallet | UX-1E; keep REG gate |
| D-INT-01 | Integrations | 0 connected / 9 not configured | **P1 Honesty** | UI counted DB `isEnabled`; env secrets ignored | Operational status on feature branch — **not live** |
| D-INT-02 | Integrations | Customer-facing confusion risk | **P1** | Admin tool must stay admin-only | Separate platform infra health vs customer connections |
| D-ADM-01 | Admin | Long event-centric sidebar; truncated labels | **P1 IA** | Historical EventOS IA | Partial restructure on feature branch |
| D-LAUNCH-01 | Ecosystem | No demonstrated app launcher on primary path | **P0 CX** | Hub not default home | UX-1C |
| D-POCKET-01 | CelePocket | Not demonstrated | **P0 honesty** | Contracts / preview flag off | UX-1G gated on maturity |
| D-COPY-01 | FCC / admin | Phase labels & raw status codes in prod UI | **P2 polish** | Engineering copy leaked | Strip from ordinary prod interfaces in UX-1H |

---

## 3. Inspiration reference analysis (Deliverable 3)

### 3.1 Availability of owner-supplied Alipay / reference screenshots

| Asset | Status |
|---|---|
| Owner Alipay / WeChat / wallet inspiration **screenshots previously supplied in chat** | **Not found** in repo, `docs/`, or local project media |
| Brand mark SVGs only | `public/digital-cards/brands/alipay.svg`, `wechatpay.svg` (payment brand glyphs — **not** UX references) |
| Prior written directive | Principles in `CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` |

**Limitation (explicit):** Visual acceptance criteria for layout density, icon grid rhythm, and home module hierarchy **cannot be finalized against the exact earlier inspiration images** until the owner **resends** those screenshots.

**Request before UX-1B visual lock:** Please re-upload the original Alipay and other inspiration screenshots for side-by-side review.

### 3.2 Interaction principles to extract (no proprietary copying)

| Platform (study) | Principle to adopt | Celeventic expression |
|---|---|---|
| Alipay | Dense service grid + Scan/Pay/Receive primacy | Ecosystem launcher + financial quick actions gated by real availability |
| WeChat | Chat-first daily engagement | CeleMe as dedicated app surface, not EventOS inbox |
| Apple Wallet | Pass/card stack clarity; privacy | CeleYou / passes; hide-reveal balances |
| WhatsApp / Telegram | Conversation list → full-screen thread | Mobile CeleMe navigation model |
| Revolut | Financial calm + clear restricted states | Consumer CeleWallet; professional unavailable/restricted UI |
| Grab | Super-app home modules + persistent dock | Home · Discover · Scan · Messages · You |
| Modern AI assistants | Personalized briefing; no fake completion | CelePocket with explicit “not connected / pending approval” honesty |

**Distinctive Celeventic identity:** Celebration Teal `#0B8A83`, Coral, Gold, Ivory — Ghana-first GHS/MoMo readiness — events + identity + messaging + finance in one CeleID — never clone Alipay chrome/logos.

---

## 4. Implementation maturity matrix (Deliverable 4)

Classification: **LIVE** · **DEV_ONLY** · **INT_PENDING** · **PARTIAL** · **CONTRACT** · **INFRA** · **REG** · **NONE**

| Product | Code presence | Customer discoverability (live) | Maturity | Notes |
|---|---|---|---|---|
| EventOS / Invitations / Studio | Strong | High | **LIVE / PARTIAL** | Primary shell today |
| Marketplace / Memory / Tickets | Strong | High | **LIVE / PARTIAL** | Keep under Discover + tiles |
| CeleID | Strong | High | **LIVE** | Shared account |
| CeleYou | Strong | High | **LIVE** | Hardware Connect separate |
| CeleMe | Foundation UI/API | Medium (Messages tab) | **PARTIAL** | Not full communication platform |
| CeleWallet consumer | Routes + sandbox engine | **Low / blocked** | **DEV_ONLY + INFRA + REG** | Admin FCC ≠ consumer wallet |
| CeleWallet admin FCC | Deployed | Admin only | **INFRA** on Hostinger | Readiness UX on feature branch |
| CelePay | Spec | None | **CONTRACT + REG** | Phase 10.3 approval still required for code |
| CelePocket | Contracts / AI seeds | None | **CONTRACT** | Not a chatbot rename |
| CeleFind | Foundations | Low | **FOUNDATION / CONTRACT** | No fake GPS on passive NFC |
| CeleBusiness / Rewards | Partial / planned | None | **PLANNED** | |
| Unified nav + Scan | Implemented | **Off** | **INT_PENDING** | Flag default false |
| Intelligent home / hub | Implemented | Weak discovery | **PARTIAL** | Must become default consumer home |
| Native RN/Expo | Scaffold / MOB docs | None | **CONTRACT** | Parallel MOB-1; no WebView |
| Integrations honesty | Partial on feature | Misleading on live | **PARTIAL** | Env vs DB |

---

## 5. Proposed ecosystem information architecture (Deliverable 5)

### 5.1 Consumer shell (new primary)

```
[ Intelligent Home ]
  Header: greeting · avatar · notifications · search · CelePocket entry
  Financial quick actions: Scan | Pay | Receive | Wallet   ← availability-aware
  App launcher grid (customizable pins)
  Activity: events · CeleMe · cards · tickets · reminders · authorized activity

Persistent dock:  Home · Discover · Scan · Messages · You
```

| Tab | Role | Preserves |
|---|---|---|
| **Home** | Personalized super-app command centre | Deep links into EventOS without removing it |
| **Discover** | Events, marketplace, venues, public discovery | Existing marketplace/events browse |
| **Scan** | Universal QR classifier (never auto-pays) | `/dashboard/scan` |
| **Messages** | CeleMe app | `/dashboard/messages` → evolving CeleMe |
| **You** | Profile, CeleYou, settings, ecosystem hub, professional shortcuts | Settings + identity + Studio entry |

### 5.2 Professional / EventOS (retained)

Desktop/tablet **workspaces** remain for Studio Editor, guest CRM, seating, admission ops. Mobile gets task-appropriate subsets — **do not delete** EventOS to “make room.”

### 5.3 Admin Command Centre (target domains)

Executive · Identity/Users · Events · Financial · Messaging · Digital Identity & Accessories · AI/Pocket · Marketplace · Infrastructure/Integrations · Security/Compliance · Analytics  

Permission-aware; **no** unrestricted private CeleMe / CelePocket content.

### 5.4 Dual wallet clarity (non-negotiable IA)

| Name | Purpose | Data store |
|---|---|---|
| **Event Wallet** | Event gifts/tickets books | Product SQLite/PG |
| **CeleWallet** | Customer ledger | Isolated PG16 |

UI must never conflate the two.

---

## 6. Design system specification (Deliverable 6) — UX-1B draft

**Baseline to extend:** `ECOSYSTEM_DESIGN_TOKENS`, `packages/design-tokens`, ecosystem SVG icon set.

| Token domain | Spec (draft) | Acceptance |
|---|---|---|
| Brand | Primary `#0B8A83`, Coral `#FF6B57`, Gold `#D4A63A`, Ink `#0F172A`, Ivory `#FAF8F4` | Distinct from invitation themes |
| Semantic | success / warning / danger / info / gated | No raw `BLOCKED_REGULATORY_GATE` as sole UI |
| Themes | Light + Dark | WCAG 2.2 AA on text/icons |
| Type | UI sans global; editorial fonts **route-scoped** only | Ghana LCP budget |
| Space | 4 / 8 / 12 / 16 / 24 / 32 | Kill accidental “vast empty” layouts |
| Components | Cards, chips, launcher tiles, balance reveal, bottom sheets (3 detent), dialogs, skeletons, empty/error/success | Shared web + future RN |
| Motion | 150–250ms; `prefers-reduced-motion` | No decorative noise |
| Touch / safe area | ≥44px (prefer 48); `env(safe-area-inset-*)` | Dock + sheets |
| Money | Minor-unit source; locale GHS formatting | Never invent balances |
| Icons | Custom Celeventic SVG family per product | No copied third-party app icons |

**Visual acceptance (provisional until inspiration images return):** density comparable to leading super-apps; recognizable Celeventic teal identity; zero generic “admin dashboard” chrome on consumer Home/CeleMe/Wallet.

---

## 7. Mobile screen & interaction inventory (Deliverable 7)

| Screen ID | Name | Priority phase | Data rule |
|---|---|---|---|
| H-01 | Intelligent Home | UX-1C | Real authorized summary only |
| H-02 | Global search results | UX-1C | No email/phone enumeration |
| H-03 | Notifications | UX-1C | Real notifications |
| H-04 | App launcher customize | UX-1C | Pins persisted |
| S-01 | Universal scanner | UX-1C | Classify → confirm → navigate; never auto-pay |
| D-01 | Discover feed | UX-1C / F | Events + marketplace |
| M-01 | CeleMe conversation list | UX-1D | Full-screen mobile |
| M-02 | CeleMe thread | UX-1D | Full-screen; back to list |
| M-03 | New conversation / discovery | UX-1D | Authorized contacts only |
| M-04 | Empty inbox CTA | UX-1D | Start conversation |
| M-05 | Attachments / voice (later slices) | UX-1D+ | Private media + Permissions-Policy |
| W-01 | Consumer wallet overview | UX-1E | Ledger or gated empty |
| W-02 | Send / receive / request | UX-1E / G | Sandbox until REG |
| W-03 | Txn history / receipt | UX-1E | |
| W-04 | Wallet unavailable / restricted | UX-1E | Professional; keep REG |
| P-01–P-0n | CelePay flow | UX-1G | After 10.3 approval |
| Y-01 | You / profile hub | UX-1C / F | CeleYou entry |
| F-01 | CeleFind accessories | UX-1F | Verified capabilities only |
| A-01 | CelePocket home | UX-1G | No simulated tools |
| ADM-* | Admin domains | UX-1H | Health honesty |

Desktop: adaptive split-pane for CeleMe; Studio remains wide canvas.

---

## 8. Functional integration requirements (Deliverable 8)

For **each** launcher tile / quick action:

1. Discoverable in shell  
2. Route resolves  
3. Backend exists **or** explicit unavailable state  
4. Authorization enforced  
5. Persistence real  
6. Cross-product deep link where claimed  
7. Loading / empty / error / gated states  
8. Security + a11y + mobile layout  

**Hard bans:** dead buttons · fabricated balances/chats/AI completions · “Connected” without verification · representing passive NFC as live GPS/BLE trackers.

---

## 9. Infrastructure dependency register (Deliverable 9)

| Dependency | Needed by | Live Hostinger | Target |
|---|---|---|---|
| Product DB (SQLite→future RDS PG) | EventOS, CeleYou, CeleMe foundation | SQLite | AWS migration program |
| `CELEWALLET_DATABASE_URL` (PG16 isolated) | CeleWallet / CelePay | **Missing** | AWS-1 / staging first |
| `REDIS_URL` | CW rate limits, realtime | Unproven | AWS-1 |
| Paystack / Stripe / Resend / SMS / WA / S3 / OAuth | Comms + payments + media | Mix of env vs DB — verify per provider | Unified health (admin) |
| OpenAI / Anthropic | CelePocket | Optional; cost-capped | Never block core app |
| Feature flags (`NEXT_PUBLIC_ECOSYSTEM_*`) | Shell / sandbox | Defaults mostly **off** | Staged enable with acceptance |
| Regulatory clearance | Live money | Locked | Written BoG/PSP sign-off |

**Invariant:** Do not attach CeleWallet ledger to Hostinger SQLite. Do not enable live rails for UX demos.

---

## 10. Prioritized implementation roadmap (Deliverable 10)

| Phase | Scope | Gate | Parallel tracks |
|---|---|---|---|
| **UX-1A** | Live vs lab audit, defects, maturity | **THIS DOC** | — |
| **UX-1B** | References, design system, IA, screen inventory | **THIS DOC → owner approval** | Resend inspiration images |
| **UX-1C** | Consumer shell: Home, dock, launcher, search, scan prominence | Visual + Functional + Integration | AWS-1 prep continues |
| **UX-1D** | CeleMe product (list/thread/new/search/categories; media later) | Five gates | Realtime/Redis staging |
| **UX-1E** | Consumer CeleWallet + infra readiness UX; admin FCC polish | Five gates; **REG remains** | PG16 on AWS staging |
| **UX-1F** | CeleYou hub, CeleFind honesty, EventOS into Discover/You | Five gates | Hardware Connect independent |
| **UX-1G** | CelePay + CelePocket | Requires 10.3 + AI maturity approvals | Cost controls |
| **UX-1H** | Admin Command Centre + service health | Five gates | Integrations env honesty deploy |
| **UX-1I** | Browser / a11y / perf / E2E on **deployed** target | Production gate | Ghana network budgets |
| **UX-1J** | RN continuity (tokens/contracts) + controlled release | MOB gates | No WebView |

**Immediate post-approval recommendation (still requires explicit owner go):**  
Ship honesty pack (`3474ce6d`) to staging/live **without** enabling unified nav or wallet flags → then UX-1C on staging with unified nav → production only after UX-1I.

---

## 11. Requirements traceability (Deliverable 11)

New IDs appended in `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md` (`CEL-UX1-*`).  
Cross-link Super App directive GS-* / Phase 10 RTMs — UX-1 is the **customer-visible shell & CX** program; Phase 10.x remains domain engines.

---

## 12. Visual & functional acceptance criteria (Deliverable 12)

### Visual (provisional — lock after inspiration re-upload)

- [ ] Consumer Home matches approved Celeventic wireframes (not EventOS dashboard chrome)
- [ ] Launcher icons consistent; availability badges human-readable
- [ ] CeleMe mobile = list **xor** thread; empty state has primary CTA
- [ ] Consumer wallet (when shown) uses balance cards — not admin FCC
- [ ] Admin FCC unavailable state is operational readiness — not a blank error
- [ ] Contrast AA; no low-contrast alert text; no leaked phase codenames on customer UI

### Functional

- [ ] Dock: Home · Discover · Scan · Messages · You (when flag approved)
- [ ] Scan classifies supported payloads safely; never auto-executes payment
- [ ] Every Home tile either works or shows truthful gated/unavailable
- [ ] CeleMe can start a conversation (authorized) once UX-1D ships
- [ ] CeleWallet uses isolated PG ledger or shows restricted/unavailable — never fake money
- [ ] Integrations admin reflects env + DB truth; secrets never displayed

### Integration / Security / Production

- [ ] Cross-links CeleYou ↔ CeleMe ↔ (future) Pay use real authz
- [ ] No private message/assistant leakage to broad admin
- [ ] Metrics: LCP/INP/CLS budgets recorded on target device class
- [ ] **Production acceptance** only on the actual deployed environment — not lab-only

---

## STOP — UX-1A/B APPROVAL GATE

**Completed:** Discovery deliverables 1–12 (this document + RTM rows).  
**Not started:** UX-1C+ implementation, deploys, flag enables, AWS apply, live financial activation.

**Owner decisions requested:**

1. Approve UX-1 as the CX transformation workstream alongside AWS/MOB.  
2. **Resend original Alipay / inspiration screenshots** for visual lock.  
3. After UX-1B visual approval, authorize UX-1C implementation scope (staging-first).  
4. Confirm honesty pack `3474ce6d` may be promoted separately from unified-nav enablement.
