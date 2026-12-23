# Assignment 14 — 17-point completion report

Honest rollup for founder acceptance. **Commercial production readiness is not claimed.**

1. **Scope reviewed:** Platform commercial defects P0/P1 (URL/share, HTTPS auth redirect, marketplace Caterers, vendor Save, `/venues`, `/qr/scan`, invitation contrast/readability, legal CMS links, Guide zh API, ticketing catalogue honesty, packaging review, Release A gate).
2. **Working functionality preserved:** Production `:3001` BUILD `GeUDPVA1srqOZmr7GsAjB` not restarted or redeployed. Preview `:3000` received an authorized HTTPS-origin restart only. Unrelated WIP not mass-committed. ClamAV and the media-scan worker stayed up.
3. **Duplicate functionality consolidated:** `/venues` redirects to marketplace listing owner; `/qr/scan` routes to authoritative `/dashboard/scan`; share/origin logic centralized in `app-url` + `local-callback-origin`.
4. **Functionality improved (source):** Preview/tailnet origin helpers; Caterers category alias matching; unsigned vendor Save sign-in; IX3 contrast tokens; legal heading/link renderer; Guide card locale overlay for API search/list.
5. **New functionality:** Assignment 14 register, baseline, STRICT HTTP verifier, scoped staging script, acceptance snapshot docs.
6. **Admin controls:** No new unrestricted admin surfaces. Existing `/admin` architecture unchanged this pass.
7. **Guide:** API locale path for guest cards (`localizeGuestGuideCardForLocale`). Full FR/zh editorial gaps remain **PARTIAL** where catalog strings are still English-only in DB/CMS.
8. **EN:** Source strings use existing i18n patterns where touched; invitations/legal/guide paths reviewed at source.
9. **简体中文:** Guide API locale test + localization helper; live BUILD still English until rebuild.
10. **Français:** Same as zh for API cards; not fully content-complete across all articles.
11. **Security:** No credential extraction in automation; login rate limits not bypassed; production DB/credentials untouched.
12. **Cross-service:** CelePay/CeleMe/CelePalm live money, calling, and matching remain gated per assignment.
13. **Browser:** Tailnet HTTPS health/cert **BROWSER VERIFIED**. Signed-in customer/organizer/admin journeys on `:8443` **BROWSER VERIFIED**. Unauth protected-route `Location` still localhost on serving BUILD. Screenshots: `artifacts/assignment-14/https-origin/`.
14. **Performance:** No platform-wide perf work; memory gate blocks rebuild/packaging extract.
15. **Screenshots:** Wedding/funeral opened-card contrast not screenshot-scored after cinematic gate; register notes **PARTIAL**.
16. **Commit / BUILD:** Origin tip `c7cae299` (HTTPS evidence, pre-rebuild baseline); A14 source `57c72feb`. Serving preview remains `qAwRHu0suSgRofd1KSHXb` / `374a01a7` after HTTPS env restart. Production checkpoint unchanged.
17. **Remaining blockers:** Memory gate (swap > 2048 MiB); preview rebuild of HEAD; STRICT verifier exit 0; unauth HTTPS Location localhost; share-link pin; legal raw markdown on serving BUILD; physical-device matrix; Release A founder publish; packaging portability proof; live money/calling/palm.

**Overall status:** **IMPLEMENTED — VERIFICATION PENDING** at BUILD/BROWSER tier. See [`COMMERCIAL_DEFECT_REGISTER.md`](./COMMERCIAL_DEFECT_REGISTER.md).

---

### Follow-up — 2026-12-22 (integration preview only)

- **Preview BUILD:** `UEhbesGLAmVUhR8N_cR18` from GitHub CI run `51062548341` (`b9deb0d7`). Promote path documented; production BUILD unchanged.
- **STRICT verifier:** exit **0** on tailnet HTTPS origin (re-checked 2026-12-22T13:14Z).
- **Points still open vs §17:** production localhost redirect on www; physical-device matrix; signed-in studio/vault on new BUILD; Release A production deploy; packaging portability on host; live money/calling/palm gates; ~460 paths WIP not on origin.
- **Preview tier:** synthetic Assignment 14 HTTP checks → **BUILD VERIFIED** for the promoted artifact. Full **BROWSER VERIFIED** / register row closure still founder-led per [`DEVICE_TESTING.md`](./DEVICE_TESTING.md).