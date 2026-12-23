# Independent GitHub verification (no `gh`, no SSH agent)

Use when the host cannot `git push` (BatchMode publickey) and `gh` is not installed. All checks below are read-only against the public GitHub REST API.

**Verified at:** 2026-12-14T11:43Z  
**Repository:** `AURAKU/CELEVENTIC`  
**Release branch (API):** `release/production-origin-security`

---

## 1. Remote branch tip vs local RC worktree

**Local verified tip** (`/home/celeadmin/apps/celeventic-security-origin`):

| SHA | Role |
|-----|------|
| `e9af3102703a93b3aebf197f913b31ad49ff5bec` | Proposed deploy tip (CI workflow + typecheck fix) |
| `a1e5115191c540f8664ecda2897480accd060e43` | Security payload (limiter + origin + Prisma pins) |

**GitHub branch tip (unauthenticated API):**

```bash
curl -sS "https://api.github.com/repos/AURAKU/CELEVENTIC/commits/release/production-origin-security" \
  | python3 -c "import sys,json; c=json.load(sys.stdin); print(c['sha'])"
```

**Observed:** `a1e5115191c540f8664ecda2897480accd060e43` — local is **ahead by 2** (`15223881`, `e9af3102`).

**Local tip not on GitHub:**

```bash
curl -sS -o /dev/null -w "%{http_code}\n" \
  "https://api.github.com/repos/AURAKU/CELEVENTIC/commits/e9af3102703a93b3aebf197f913b31ad49ff5bec"
```

**Observed:** `422` (commit not found).

---

## 2. Release workflow file on GitHub

`release-security-ci.yml` exists only in local commits `15223881` and later. It is **not** on the published branch yet.

```bash
curl -sS "https://api.github.com/repos/AURAKU/CELEVENTIC/contents/.github/workflows/release-security-ci.yml?ref=release/production-origin-security"
```

**Observed:** HTTP `404` Not Found.

**Registered workflows (API):** only `CI` at `.github/workflows/ci.yml` — no “Release security CI” workflow until the file is pushed.

---

## 3. Actions runs on the release branch

```bash
curl -sS "https://api.github.com/repos/AURAKU/CELEVENTIC/actions/runs?branch=release/production-origin-security&per_page=5" \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print('total_count', d.get('total_count'))"
```

**Observed:** `total_count` **0** — **Release security CI has never run** on GitHub for this branch.

Integration CI #122 (`7eca5527`, run `49271335213`) is **not** a substitute.

---

## 4. Push attempt from this host (recorded)

```bash
cd /home/celeadmin/apps/celeventic-security-origin
GIT_SSH_COMMAND="ssh -o BatchMode=yes" git push -u origin release/production-origin-security
```

**Result:** `Permission denied (publickey)` — passphrase-protected deploy key; no `ssh-agent` in agent session.

**Founder / operator unblock (pick one):**

1. Start `ssh-agent`, `ssh-add` the GitHub key (passphrase kept), then push from the RC worktree:
   `git push -u origin release/production-origin-security`
2. Push the same two commits from a machine that already has GitHub SSH access.

**Expected after successful push:**

- Branch tip API returns `e9af3102703a93b3aebf197f913b31ad49ff5bec`
- Contents API returns `release-security-ci.yml` on that ref
- A new Actions run named **Release security CI** starts (`on: push` to `release/production-origin-security`)

---

## 5. Post-push verification (browser or curl)

**Branch tip:**

https://github.com/AURAKU/CELEVENTIC/commits/release/production-origin-security

**Workflow (after push):**

https://github.com/AURAKU/CELEVENTIC/actions/workflows/release-security-ci.yml

**Latest run for branch:**

```bash
curl -sS "https://api.github.com/repos/AURAKU/CELEVENTIC/actions/runs?branch=release/production-origin-security&per_page=1" \
  | python3 -c "
import sys,json
r=json.load(sys.stdin).get('workflow_runs',[{}])[0]
print('workflow', r.get('name'))
print('head_sha', r.get('head_sha'))
print('status', r.get('status'), 'conclusion', r.get('conclusion'))
print('html_url', r.get('html_url'))
"
```

**GO criterion for CI:** `head_sha` = `e9af3102…`, workflow name = **Release security CI**, `conclusion` = `success`.

---

## 6. Rate limits

Unauthenticated API: 60 requests/hour per egress IP. If limited, use the GitHub web UI links in section 5 or install `gh auth login` on an operator machine.

```bash
curl -sS "https://api.github.com/rate_limit" | python3 -c "import sys,json; print(json.load(sys.stdin)['rate'])"
```

---

## 7. Related SHAs (unchanged this pass)

| Role | SHA |
|------|-----|
| Live production | `998b84157e110792693b12e3f72f402127d695ec` |
| Integration CI baseline | `7eca5527c14eebdc33fb60edcb11218f442ed14c` |
| Integration gate artifacts HEAD | `561b8c6d` (local; push blocked same as RC) |
| Security payload | `a1e5115191c540f8664ecda2897480accd060e43` |
| Proposed deploy tip | `e9af3102703a93b3aebf197f913b31ad49ff5bec` |

**Production deploy remains NO-GO** until Redis is wired, `e9af3102` is on GitHub with green Release security CI, and founder approves restart.