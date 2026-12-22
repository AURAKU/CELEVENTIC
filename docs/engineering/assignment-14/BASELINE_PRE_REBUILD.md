# Pre-rebuild baseline (serving preview BUILD)

**Captured:** 2026-12-21T11:01Z (also 09:12Z)  
**BUILD:** `qAwRHu0suSgRofd1KSHXb` · commit `374a01a7`  
**Script:** `post-rebuild-verify.sh` on **current** runtime (expected failures until HEAD is rebuilt)  
**Transcript:** [`artifacts/assignment-14/pre-rebuild-verify-2026-12-21.txt`](../../../artifacts/assignment-14/pre-rebuild-verify-2026-12-21.txt) (commit `beb8759d`)

| Check | Baseline (serving BUILD) | Expected after rebuild + preview env |
|-------|--------------------------|--------------------------------------|
| A14-02 HTTPS `/dashboard` Location | `https://localhost:3000/auth/login` | Tailnet `https://celeventic-dev-01…:8443/auth/login` |
| `/venues` | HTTP **404** | **307/308** → `/marketplace?listing=venues` |
| `/qr/scan` | HTTP **200**, `Invalid Link` HTML | **307** to `/dashboard/scan` (no invalid-link body) |
| Caterers API `total` | **0** | **≥ 1** (Akosua Catering) |
| Guide `locale=zh` titles | English | **创建活动**, etc. |
| Start Free `bg-transparent` (SSR snippet) | absent (same probe as script) | present in SSR |
| Legal privacy `href="/legal/data-rights"` | **rendered_link True** | remain true |

## Combined unit regression (HEAD source)

`node --import tsx --test` on app-url, local-callback-origin, category-match, legal-content-renderer, guide-card-locale, discovery-links: **39/39 pass**.

Re-run `post-rebuild-verify.sh` after rebuild and compare this table before closing A14-01–06, 18.