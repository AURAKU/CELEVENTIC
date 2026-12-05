# MOB-1A — Proposed Mobile Repository Structure

**Status:** Proposed — create on AWS-1 / CI only (not on low-disk MacBook)  
**Constraint:** Do not restructure the existing Next.js root until a separate cutover ADR.

```
CELEVENTIC/
├── apps/
│   ├── mobile/                      # Expo RN app (NEW — create when authorized)
│   │   ├── app/                     # Expo Router routes
│   │   │   ├── (tabs)/
│   │   │   │   ├── home.tsx
│   │   │   │   ├── discover.tsx
│   │   │   │   ├── scan.tsx
│   │   │   │   ├── messages.tsx
│   │   │   │   └── you.tsx
│   │   │   ├── _layout.tsx
│   │   │   └── auth/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── capabilities/        # QR/NFC/BLE/push adapters
│   │   │   ├── features/
│   │   │   ├── state/
│   │   │   └── security/
│   │   ├── app.config.ts
│   │   ├── eas.json
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── celeyou-connect/             # EXISTING — preserved
│       ├── desktop/
│       └── agent/
├── packages/                        # NEW shared libs (incremental)
│   ├── api-client/
│   ├── contracts/                   # zod + DTO + QR namespaces + financial types
│   ├── design-tokens/
│   ├── domain/
│   └── security/
├── infrastructure/terraform/aws-1-dev/       # AWS-1 (this program)
├── src/ …                           # EXISTING Next.js app (unchanged location for now)
├── prisma/ …                        # EXISTING
└── docs/architecture/…
```

## Adoption steps (when implementation authorized)

1. Add `apps/mobile` with Expo template on **AWS-1** or CI runner (≥30 GiB free).  
2. Extract tokens/contracts gradually from `src/lib/ecosystem/*` into `packages/*` without breaking web.  
3. Wire workspace (`pnpm`/`npm` workspaces) via separate ADR.  
4. Keep CeleYou Connect paths stable.

## Non-duplication rules

- No second user table.  
- No second wallet balance store.  
- Business rules stay in server services; mobile is a client.
