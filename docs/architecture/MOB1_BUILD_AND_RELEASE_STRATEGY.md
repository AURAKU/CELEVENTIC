# MOB-1B — Mobile Build & Release Strategy

**Status:** Architecture only — no developer account purchases without approval  
**Constraint:** Ubuntu AWS-1 **cannot** compile standard native iOS apps (no Xcode).

## 1. Build profiles (`eas.json` — planned)

| Profile | Purpose | Distribution |
|---|---|---|
| `development` | Expo dev client + native modules | Internal devices |
| `preview` | Staging API, QA | Internal / TestFlight / Play internal |
| `production` | Prod API, live flags fail-closed | Store submission (later) |

## 2. Tooling evaluation

| Option | Role | Notes |
|---|---|---|
| **Expo EAS Build** | Primary cloud builds for iOS + Android | Recommended starting point |
| **GitHub Actions** | Trigger EAS, run lint/tests, OIDC | Complements EAS |
| **Android on Linux** | Possible on AWS-1 or GA Linux runners | OK for APK/AAB |
| **iOS on macOS** | **Required** for local Xcode; or EAS macOS workers | EC2 Ubuntu insufficient |

## 3. macOS iOS build strategy (required path)

Pick one (approval-gated):

1. **EAS Build (macOS workers)** — no dedicated Mac hardware initially (**preferred**).  
2. **Cloud Mac (MacStadium / AWS EC2 Mac)** — if EAS blocked or compliance needs.  
3. **Physical Mac mini** — long-term signing/notarization control.

**Do not** attempt iOS archive on the Ubuntu AWS-1 instance.

## 4. Store & identity prerequisites (purchase later)

| Item | Action when authorized |
|---|---|
| Apple Developer Program | Enroll; App ID; certificates via EAS or Xcode |
| Google Play Console | Enroll; create app listing draft |
| Bundle ID | Candidate `com.celeventic.app` (confirm availability) |
| Android applicationId | Match policy `com.celeventic.app` |
| Signing | EAS-managed or Secrets Manager-backed keystores — never in Git |
| Universal Links | `apple-app-site-association` on `www.celeventic.com` (staging first) |
| App Links | `assetlinks.json` |
| APNs | Key via Apple; stored in EAS secrets |
| FCM | Firebase project non-prod first |
| TestFlight | Internal testers |
| Play internal testing | Closed track |
| Privacy | Nutrition labels + Data safety forms before production |

## 5. CI sketch (future)

```
PR → lint/typecheck (mobile package) → (optional) EAS build development
tag preview-* → EAS preview → notify QA
manual approval → EAS production → TestFlight/Play (still not auto-prod store)
```

## 6. Acceptance (strategy gate)

- [ ] Profiles defined  
- [ ] iOS macOS path explicit (EAS preferred)  
- [ ] No secrets in repo  
- [ ] Hostinger/web unaffected  
- [ ] Purchases gated on written approval  
