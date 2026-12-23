# Assignment 18 — Release B production approval package

**Captured:** 2026-12-23T11:42Z; **superseded for execution procedure** by [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md) at 12:51Z.  
**Authorization status:** **NONE** — Gate B **CLOSED**  
**Technical decision:** **NO-GO** for production deployment and live `prisma migrate deploy` until all GO criteria below are satisfied and founder signs the authorization block.  
**Acknowledged RC now:** `e2518b70` / `2zVi4Pdq32YKYfmRt_cjr` / artifact SHA `f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8`. Execution procedure: [`RELEASE_B_CUTOVER_PREP.md`](./RELEASE_B_CUTOVER_PREP.md).

**Addendum A:** Centralized integration management is now a Gate B acceptance requirement. Published candidate `a191961f` is **not** the final Addendum A candidate. Live Paystack/Google/email credentials are **missing**. See [`ADDENDUM_A_VERIFICATION.md`](./ADDENDUM_A_VERIFICATION.md).

This package supersedes narrative drift only; it **inherits** verified evidence from Assignment 17 Gate B execution and migrate labs. Those drills are **not** repeated in Assignment 18.

---

## 1. Candidate identity triad (deploy target when authorized)

| Field | Value | Status |
|---|---|---|
| Branch | `release/a17-unified-candidate` | **VERIFIED** HTTPS ls-remote 11:32Z |
| Commit (full) | `a191961ff336b866b53213e96382913cc230d561` | **VERIFIED** |
| Commit (short) | `a191961f` | **VERIFIED** |
| BUILD_ID | `YYEdFxSit4ujyiLVVq87-` | **VERIFIED** isolated candidate boots |
| CI run | [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) | **VERIFIED** success `2026-12-23T08:53:13Z` completed |
| Artifact path | `/tmp/a17-rc-artifact-a191961f/integration-a191961ff336-YYEdFxSit4ujyiLVVq87-.tar.gz` | **VERIFIED** on disk |
| Artifact SHA-256 | `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` | **VERIFIED** recomputed 11:32Z |
| Prisma migrations (candidate) | **61** | **VERIFIED** on rehearsed DB copies only |
| Prisma schema file SHA-256 (candidate) | `a11424985bbf447c63828144eb9b4d16f1b845cfd59b758eadd0aa56f8d419b1` | **VERIFIED** A17 |

**CI success is not production deployment.**

### Current production triad (pre-cutover — do not change without authorization)

| Field | Value | Verified 11:30Z |
|---|---|---|
| Commit | `c1c5b0f62091457156807c9d200b653ad54be973` | www `/api/health` |
| BUILD_ID | `UmflPCxFWV_iMjl7_kGb_` | www `/api/health` |
| Started | `2026-12-23T11:08:02.636Z` | health payload |
| Migrations (live) | **42** | read-only probes / backups — unchanged this pass |

---

## 2. Schema and migrate plan (Gate B only)

Gate A was a **no-migrate** application swap. Gate B is **not** Gate A.

| Step | Action | Authorized now? |
|---|---|---|
| 1 | Stop `celeventic` / plan worker alignment | **No** |
| 2 | Fresh hourly backup + sidecar integrity | **No** (reuse evidence until go-live window) |
| 3 | `npx prisma migrate deploy` on **live** `production.db` 42→61 | **No** |
| 4 | Deploy immutable artifact from `a191961f` triad | **No** |
| 5 | Map production data directories (uploads, var, cache) | **No** |
| 6 | Restart app + **align worker** to Release B tree + schema 61 | **No** |
| 7 | Post-deploy smoke + founder login | **No** |

### Rehearsed evidence (accepted — do not re-run unless backup ages out)

**Lab:** `/tmp/a17-gate-b-20261223T1100Z/`  
**Source backup:** `/var/backups/celeventic/database/production-20261223-110000.db`  
**Source SHA-256:** `508e38b6394445f135c64e3934ba8fb379c012f7165825662d11d2808f764093`  
**Latest hourly on host at capture:** same file (11:00 timer); no newer backup than rehearsal source at 11:32Z.

| Invariant | Pre-migrate | Post-migrate (copy) |
|---|---|---|
| `_prisma_migrations` count | 42 | 61 |
| Users | 22 | 22 |
| User-id SHA-256 (newline-joined ids) | `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` | unchanged |
| Events / guests / invitations | 11 / 648 / 631 | unchanged |
| Payments / wallets | 36 / 10 | unchanged |
| Wallet sum / payment sum | 2700 / 8727 | unchanged |
| `pragma integrity_check` | ok | ok |
| `pragma foreign_key_check` | — | 0 violations |
| Tables | 265 | 326 |
| `memory_books` | absent | present (0 rows) |

**Fresh backup requirement at go-live:** backup **younger than 3 hours**, sidecar match, `integrity_check` ok, repeat isolated migrate on **that** file before live migrate.

---

## 3. Rollback

| Layer | Gate A | Gate B (after live 42→61) |
|---|---|---|
| Application | `gate-a-rollback.sh` → BUILD `GeUDPVA1srqOZmr7GsAjB` | Old Dec 9 BUILD may **not** start against schema **61** |
| Database | No migrate — copy rollback trivial | Schema rollback = **reviewed recovery**, not automatic |
| Isolated proof | Rollback copy 42 + old BUILD health on `:3039` **VERIFIED** on copy 11:01Z | Preserved in gate-b lab |

Do not restore an hourly backup over live customer writes without a founder-approved recovery plan.

---

## 4. Worker, uploads, and infrastructure mapping

| Component | Current state | Gate B requirement |
|---|---|---|
| `celeventic.service` | Release A BUILD `UmflPCxFWV_iMjl7_kGb_` on current production app path | Switch to **artifact** from `a191961f` triad |
| `celeventic-worker.service` | **December 9** cwd `/home/celeadmin/apps/celeventic-production`; started `2026-12-14T06:59:56Z`; schema **42** | **Must** align worker codebase + env with Release B after migrate — Gate A intentionally left worker stale |
| Production uploads | ~396 files; www `/uploads/` **200** | Deploy must map `/home/celeadmin/apps/celeventic-production/public/uploads` — isolated candidate labs showed **404** without mapping |
| Preview `:3000` | `c1e88f98` / `integration-test.db` | **Do not** promote preview tree or DB to www |
| nginx www | `proxy_pass` → `127.0.0.1:3001` | Unchanged until cutover |
| Google OAuth | **No** `GOOGLE_CLIENT_ID` / `SECRET` in production `.env` | Journal: `client_id is required` — configure before accepting Google sign-in (see §6) |

---

## 5. Quality and test evidence (candidate worktree)

**Worktree:** `/tmp/a17-rc-worktree` @ `a191961f`

| Suite | Result | When | Notes |
|---|---|---|---|
| `test:assignment-12b` | 4/4 pass | A17 11:00Z | Machine census — **not** commercial completion |
| Route inventory tests | pass | A17 | |
| `test:auth` | 46/46 | `/tmp/a17-release-b-post-gate-a-20261223T1115Z/` | Post-Gate-A lab |
| `test:authorization` | 18/18 | same | |
| `test:integrity` | 11/11 groups | A17 11:24Z | Transient flake then green |
| `test:admission` | 463/469 | A17 11:23Z | 6 catalogue tests need migrated DB — not a prod finding |

---

## 6. Authentication and OAuth

| Check | Status |
|---|---|
| Gate A auth-origin / forwarded host | **VERIFIED** MACHINE_CHECKS_PASS 11:13Z |
| `/dashboard` unauth redirect | **VERIFIED** 11:30Z → `https://www.celeventic.com/auth/login?callbackUrl=%2Fdashboard` |
| Signed-in customer login on www | **NOT VERIFIED** |
| Signed-in administrator login on www | **NOT VERIFIED** |
| Wrong-password behavior (isolated copy) | **401** on lab — not signed-in acceptance |
| Google OAuth on www | **BROKEN** without env — founder must set redirect `https://www.celeventic.com/api/auth/callback/google` + secrets on host only |

**Do not** reset passwords or reseed production users for testing.

---

## 7. Assignment 12B commercial acceptance

**Status: NOT COMPLETE.** Machine gates passing does **not** close 12B.

Authoritative register: [`docs/engineering/assignment-12b/15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md`](../assignment-12b/15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md)

| ID | Summary | Gate B impact |
|---|---|---|
| D12B-01 | Configuration engine **NOT IMPLEMENTED** | Constitution release blocker |
| D12B-05 | Distinct admin roles **NOT IMPLEMENTED** | High |
| D12B-02–04, 06–08, 10–11 | PARTIAL / BLOCKED items | Must be waived explicitly or remediated per founder |

Configuration engine remains **NOT IMPLEMENTED**.

---

## 8. Platform parity summary (detail in matrix)

| Probe 11:30Z | www | preview `:3000` |
|---|---|---|
| `/shop` | **404** | **200** |
| `/tickets/catalogue` | **404** | **200** |
| `/api/health` commit | `c1c5b0f6` | `c1e88f98` |

Full matrix: [`PLATFORM_PARITY_MATRIX.md`](./PLATFORM_PARITY_MATRIX.md).

---

## 9. Post-deploy smoke checklist (execute only after deploy)

1. www `/api/health` → authorized Release B **commit + BUILD_ID + artifact SHA** recorded in dashboard.
2. `/dashboard` and `/admin` unauth → `https://www.celeventic.com/auth/login` with correct `callbackUrl`.
3. Founder: existing **customer** sign-in, session refresh, logout, sign-in again.
4. Founder: existing **administrator** sign-in and `/admin` access.
5. Public-link regression: invitations, CeleYou, NFC, guest QR, `/uploads/` samples.
6. `/tickets/catalogue` and `/shop` return **200** (platform gap closed).
7. User count **22**, wallet sum **2700**, payment sum **8727** unless documented legitimate writes during window.
8. Calling still **501**; CelePalm fail-closed; live money still gated.
9. Preview `:3000` unchanged unless separate authorization.
10. Update [`RELEASE_DASHBOARD.md`](../assignment-17/RELEASE_DASHBOARD.md) + Assignment 18 README.

---

## 10. Genuine blockers (summary)

1. **Founder-verified** signed-in customer + admin login on live www.
2. **Assignment 12B commercial acceptance NOT COMPLETE** (incl. D12B-01 configuration engine).
3. **Explicit written Gate B authorization** naming commit, BUILD_ID, artifact SHA.
4. **Live migrate plan** reviewed (42→61, downtime, rollback limits).
5. **Worker cwd** still Dec 9 — must be planned in cutover.
6. **Uploads mapping** required for media parity.
7. **Google OAuth** if Google sign-in is in acceptance scope.
8. **M4 `a018c2d1`** — not on GitHub; unrelated to RC SHA unless founder ties it to a required fix.
9. Product matrix **PARTIAL** (device matrix, vertical OS journeys, `/qr/scan` behavior change vs current www 200).

---

## 11. GO criteria (when founder *may* authorize Gate B)

All must be true:

- [ ] Founder completed signed-in **customer** and **admin** login on **current** www (post-Gate A) and recorded outcome.
- [ ] Founder accepts **12B** status (complete **or** explicit written waiver of listed blockers per constitution policy).
- [ ] Founder signs authorization block (§12) naming the **exact** CI-green candidate that includes Addendum A repairs. `a191961f` remains the last published RC and is **not** sufficient for Addendum A acceptance.
- [ ] Fresh backup **< 3h** with sidecar match + repeated isolated migrate on that file.
- [ ] Cutover plan includes **worker** upgrade and **uploads** path map.
- [ ] Google OAuth configured **if** required for acceptance.
- [ ] Production `ENCRYPTION_KEY` present before Admin-stored provider secrets are relied on.
- [ ] Paystack and other required providers show **Connected** or an explicit founder waiver; live methods currently report Paystack `connected: false`.
- [ ] Addendum A admin acceptance on the authorized candidate: unauthorized 403, authorized configure/test/disable, secrets absent from responses.
- [ ] Rollback limitations understood (app rollback ≠ schema rollback after 61).

Until all are satisfied: **Technical NO-GO. Gate B CLOSED.**

---

## 12. Founder authorization block

```
I authorize Gate B production cutover for Celeventic www (:3001).

Authorized commit:     [exact CI-green candidate that includes Addendum A repairs]
Authorized BUILD_ID:     [BUILD_ID of that candidate]
Authorized artifact SHA: [SHA-256 of that candidate artifact]

Last published RC (NOT sufficient for Addendum A): a191961f / YYEdFxSit4ujyiLVVq87- / a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30
Integration repairs published: 6a2b091c (not a Release B BUILD)

I confirm:
- Pre-cutover www was c1c5b0f6 / UmflPCxFWV_iMjl7_kGb_ with schema 42.
- I completed signed-in customer and admin login on www after Gate A: [ ] YES  [ ] NO
- 12B commercial acceptance: [ ] COMPLETE  [ ] WAIVED (list IDs): ___________
- Migrate window approved: ___________ UTC
- Backup file used: production-________________.db

Signature / date: _________________________
```

**Unsigned = no Gate B.**

---

## Related documents

| Doc | Role |
|---|---|
| [`SOURCE_RECONCILIATION.md`](./SOURCE_RECONCILIATION.md) | GitHub + dirty tree |
| [`ADDENDUM_A_INTEGRATION_INVENTORY.md`](./ADDENDUM_A_INTEGRATION_INVENTORY.md) | Provider inventory + live credential facts |
| [`ADDENDUM_A_ADMIN_ACCEPTANCE.md`](./ADDENDUM_A_ADMIN_ACCEPTANCE.md) | Admin action matrix |
| [`../assignment-17/GATE_B_EXECUTION_PACKAGE.md`](../assignment-17/GATE_B_EXECUTION_PACKAGE.md) | Infrastructure + OAuth detail |
| [`../assignment-17/RELEASE_B_DEPLOYMENT_PACKAGE.md`](../assignment-17/RELEASE_B_DEPLOYMENT_PACKAGE.md) | Prior NO-GO package |
| [`../assignment-17/GATE_A_APPROVAL_PACKAGE.md`](../assignment-17/GATE_A_APPROVAL_PACKAGE.md) | Prerequisite |

**Gate B: CLOSED. Release B production: NO-GO.**