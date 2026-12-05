# ADR-MOB1 — Native Mobile Foundations (React Native + Expo)

**Status:** ACCEPTED (principal engineering approval) — **implementation gated**  
**Date:** 5 December 2026  
**Branch:** `feature/celeventic-unified-ecosystem`

## Context

Celeventic requires native iOS/Android experiences sharing CeleID and CeleWallet, without wrapping the website in a WebView, and without installing large mobile trees on the storage-constrained MacBook until AWS-1 is available (or a dedicated Mac build host).

## Decision

1. **React Native + Expo development builds** (not Expo Go alone for NFC/BLE).  
2. **Expo Router** for file-based navigation unless a future ADR justifies React Navigation-only.  
3. **TypeScript** throughout.  
4. **Evolutionary monorepo packages** for contracts/tokens/api-client — web root stays until cutover ADR.  
5. **Five tabs:** Home · Discover · Scan · Messages · You.  
6. **No duplicate ledgers or customer databases.**

## Architecture contracts

### Authentication (CeleID)

- Secure token storage: iOS Keychain / Android Keystore via `expo-secure-store`.  
- Device registration + remote revocation APIs (to be added server-side under `/api/v2`).  
- Biometrics via `expo-local-authentication` as local unlock / step-up only.  
- Payment authorization remains **server-side PIN + transaction-bound tokens** (CeleWallet).

### Networking

- Shared `packages/api-client` calling versioned `/api/v2/*`.  
- Cursor pagination mandatory; typed DTOs from `packages/contracts`.  
- Idempotency headers on mutations.

### Design

- `packages/design-tokens` mirrors web ecosystem tokens (color, type, space).  
- Native components only — no DOM/web component reuse.  
- Premium mobile-first; dark/light; reduced motion; ≥44pt targets.

### Device capability interfaces (capability-driven)

```ts
// Conceptual contracts — implement under packages/domain or apps/mobile/src/capabilities
type CapabilityStatus = "verified" | "unsupported" | "unverified" | "unavailable";

interface QrScannerCapability { status: CapabilityStatus; scan(): Promise<DecodedPayload>; }
interface NfcCapability { status: CapabilityStatus; read(): Promise<NfcPayload>; /* never auto-debit */ }
interface BleCapability { status: CapabilityStatus; /* CeleFind only; no fabricated tracking */ }
interface PushCapability { status: CapabilityStatus; registerDeviceToken(): Promise<void>; }
```

QR/NFC classification must route through existing QR namespace rules; **confirm before money**.

### Permissions

Central permission broker with rationale strings; deny-safe UX; no dark patterns.

### Offline

Stale-while-revalidate for non-financial reads; mutation queue with idempotency; balances labeled stale when offline.

### Observability

Error boundaries per tab; performance marks; crash reporting vendor TBD in MOB-1B; never log tokens/PIN.

### Environments

| Profile | API base | Financial |
|---|---|---|
| development | AWS-1 / local | Sandbox only |
| preview | Staging | Sandbox |
| production | Prod API | Live gated by flags |

## Consequences

- Requires EAS/macOS for iOS binaries (Ubuntu EC2 cannot replace Xcode).  
- NFC/BLE need dev clients + hardware verification.  
- Large `npm/expo` installs deferred to AWS-1 or CI builders — **not** MacBook under 10 GiB free.

## Rejected alternatives

| Alternative | Why rejected now |
|---|---|
| WebView shell | Fails native UX/security goals |
| Flutter | Second language; weaker reuse of TS contracts |
| Full native twin apps | Cost; revisit if Expo blocks a P0 capability |
