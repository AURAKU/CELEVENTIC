# Preview tailnet HTTPS — HTTP smoke (`c1e88f98` BUILD)

**Captured:** 2026-12-22T14:08Z  
**Origin:** `https://celeventic-dev-01.tailb4e137.ts.net:8443`  
**Preview BUILD:** `nJPaPoDUN1DI9keYa-RsZ` / `c1e88f98dbd7` on `:3000`  
**A14 STRICT:** **PASS** (same session)

## Unauthenticated routes (curl)

| Path | HTTP | Notes |
|------|------|--------|
| `/` | 200 | Landing |
| `/auth/login` | 200 | Login page |
| `/guide` | 200 | Guide home |
| `/dashboard` | 307 | `Location: https://celeventic-dev-01.tailb4e137.ts.net:8443/auth/login?callbackUrl=%2Fdashboard` |
| `/admin` | 307 | Same tailnet login origin (no `localhost`) |
| `/venues` | 307 | Marketplace redirect chain (STRICT script validates) |

## Headless Chromium

`scripts/a14-preview-tailnet-browser-smoke.mjs` added for founder replay. On this host, Playwright launch **BLOCKED** — missing system library `libnspr4.so` (install browser deps or use founder laptop per [`DEVICE_TESTING.md`](./DEVICE_TESTING.md)).

## Status tier

| Check | Label |
|-------|--------|
| Tailnet HTTPS + redirect origin | **BUILD VERIFIED** (curl + STRICT) |
| Signed-in organizer/admin/customer on `c1e88f98` | **BROWSER VERIFIED** **NOT** — device/founder pass pending |
| Physical devices | **NOT DEVICE VERIFIED** |