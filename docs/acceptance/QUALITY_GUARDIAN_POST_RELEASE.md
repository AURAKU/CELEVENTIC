# Quality Guardian — Post-Release Stabilization Register

**Opened:** 2026-12-14T22:48:00Z  
**Last checked:** 2026-12-14T22:55:00Z  
**Framing:** **NO DEPLOY DETECTED** — production was **not** updated in this session. This register tracks stabilization against **whatever is actually running**, plus isolated reproduction on integration.

## Deploy ground truth

| Lineage | Commit | Evidence |
|---|---|---|
| Production worktree `celeventic-production` | `998b84157e110792693b12e3f72f402127d695ec` | `git rev-parse HEAD` |
| Production `/api/health` (`127.0.0.1:3001`) | `998b8415…` / buildId `GeUDPVA1srqOZmr7GsAjB` / builtAt `2026-12-09T15:10:24Z` | HTTP 200 JSON |
| Public `https://www.celeventic.com/api/health` | same `998b8415…` | HTTP 200 JSON |
| Integration tip `integration/post-hetzner-migration` | see `git rev-parse HEAD` (was `92babb13` at open; moves with commits) | local tip; **53+ ahead of origin** |
| Integration `:3000` acceptance server | `5236f2e6…` (production-mode build, not tip) | `/api/health`; owned by acceptance work — do not kill |
| Last-known `origin/release/production-origin-security` | `5cf86ba1` (local remote-tracking; fetch blocked) | GitHub SSH `Permission denied (publickey)` |
| Last-known `origin/main` | `fcef9138` | local remote-tracking only |

**Match verdict:** production ≠ integration tip (prod is ancestor; **355** commits behind tip at open).  
**Post-release framing:** **NO-GO** — treat as *pre-release / current-production stabilization*, not post-deploy QA of a new RC.

**Production mutation this session:** none (read-only inspect of `:3001` / live domain / systemd / worktree).

---

## Operational health snapshot

| Check | Status | Evidence |
|---|---|---|
| `celeventic.service` | Verified running | active since 2026-12-14 06:59:56 UTC; `next-server` on `127.0.0.1:3001` |
| `celeventic-worker.service` | Verified running | video/jobs worker tick 15s; queues listed at start |
| Postgres `127.0.0.1:5432` | Partial | TCP open; prod app uses **SQLite** `file:…/prisma/production.db` |
| Redis `127.0.0.1:6379` | Verified | TCP `PING` → `PONG` |
| Nginx → `:3001` | Verified | `www.celeventic.com` proxies to `127.0.0.1:3001` |
| Host memory | Verified | ~15 GiB; ~2.2 GiB used; ~2.0 GiB swap used; load ~0.5–2.0 |
| Prod next RSS | Verified | ~460–470 MiB RSS; systemd MemoryCurrent ~600 MiB class |
| Worker RSS | Verified | ~28–34 MiB |
| Homepage TTFB samples `:3001` | Verified | ~33–94 ms (5 samples) |
| `/api/health` latency | Verified | ~3–4 ms |
| Nginx access/error logs | Not run | Permission denied for `celeadmin` |
| journald err priority | Partial | no `-p err` lines; warning-class Server Action + RESEND notes visible |

---

## Legend

| Status | Meaning |
|---|---|
| **Verified** | Exercised this pass with HTTP/log/unit evidence |
| **Partial** | Some signal; not full journey / auth / money path |
| **Failed** | Broken or unsafe against customer expectations |
| **Not run** | In scope but not executed this pass |
| **N/A** | Not applicable on current production commit / flags |

---

## Customer journeys & surfaces

### Public marketing / legal

| Surface | Status | Notes / evidence |
|---|---|---|
| `/` | Verified | 200; ~376 KB; viewport meta present |
| `/pricing` | Verified | 200 |
| `/discover` | Verified | 200 |
| `/invitations` | Verified | 200 |
| `/invitations/catalogue` | Verified | 200 |
| `/templates` → catalogue | Verified | 307 → `/invitations/catalogue` |
| `/digital-cards` | Verified | 200 (large HTML) |
| `/marketplace` | Verified | 200 |
| `/experience` | Verified | 200 |
| `/guide` | Verified | 200 |
| `/legal/privacy` `/legal/terms` `/legal/contact` | Verified | 200 |
| `/manifest.json` `/robots.txt` `/sitemap.xml` | Verified | 200 |

### Authentication

| Surface | Status | Notes / evidence |
|---|---|---|
| `/auth/login` `/auth/register` `/auth/forgot-password` | Verified | 200 public |
| `/api/auth/session` | Verified | 200 `{}` unauthenticated |
| `/api/auth/providers` | Verified | Google + credentials; URLs on `www.celeventic.com` |
| `/api/auth/signin` → login | Verified | 302 → `/auth/login?callbackUrl=https://www.celeventic.com…` |
| **Unauthenticated `/dashboard` / `/admin` via live domain** | **Failed** | `Location: https://localhost:3001/api/auth/signin?…` — customers sent off-site to localhost. Root cause: Next bind `127.0.0.1` + next-auth default sign-in origin. **Fix prepared on integration** (middleware + `localRedirectBase`); **not** hot-patched to production. |
| Signed-in session / MFA / password reset email | Not run | Needs synthetic account; RESEND_DISABLED observed in prod logs |
| Google OAuth live round-trip | Not run | |

### Organizer dashboard (auth-gated)

| Surface | Status | Notes / evidence |
|---|---|---|
| `/dashboard` and nested routes | Partial | Unauth correctly **gated** (307) but **wrong Location host** on live (see above). Route inventory exists in integration (`src/app`); full signed-in UI **Not run**. |
| Events / guests / invitations / tickets / seating / QR / scan | Not run | Require session |
| CelePay / CeleWallet / CelePocket dashboard | Not run | Live money gated by design; honesty UI not browser-checked this pass |

### Invitations / RSVP / ticketing / admission

| Surface | Status | Notes / evidence |
|---|---|---|
| `/invite/[link]` unknown tokens | Partial | `/invite/demo` `/invite/test` → 200 soft page (not 404); real token journey **Not run** |
| `/invitations/templates/forever-afaris-wedding` | Verified | 200 |
| `/tickets/my` `/tickets/guest` `/shop` | Failed / N/A on prod commit | **404** on live `998b8415` (routes present on integration tip — confirms deploy lag) |
| `/qr/[token]` unknown | Partial | `/qr/demo` 200 |
| `/admission/[token]` unknown | Partial | `/admission/demo` 404 |
| `/api/tickets` `/api/invitations` | Verified | **401** unauthenticated (good fail-closed) |
| `/api/admin/stats` | Verified | **403** unauthenticated |
| NFC `/n/` `/c/` `/tap/` | Partial | demo tokens redirect or 200; real NFC destination **Not run** |
| Worker job queues | Partial | Worker up; no error lines in 24h sample |

### MemoryBook / media / uploads

| Surface | Status | Notes / evidence |
|---|---|---|
| `/memorybook/[publicId]` | Partial | `/memorybook/demo` 404 on prod |
| MemoryBook export reliability | Not run | Tip has prior TS fix (`2a5a1be1`); not in production |
| Upload/download / missing media | Not run | nginx `client_max_body_size 2G`; no access-log privilege |
| `/memory-upload/[eventToken]` | Not run | |

### Payments / ledger

| Surface | Status | Notes / evidence |
|---|---|---|
| Paystack webhooks | Not run | `/api/webhooks/paystack` 404 on this probe path |
| Ledger consistency | Not run | No financial mutation; preserve customer data |
| Live CeleWallet | N/A | Must remain gated without REG |

### Security / abuse

| Check | Status | Notes |
|---|---|---|
| Admin API without session | Verified | 403 |
| Ticket/invitation APIs without session | Verified | 401 |
| Setup routes blocked at nginx | Verified | `location ^~ /api/setup/` → 404 |
| Server Action mismatch logs | Failed / Partial | Repeated `Failed to find Server Action` / bad reference ID ~20:14 UTC — classic stale-client vs old deploy; customer impact intermittent |
| Unauthorized access full matrix | Not run | |

### Mobile / performance / language

| Check | Status | Notes |
|---|---|---|
| Viewport meta on `/` | Verified | `width=device-width`, `viewport-fit=cover` |
| Browser harness / Playwright live | Not run | `:3000` reserved for acceptance agent `d145a6ce` |
| Customer-facing infra language on login HTML | Verified | no postgres/redis/hostinger leak in login HTML sample |
| Page weight | Partial | Home ~376 KB HTML; digital-cards ~1.3 MB HTML — watch mobile |

### Background / email

| Check | Status | Notes |
|---|---|---|
| RSVP organizer email | Failed / Partial | journal: `RESEND_DISABLED` — organizer notification skipped |
| Cron / smartcard renewals | Not run | |

---

## Defect register (priority)

| ID | Priority | Defect | Impact | Reproduction | Disposition |
|---|---|---|---|---|---|
| QG-PR-001 | **P0** | Live `/dashboard` & `/admin` redirect to `https://localhost:3001/api/auth/signin` | Auth navigation broken for unauthenticated deep links / bookmarks | `curl -D- https://www.celeventic.com/dashboard` | **Fixed in integration** (`localRedirectBase` + middleware gate). Needs RC → controlled release. **Do not hot-patch prod.** |
| QG-PR-002 | **P0** | Production still on `998b8415` (2026-12-05); integration tip hundreds of commits ahead | Missing tickets/shop routes (404), accumulated fixes not live | health commit vs `git rev-parse` | **NO DEPLOY** — founder-controlled release only |
| QG-PR-003 | **P1** | Server Action ID mismatches in prod logs | Intermittent mutation/UI failures for clients holding newer action IDs | journalctl `celeventic.service` ~20:14 | Clears with coherent deploy + client refresh; no prod restart this session |
| QG-PR-004 | **P1** | `RESEND_DISABLED` skips RSVP organizer notification | Organizers may not get email on accept | journal 21:23 UTC | Config/ops; reproduce in integration with mail sandbox |
| QG-PR-005 | **P2** | GitHub SSH auth blocked — cannot fetch/push approved RC | Release sync stalled | `git fetch` → `Permission denied (publickey)` | Founder key/agent access (see blocker command) |
| QG-PR-006 | **P2** | Tip rebuild gated by swap pressure / dual builds historically | Delays RC artifact | prior register + swap ~2 GiB | Founder may clear stale swap when MemAvailable healthy |
| QG-PR-007 | **P3** | nginx logs unreadable by `celeadmin` | Weakens continuous assessment | Permission denied | Founder: grant `adm`/ACL or log ship |

---

## Route inventory scope (integration source)

- **Pages:** ~221 `page.tsx` under `src/app` (customer + admin).  
- **API routes:** ~572 `route.ts`.  
- Full enumerated coverage is **Not run** end-to-end; this register prioritizes customer journeys and fail-closed API probes. Extend rows as acceptance agent completes signed-in passes on `:3000`.

---

## Stabilization process (standing)

1. Detect / rank defects (this file + `docs/progress/ECOSYSTEM_PROGRESS_REGISTER.md`).  
2. Reproduce on **integration** (`127.0.0.1:3000` or isolated DB) — never mutate `:3001`.  
3. Implement **critical-only** fixes; unit/targeted tests; commit on integration branch.  
4. Sync GitHub when auth works; build under memory lock; no gate bypass.  
5. Prepare RC + founder controlled release steps; production correction **only** via that path.

---

## Founder blockers (copy/paste)

### GitHub auth (do not generate new keys)

```bash
ssh-add -l
ssh -T git@github.com
# If denied, ensure the GitHub-authorized key is loaded, e.g.:
ssh-add ~/.ssh/id_ed25519_github_celeventic
cd /home/celeadmin/apps/celeventic-integration
git fetch origin
git push -u origin HEAD
```

### Controlled release (only after founder approval of exact RC commit)

Do **not** run until founder authorizes. Fix train: integration → GitHub → build/test → controlled release into `celeventic-production`. Preserve SQLite customer data; no ad-hoc migrate/restart from agents without approval.
