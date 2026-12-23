# GitHub synchronization review — Celeventic

**Captured at:** 2026-12-18T20:38Z (re-attempt); prior attempt archived at 2026-12-18T20:10:22Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**Local HEAD:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e`  
**Mode:** read-only with respect to remotes. Authenticated fetch was **not** performed. Push was **not** attempted.

Evidence directory: `artifacts/assignment-08-release-engineering/github-sync-review/`  
Prior attempt preserved: `artifacts/assignment-08-release-engineering/github-sync-review/attempts/2026-12-18T20:10:22Z/`

---

## 1. GitHub SSH authentication

| Item | Result |
|---|---|
| Key file | `~/.ssh/id_ed25519_github_celeventic` |
| `ssh-keygen -lf` | `256 SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE celeventic-hetzner-dev (ED25519)` |
| Replacement key generated | no |
| SSH keys modified | no (mtime remains 2026-12-09 03:34:55 UTC) |
| `ssh -T git@github.com` with IdentitiesOnly + BatchMode | **FAILURE** |
| Exact error | `git@github.com: Permission denied (publickey).` |
| Exit code | `255` |
| This attempt | 2026-12-18T20:38:31Z and 2026-12-18T20:38:46Z |
| Prior attempts | 2026-12-18T20:07:58Z, 20:08:24Z, 20:10:22Z |

Commands used:

```
ssh -i /home/celeadmin/.ssh/id_ed25519_github_celeventic -o IdentitiesOnly=yes -o BatchMode=yes -T git@github.com
```

stdout: empty  
stderr: `git@github.com: Permission denied (publickey).`  
exit: `255`

```
GIT_SSH_COMMAND='ssh -i /home/celeadmin/.ssh/id_ed25519_github_celeventic -o IdentitiesOnly=yes -o BatchMode=yes' ssh -T git@github.com
```

stdout: empty  
stderr: `git@github.com: Permission denied (publickey).`  
exit: `255`

Verbose diagnostic: GitHub offered `publickey`. The client offered the existing ED25519 key. OpenSSH recorded `Server accepts key` for that fingerprint, then `No more authentication methods to try.` Authentication did **not** complete. GitHub host key matched `known_hosts`.

---

## 2. Fetch and remote identity

Authenticated `git fetch` was **not** run because SSH authentication failed. `.git/FETCH_HEAD` is absent. Local origin refs were not updated.

Local origin ref `origin/integration/post-hetzner-migration` remains `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`. That tracking ref is **not** treated as authoritative.

Independent **unauthenticated HTTPS** observation of the public repository `AURAKU/CELEVENTIC` at 2026-12-18T20:38:50Z. Label: **NON-AUTHORITATIVE / stale until authenticated fetch**.

- `git ls-remote` branch tip: `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`
- GitHub API branch SHA: `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`
- API commit date: 2026-12-15T00:00:10Z
- Repository visibility: public
- Repository `pushed_at`: 2026-12-15T00:06:42Z

Public HTTPS tip **did not change** since the 20:10Z review. Local HEAD **did not change**. Authenticated fetch is still required after SSH is restored, before any push.

---

## 3. Ancestry (provisional)

| Check | Result |
|---|---|
| Observed public HTTPS tip | `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` |
| Local HEAD | `549ab1fb1a40163fde991fc1ed12164ca6fc334e` |
| Merge-base | `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` |
| Public HTTPS tip is ancestor of HEAD | yes |
| HEAD is ancestor of public HTTPS tip | no |
| Ahead / behind vs public HTTPS observation | 26 / 0 |
| Linear history | yes (0 merge commits) |

Range label: **PROVISIONAL**. Corroborated by public HTTPS; authenticated fetch not performed.

---

## 4. Provisional outgoing commit range

**Base (exclusive):** `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`  
**Tip (inclusive):** `549ab1fb1a40163fde991fc1ed12164ca6fc334e`  
**Count:** 26 commits  
**Files touched:** 190  
**Insertions / deletions:** 17052 / 572  
**Files deleted:** 0  

```
2003682b fix(acceptance): secure lab seed and MemoryBook publish path
3d130940 feat(ticketing): template-first preview, guest pass shell, designed PDF export
631f7b11 docs(ticketing): Assignment 01 evidence, Guide, and preview-admission hardening
17a01000 docs(ticketing): record Assignment 01 follow-up checkpoint identity
0d2196f9 fix(ticketing): stamp published design revisions on issued tickets
21a14c1a docs(ticketing): record design-linkage checkpoint identity
87fcafe3 fix(ticketing): correct Atelier preview QR and seed artwork rendering
a26fe744 docs(ticketing): record corrective checkpoint and build identity
68da0954 docs(engineering): preserve 2026-12-18 weekly acceptance and controlled build script
ee67308b fix(build): avoid nested flock in controlled integration build
216ba23a docs(engineering): close Assignment 04 corrective with hardened build controls
270de571 docs(engineering): stamp Assignment 04 closure HEAD after B1 commit
01bf5892 docs(engineering): align A04 closure return card with tip HEAD
da8876f1 docs(engineering): record A04 takeover evidence on closure return card
f160cea0 docs(engineering): refresh Assignment 04 closure return card with verified evidence
c91eea81 docs(engineering): stamp Assignment 04 closure HEAD after evidence refresh
236c33d3 docs(engineering): record founder refusal of memory-check skip for A04 promote
9000d8df fix(build): recheck memory after lock; align MemoryBook route auth tests
59d9791e chore(git): keep local runtime data and Cursor rules out of accidental commits
3c38b205 fix(celewallet): run the isolated PostgreSQL 16 sandbox from user-space binaries
765a9066 feat(schema): add call sessions, CelePalm lifecycle records, and settled intents
3f4b046c feat(celepay): settle sandbox payment requests on the isolated wallet ledger
03bdc6a4 feat(celeme): complete messaging authorization, forwarding, and synthetic acceptance
a1b5a919 feat(celeme): add authenticated call signaling without claiming connected media
ccd4febc feat(celepalm): add software device lifecycle while matching stays gated
549ab1fb feat(admin): record commercial readiness and honest Guide copy for CeleMe, CelePay, and CelePalm
```

Full hashes: `outgoing-commits.txt`. Commit list matches the 20:10Z review.

The working tree is dirty. Porcelain count is now 229 (was 221 at 20:10Z). Uncommitted work is **not** in this 26-commit range. A push of current HEAD would not include it. MemoryBook fixture files are not dirty.

---

## 5. Sensitive-content inspection

HTTPS tip and local HEAD are unchanged, so the committed range is identical to the 20:10Z scan. That prior per-commit scan still applies. A full rescan was not required and was not repeated. Secret values are not stored in evidence.

| Finding | Result |
|---|---|
| Private keys / PEM / SSH keys | none in committed range |
| `.env`, `.env.production`, credentials.json | none committed in range |
| GitHub / AWS / Slack / Stripe / Paystack live or test secret keys | none |
| Database URLs with embedded passwords | none |
| Production SQLite / customer DB dumps | none |
| Committed founder-acceptance passwords | none |
| Intermediate-commit credential exposure | none found in prior per-commit scan of all 26 commits |

Hits classified as test/docs, not live credentials, remain those recorded in `secret-scan.json` and `REPORT` section 6.

---

## 6. MemoryBook test fixtures

Reconfirmed 2026-12-18T20:39:10Z:

- `src/server/memorybook/__tests__/media-list.test.ts`
- `src/server/memorybook/__tests__/revision-list.test.ts`
- `src/server/memorybook/__tests__/service.test.ts`
- `src/server/memorybook/__tests__/publication-password.test.ts`
- `src/server/memorybook/__tests__/policy.test.ts`
- `src/server/memorybook-export/__tests__/access.test.ts`

All six files already exist on the observed public HTTPS tip `ff9a5e86`. They use short synthetic publication-password fixtures. Fixture values are **not** production credentials and are **not** reproduced in this report.

Outgoing commit `9000d8df` modified `media-list.test.ts` and `revision-list.test.ts` for route-auth assertions. Fixture password lines shifted (media-list 180/184 → 185/189; revision-list 215 → 222); they were not newly introduced. The other four files remain byte-identical between public HTTPS tip and HEAD.

`scripts/lab-publish-accept-memorybook.ts` added in `2003682b` contains no password literals.

---

## 7. Credential exposure in intermediate commits

Because the committed range is unchanged, the prior conclusion still applies: each of the 26 commits was scanned, including intermediate tips. No file was deleted in the range. No private key, live token, `.env`, or production credential appeared in an intermediate commit and then disappeared. MemoryBook fixture strings already existed on the public remote before this range.

**Conclusion:** no production credential exposure was found in the reviewed committed range. Legitimate work is preserved. History was not rewritten.

---

## 8. Production / ports

Ports `127.0.0.1:3000` and `127.0.0.1:3001` remained listening. Production and preview were not modified.

---

## 9. Exact founder action required before any push

1. Restore GitHub authorization for the **existing** public key `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE` (`celeventic-hetzner-dev`) on `AURAKU/CELEVENTIC`. Do not replace the key unless you choose to.
2. After `ssh -T git@github.com` succeeds, run an authenticated `git fetch origin` and reconfirm the remote tip of `integration/post-hetzner-migration`.
3. If the fetched tip is still `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` and local HEAD is still `549ab1fb1a40163fde991fc1ed12164ca6fc334e`, explicitly authorize a **normal non-force push** of this provisional reviewed range:  
   `ff9a5e86d056ac60eb53b35a71c488b7276c32e4..549ab1fb1a40163fde991fc1ed12164ca6fc334e` (26 commits, 190 files).
4. If fetch shows a different remote tip, stop and re-review ancestry before any push.
5. Do not include the current uncommitted dirty tree unless those changes are committed and reviewed separately.

**Push remains unauthorized.** This review did not push, force-push, or rewrite history.
