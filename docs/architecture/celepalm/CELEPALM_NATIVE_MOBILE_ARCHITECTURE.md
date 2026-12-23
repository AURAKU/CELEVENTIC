# CelePalm — Native mobile architecture (MOB-1 extension)

Tabs: Home · Discover · **Scan** · Messages · You  
Scan modes (capability-gated): QR · Palm · NFC · Admission · Payment QR · Product.

## Boundaries

React Native camera modules · iOS/Android permission strings · Keychain/Keystore never store raw palm images · background camera stop · no WebView wrapper · haptics optional · deep links to `/scan` and CeleYou cards.

## Resource rule

Heavy ML SDKs / MediaPipe native builds → **EAS / AWS CI only** (MacBook disk insufficient).
