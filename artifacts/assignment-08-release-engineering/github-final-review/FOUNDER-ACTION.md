# Founder action — GitHub final review

This worker did **not** push, commit, replace keys, or restart the SSH agent.

## Facts

- Local HEAD is still `549ab1fb1a40163fde991fc1ed12164ca6fc334e`.
- Reviewed range: `ff9a5e86d056ac60eb53b35a71c488b7276c32e4..549ab1fb1a40163fde991fc1ed12164ca6fc334e` (26 commits).
- Founder terminal previously verified remote HEAD `ff9a5e86` and a working SSH agent. That result was **not** reproduced inside this Cursor process.
- This Cursor process: `SSH_AUTH_SOCK` unset; existing key file requires a passphrase; `ssh -T` and authenticated fetch failed with `Permission denied (publickey)`.
- Public HTTPS `ls-remote` still shows `ff9a5e86`. That is not an authenticated fetch.
- Outgoing-history secret scan: **PASS**. No usable production credentials found in the 26 commits. MemoryBook fixtures are synthetic test values already on the public remote tip.
- Write dry-run from this environment: **failed**, exit 128. Write permission was **not** verified here.
- Uncommitted dirty-tree work is **not** in the 26-commit checkpoint.
- Committed CI does not upload a downloadable Next.js artifact. Uncommitted CI changes are not live on GitHub.

## Decisions still required

1. If you want this Cursor environment to fetch or dry-run successfully, unlock the existing passphrase-protected key in an agent that **this** process can see. Do not generate a replacement key unless you choose to. Do not restart an agent from this worker.
2. From the founder terminal that already authenticates, run authenticated `git fetch origin integration/post-hetzner-migration` and confirm the remote tip is still `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`. If it moved, stop for a new ancestry review.
3. Explicitly authorize or refuse a **normal non-force push** of the reviewed 26-commit checkpoint `549ab1fb`. This worker will not push without that authorization.
4. Decide whether uncommitted work should later be committed using `scoped-commit-plan.md`. Do not include `.next*`, runtime DBs, `env.enc`, archives, or chrome-libs.
5. Decide whether CI should later upload `.next-verify` as a downloadable artifact. That is not in the committed workflow today.
6. Icon proposal files remain a separate approval. Do not merge them into the global registry as part of the GitHub sync.
7. Hold uncommitted `tsconfig.json` until local `.next-*` type includes are removed.

## What not to do from this review

- Do not force-push.
- Do not rewrite history.
- Do not treat stale local `origin` as a substitute for authenticated fetch.
- Do not assume uncommitted CI will run on GitHub.
- Do not disturb production `:3001` or preview `:3000` for this sync.
