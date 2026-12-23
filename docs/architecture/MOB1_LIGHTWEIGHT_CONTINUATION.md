# MOB-1 lightweight continuation (storage-constrained)

**Do not** install large native dependency trees on the MacBook while disk is ~5–6 GiB free.  
**Do not** create a WebView wrapper.  
**Do not** register paid Apple/Google accounts from this checkpoint.

## Already present

- `ADR_MOB1_NATIVE_MOBILE_FOUNDATIONS.md`  
- `MOB1_REPOSITORY_STRUCTURE.md`  
- `MOB1_BUILD_AND_RELEASE_STRATEGY.md`  
- Shared `packages/design-tokens`, `packages/contracts/navigation`

## Safe local increments

1. Document Expo Router tab IA: Home · Discover · Scan · Messages · You  
2. Shared API client contract (TypeScript types only) against existing Next routes  
3. Auth session / secure storage **interfaces** (implementation deferred to cloud build)  
4. Deep link / universal link path list (events, tickets, storefronts, CeleYou)  
5. Push / camera / NFC / BLE **capability boundary** matrix (unsupported ≠ claimed)  
6. Dev/staging/prod build profile names for EAS — configs authored later on cloud CI  

Heavy `npm install` / Xcode / Android SDK work → remote builder after AWS/dev workstation exists.

## Backend coupling

Public apps must target a **stable accepted** backend (staging/prod). Local SQLite feature branch is not a release backend.
