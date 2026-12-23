# 10. Browser and physical-device acceptance

| Surface | Result |
|---|---|
| Production curl/HTTP link matrix | Done — [`PUBLIC_LINK_REGRESSION.md`](./PUBLIC_LINK_REGRESSION.md) |
| Production signed-in browser journeys | **NOT VERIFIED** |
| Preview HTTPS Chromium signed-in (Assignment 14) | BROWSER VERIFIED on BUILD `374a01a7` only |
| macOS / Windows / iPhone / Android / tablets | **NOT DEVICE VERIFIED** |
| Safari / Chrome / Edge / Firefox matrix | **NOT VERIFIED** this assignment |
| Light/dark, a11y, EN/FR/zh on an RC | **NOT VERIFIED** — no RC BUILD |
| Payments sandbox on RC | **NOT VERIFIED** |
| Physical NFC / scanner | **BLOCKED** / not in lab this pass |

Assignment 14 device instructions remain in `docs/engineering/assignment-14/DEVICE_TESTING.md` for the **private preview**, starting at `/auth/login`. They do not substitute for production device acceptance.

**Gate C and Gate E cannot pass.**
