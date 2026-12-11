# MOB-1 implementation sequence (cloud / AWS — not MacBook)

**No WebView wrapper.** **No heavy SDK install** on storage-constrained MacBook.  
Use EAS / CI after AWS-2 remote disk is available.

## Stack

React Native · Expo Router · TypeScript · shared `packages/contracts` · `packages/design-tokens`

## Sequence

1. **Workspace scaffold** (cloud): Expo app package aligned with `MOB1_REPOSITORY_STRUCTURE.md`  
2. **Env profiles:** development / preview / production (`build-profiles.ts`) — live financial **gated**  
3. **API client** from shared contracts (`api.ts`, identity session)  
4. **Secure storage + biometrics** interfaces → Keychain/Keystore impl  
5. **Tabs:** Home · Discover · Scan · Messages · You (`navigation.ts`)  
6. **Auth** against CeleID (no bypass)  
7. **Deep links / universal links** for events, tickets, storefronts, CeleYou  
8. **Push** contract registration (provider later)  
9. **Camera + QR** — financial QR requires explicit confirm  
10. **NFC / BLE** — status `unsupported` until verified hardware paths  
11. **Offline** — `DEFAULT_OFFLINE_POLICY` (no offline money posts)  
12. **Voice / share** capability wiring to CeleMe media APIs  
13. **EAS iOS** macOS workers · **Android** Linux CI  
14. **Physical devices** · TestFlight · Play internal testing  

## Gate

Public apps connect only to **accepted** staging/production backends — not laptop SQLite.
