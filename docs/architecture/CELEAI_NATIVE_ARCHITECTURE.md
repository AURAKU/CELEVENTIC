# CelePocket — Shared Intelligence Architecture

**Product name (10 Dec 2026):** The only product name is **CelePocket**. Slogan: **"Your Life. Your Agent. Your Pocket."** CeleAI is not a separate product, assistant, or brand. `celeai` remains the legacy registry id, `celeai-contracts.ts` remains the internal module, and `celeaiPreview` / `NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW` remain the legacy flag. Do not drop those identifiers.

**Status:** Phase 10.1A architecture and contracts, plus the gated CelePocket preview (identity, consented memory, tasks, local calendar). Conversation, live voice, and autonomous execution are not live.  
**Execution Guardrail:** The preview flag defaults off. Zero paid model execution is implied by leaving the flag off. Agents must not mutate databases, balances, inventory, ownership, or permissions directly.

---

## 1. Architectural Role

CelePocket is the **unified intelligence layer** across Celeventic, not a standalone chatbot and not a second product beside a CeleAI brand. It serves every Celeventic surface (Home, Universal Search, EventOS, Studio, CeleYou, CeleMe, CeleWallet/CelePay, CeleBusiness, CeleFind, Marketplace, Memory Vault, Support, and Admin) through a single permission-aware boundary. What is actually available today is the preview-gated personal profile, memory, tasks, and local calendar. The agent contracts below are specifications, not a live public assistant.

---

## 2. Hard Security, Financial & Governance Invariants

1. **No Direct Authoritative Mutations:** AI agents MUST NEVER directly mutate authoritative databases, financial ledger balances, ticket inventory, device ownership, NFC encoding state, or RBAC/ABAC permissions.
2. **Domain-Service-Only Execution:** Every side effect MUST invoke an explicit, schema-validated Celeventic domain service using the authenticated caller's effective RBAC/ABAC permissions (`evaluateDomainAccess()`).
3. **Explicit User Authorization for Sensitive Actions:** Financial transactions, external messages, ownership transfers, account lifecycle actions, ticket issuance, and admin operations require an explicit signed `UserApprovalRequest` confirmation step before tool execution.
4. **Least-Privilege Context Retrieval:** Context retrieval (`PermissionAwareContextRetriever`) filters every document, event, message, or card through the caller's exact read permissions — agents never bypass tenant, privacy, or private-media boundaries.
5. **Cost & Abuse Governance:** Every invocation is bounded by an `AiCostBudgetPolicy` (per-user, per-organization, and platform-wide token/call/currency ceilings) with graceful degradation when budgets are reached or offline.
6. **Full Auditability & Cancellation:** Every orchestration run produces an immutable `AiAuditRecord`, emits `AiObservabilitySpan` telemetry, and supports cooperative cancellation via `AgentTaskHandle.cancel()`.

---

## 3. Core Interface Contracts (`src/lib/ecosystem/celeai-contracts.ts`)

| Contract | Responsibility |
| --- | --- |
| `AiModelProviderAdapter` | Vendor-agnostic LLM/embedding/vision adapter with model routing, latency & token accounting |
| `AgentOrchestrator` | Plans, dispatches, supervises, and cancels single- or multi-step agent tasks |
| `PermissionAwareContextRetriever` | Retrieves scoped, permission-checked context snippets without leaking cross-user or private data |
| `StructuredToolDefinition` | Strictly typed JSON-schema tool descriptor declaring `riskLevel`, `requiredPermissions`, and `requiresExplicitUserApproval` |
| `UserApprovalRequest` / `UserApprovalDecision` | Explicit human-in-the-loop authorization contract for sensitive actions |
| `AgentMemoryStore` | User-consented, scoped, expirable, user-deletable memory storage (never stores secrets, raw payment data, or unauthorized PII) |
| `AiCostBudgetPolicy` | Hard token, call, and minor-unit cost ceilings per actor/tenant/day |
| `AgentTaskHandle` | Async task lifecycle (`QUEUED | RUNNING | AWAITING_APPROVAL | COMPLETED | CANCELLED | FAILED`) with cooperative cancellation |
| `AiObservabilitySpan` | Structured latency, token usage, tool call, and failure telemetry (PII-redacted) |
| `AiEvaluationHarness` | Offline/staging accuracy, hallucination, safety, and latency regression evaluation |
| `AiSafetyGuardrail` | Prompt-injection, PII exfiltration, policy-violation, and financial-manipulation pre/post checks |
| `AiAuditRecord` | Immutable audit entry linking actor, agent, retrieved scopes, tool invocations, approval ID, and outcome |

---

## 4. Planned Specialized Agents (11 Domains)

| Agent ID | Domain | Example Authorized Assistance | Sensitive Approval Required |
| --- | --- | --- | --- |
| `personal_assistant` | Ecosystem Home | Daily briefing, upcoming events, task reminders, configurable shortcuts | Yes for external sends |
| `event_planner` | EventOS | Timeline planning, budget guidance, RSVP follow-up drafts, seating suggestions | Yes for sending invitations/campaigns |
| `creative_studio` | Studio | Invitation copy, layout color-harmony suggestions, Flyer & CeleYou card wording | Yes before publishing |
| `business_networking` | CeleYou | Follow-up note drafts, contact categorization, profile optimization | Yes before messaging/sharing |
| `financial_assistant` | CeleWallet / CelePay | Spending summaries, fee transparency explanations, invoice drafts (read-only by default) | Always required for any payment initiation (gated to Phase 10.2+) |
| `communication_copilot` | CeleMe | Message summaries, smart reply drafts, translation (Ghanaian & global languages) | Yes before sending messages |
| `discovery_guide` | Marketplace / Discover | Vendor matching, event discovery, quote comparison | Yes before booking/paying |
| `recovery_assistant` | CeleFind | Guided Lost Mode activation, finder-message triage, replacement intake | Yes for Lost Mode / token revocation |
| `security_guardian` | CeleID / Security | Suspicious login alerts, 2FA guidance, permission review | Yes for session revocation / account actions |
| `customer_support` | Support | Order status, ticket help, guided troubleshooting, human escalation | Yes for refunds/disputes |
| `admin_operations` | Administration | Production Hub anomaly summaries, audit log triage (strictly RBAC-gated) | Dual-control approval for destructive/config actions |

---

## 5. Separately Gated AI Foundation Roadmap

- **Phase 10.1A (Current):** Architecture specification, 12 core TypeScript contracts, 11 specialized agent descriptors, fail-closed `celeaiPreview` flag (`false`), zero external model spend.
- **AI-1 (Foundation — Separately Gated):** Provider adapter, cost budget ledger, safety guardrail pipeline, evaluation dataset, privacy/consent opt-in.
- **AI-2 (Read-Only Copilots):** Event planning, Studio copy suggestions, Universal Search semantic assistance, CeleMe message summaries.
- **AI-3 (Approval-Gated Action Agents):** Tool-calling workflows with mandatory `UserApprovalRequest` confirmation across EventOS, CeleYou, CeleFind, and CeleBusiness.
