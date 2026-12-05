# apps/mobile — Celeventic native app (Expo)

**Status:** Scaffold / contracts only — **do not** `npm install` / `npx create-expo-app` on the storage-constrained MacBook.

Create the Expo project on **AWS-1** or CI when authorized:

```bash
# ON AWS-1 or a machine with ≥30 GiB free — not the low-disk MacBook
cd ~/CELEVENTIC
npx create-expo-app@latest apps/mobile --template tabs
# Then adopt Expo Router five tabs: Home · Discover · Scan · Messages · You
# Wire @celeventic/contracts and @celeventic/design-tokens
```

## Non-negotiables

- Not a WebView wrapper of the website.
- One CeleID, one CeleWallet ledger, versioned `/api/v2` APIs.
- Scan classifies then confirms — never silent debit.
- Biometrics do not bypass server payment authorization.
- iOS builds: EAS macOS workers (Ubuntu EC2 cannot run Xcode).

See:

- `docs/architecture/ADR_MOB1_NATIVE_MOBILE_FOUNDATIONS.md`
- `docs/architecture/MOB1_BUILD_AND_RELEASE_STRATEGY.md`
- `packages/contracts`
- `eas.json.example` (this folder)
