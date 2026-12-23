# CELE — Functional Consolidation, Feature Refinement and Operational Excellence

**Status:** Permanent development standard (adopted 15 December 2026)  
**Brand vision:** CELE — Connecting Everyday Life & Experiences. *Life. Connected.*  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Preview:** port `3000` · **Production:** port `3001` (protected)

This document is the human-readable source of truth for the founder’s consolidation mandate. Cursor/Grok agents load the condensed always-on rules under `.cursor/rules/cele-*.mdc` and `AGENTS.md`.

---

## Operating posture

Celeventic has evolved from celebrations, events and ticketing into a connected ecosystem of digital services. We are in a deliberate **functional consolidation and refinement** stage. The founder reviews each service, page, feature and functionality individually.

**Do not** begin a platform-wide redesign, refactor, or mass deletion. **Do not** automatically modify every service. Proceed **service by service, page by page, feature by feature** per founder instruction. Preserve the existing platform while preparing for controlled refinement.

Objective: every feature has a purpose, every service has a responsibility, every user can navigate confidently, and every administrator has the appropriate tools.

---

## 1. Preserve the existing visual identity

Not a general UI redesign. Preserve visual appearance, brand identity, approved logos and icons, color system, typography, layout structure, component styling, navigation design, animations, and responsive design principles.

Localized interface adjustments only when needed to remove duplication, organize functionality, correct usability, or introduce **explicitly approved** functionality. Previously approved icon refinements remain a **separate authorized workstream**. Do not use functional improvements as an excuse to redesign unrelated areas.

## 2. Functional consolidation

For every service under review, investigate duplicate buttons, navigation, pages, functionality, settings, forms, APIs, database responsibilities; conflicting workflows; scattered features; nonfunctional controls; placeholders; misleading labels; incomplete implementations; unnecessary redirects; features under the wrong service.

Distinguish unnecessary duplication from intentional shortcuts. Multiple entry points may remain when they improve convenience **and** connect to the same authoritative functionality. Do not remove functionality merely because it is reachable from multiple places. Identify the authoritative implementation, consolidate redundant logic, preserve legitimate access paths. Protect customer data, permissions, URLs, transactions, and integrations.

## 3. Clear service ownership

Every feature must have a defined owning service. Maintain `docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md` (name, purpose, owned functionality/data, routes, APIs, user/admin permissions, dependencies, shared components, Guide, translation coverage, implementation/verification status).

Do not build competing implementations of functionality already owned elsewhere:

| Capability | Authoritative owner |
|---|---|
| Financial systems | CelePay |
| Messaging | CeleMe |
| AI assistance | CelePocket |
| Digital identity | CeleYou |
| Loyalty | CeleRewards |
| Biometrics | CelePalm |
| Tracking | CeleFind |

Clear boundaries; seamless cross-service experiences.

## 4. Mandatory individual service review

When the founder identifies a service or page: inspect thoroughly first — user pages, buttons/actions, navigation/routes, forms/validation, functionality, backend, APIs, DB relationships, admin, Guide, translation, security/permissions, integrations, performance, tests. Identify what to preserve, consolidate, correct, relocate, complete, or retire. Do not blindly rewrite working code. Implement approved scope and verify the full workflow.

## 5. Administrative control is mandatory

No service/feature is complete without appropriate admin management (overview, search/filter/pagination, configuration, feature availability, user/account tools, roles/permissions, activation/suspension, content moderation, pricing/subscriptions, analytics, monitoring, incidents, support, reports/exports, audit logs, integrations, security/risk, approvals, notifications — as required by the service).

Least privilege. Do not indiscriminately expose private messages, passwords, biometrics, private memories, or sensitive financial data. Masking, purpose-specific permissions, authorization, and audit logging. Sensitive actions need confirmation and accountability. Admin controls must **enforce** policy in the backend — no decorative frontend-only toggles.

## 6. Guide and help center synchronization

Update Celeventic Guide in the **same** development scope whenever functionality is introduced, modified, relocated, or removed. Cover what/why/who/how, navigation, important buttons, common tasks, settings, permissions, charges/limits, troubleshooting, cross-service links, and how to get help. Prefer contextual Guide links. Keep docs searchable and categorized. Update outdated copy/screenshots. CelePocket may reference current authorized Guide content only. **Never** document unimplemented functionality as operational.

## 7. Mandatory multilingual coverage

Supported locales: English (EN), Simplified Chinese (简体中文), French (Français). All services/pages/new functionality must support these three via the **existing** centralized i18n architecture (`src/lib/i18n`, related catalogs). No scattered hardcoded English UI strings; no independent per-service translation systems. Persist locale preference across navigation/refresh/session. Language changes must not mutate currency, region, account data, or existing records. Preserve brand names, personal names, UGC, and identifiers unless translation is explicitly requested. Verify Chinese rendering and French layout (no clipping/overflow). Test affected pages in all three languages.

## 8. Cross-service integration

Operate as one platform. Reuse authoritative shared systems for authentication, identity, permissions, payments, wallets, messaging, notifications, media, search, QR, subscriptions, analytics, audit, localization, preferences. Do not duplicate business logic or financial records. Cross-service access must never bypass privacy, subscriptions, permissions, or security.

## 9. Functional quality requirements

Every visible interactive control must have a purpose and work: buttons, forms, persisted settings, filters/search, navigation, uploads/downloads, server-side permissions, clear errors, loading/empty states, duplicate-submit prevention, destructive confirmations, truthful background progress, financial integrity/idempotency. Do not represent mock, sandbox, experimental, or unavailable capability as live production.

## 10. Performance requirements

Growing collections need pagination, lazy loading, infinite loading, or virtualization (public, dashboard, admin, marketplace, communications, finance, templates, analytics, assets, Guide). Avoid unnecessary/duplicate API calls, unbounded queries, and excess rendering. Preserve upload-first media workflows (preview/crop/resize/edit/replace). Do not force manual external image URLs where uploads are supported.

## 11. Verification requirements

A successful build is not completion. Conduct meaningful browser-based verification: authorized workflows, unauthorized attempts, admin management, persistence, cross-service integration, mobile/tablet/desktop, EN/zh/fr, light/dark where supported, Guide accuracy, loading/empty/error/success, relevant regressions. Document actual results using:

`VERIFIED` · `IMPLEMENTED — VERIFICATION PENDING` · `PARTIAL` · `BLOCKED` · `NOT IMPLEMENTED` · `NOT APPLICABLE`

Do not mark complete without evidence.

## 12. Development environment and safeguards

Use the authoritative integration workspace and branch above. Preserve preview `:3000`. Protect production `:3001`. Isolated verification builds and test data. No production DB/credential/live payment/deploy changes without explicit authorization. No customer data removal. No destructive migrations without reviewed migration and recovery. Preserve unrelated work and approved functionality.

## 13. Completion report (every approved service review)

1. Existing issues identified  
2. Duplicate functionality consolidated  
3. Features preserved  
4. Functionality improved  
5. New functionality implemented  
6. Administrative controls updated  
7. Guide documentation updated  
8. English translation coverage  
9. Chinese translation coverage  
10. French translation coverage  
11. Security and permission verification  
12. Cross-service integration verification  
13. Browser test results  
14. Performance verification  
15. Screenshots where appropriate  
16. Exact commit and preview build information  
17. Remaining limitations and blockers  

The founder must be able to inspect and verify before approving the service.

## 14. Assignment 12B permanent release gates

Assignment 12B permanently extends these standards. Full constitution: `docs/engineering/assignment-12b/ASSIGNMENT_12B_CONSTITUTION.md`.

Every service review must preserve existing customer accounts, credentials, permanent links, published invitations, CeleYou/QR/NFC destinations, tickets, financial journals, media references, and supported API contracts.

Every operational frontend feature must connect to legitimate backend functionality. Administrators must manage routine operations through authorized interfaces. Configuration changes must not bypass security, financial, privacy, or regulatory controls.

No future release may introduce:

- Unexplained customer data loss
- Broken existing permanent links
- Disconnected operational frontend features
- Unauthorized administrative capabilities
- Uncontrolled financial changes
- Unreviewed destructive database migrations
- Misleading functionality claims
- Unresolved critical security defects

Do not bypass current release infrastructure blockers. Do not deploy, restart production, or execute production migrations without founder approval. A green build, a form, or a button is not completion.

## 15. Related project documents (do not fork competing standards)

| Document | Role vs this standard |
|---|---|
| `.cursor/rules/cele-*.mdc` | Agent-facing condensed always-on rules |
| `AGENTS.md` | Agent entrypoint |
| `docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md` | Living ownership registry for §3 |
| `docs/ECOSYSTEM_FEATURE_REGISTRY.md` | Historical readiness/evidence table (older status labels) — **do not treat as a second mandate**; map evidence into §11 statuses during reviews |
| `docs/ECOSYSTEM_ARCHITECTURE.md` | Architecture snapshot — complementary |
| `docs/FEATURE_INTEGRATION_MATRIX.md` | Cross-service connection evidence — complementary |
| `docs/architecture/CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` | Mobile/AI/performance directive — complementary; **does not authorize visual redesign** |
| Icon proposal / registry work | Separate authorized workstream |
| `docs/engineering/assignment-12b/` | Assignment 12B constitution, inventories, and honest gap registers |

---

*CELE — Connecting Everyday Life & Experiences. Life. Connected.*
