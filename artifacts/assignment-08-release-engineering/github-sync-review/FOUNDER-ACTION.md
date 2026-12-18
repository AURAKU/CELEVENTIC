# Founder action required before any GitHub push

GitHub SSH authentication **failed again** at 2026-12-18T20:38:32Z and 2026-12-18T20:38:47Z.

Exact error: `git@github.com: Permission denied (publickey).`

Existing key (do not replace unless you choose to):

- File: `~/.ssh/id_ed25519_github_celeventic`
- Fingerprint: `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE`
- Comment: `celeventic-hetzner-dev`
- Public key: `existing-public-key.pub`

What did **not** change since the 20:10Z review:

- Public HTTPS observation of `integration/post-hetzner-migration`: still `ff9a5e86d056ac60eb53b35a71c488b7276c32e4`
- Local HEAD: still `549ab1fb1a40163fde991fc1ed12164ca6fc334e`
- Provisional outgoing range: `ff9a5e86d056ac60eb53b35a71c488b7276c32e4..549ab1fb1a40163fde991fc1ed12164ca6fc334e` (26 commits, 190 files)
- Prior committed-range secret scan, including MemoryBook fixtures, still applies

What **did** change:

- Dirty working tree porcelain count is now 229 (was 221). Those uncommitted files remain **excluded** from any push of current HEAD.

Public HTTPS is labeled **NON-AUTHORITATIVE / stale until authenticated fetch**. It is not a substitute for `git fetch` after SSH succeeds.

Required sequence:

1. Restore GitHub authorization for that existing public key on `AURAKU/CELEVENTIC`.
2. Confirm `ssh -T git@github.com` succeeds.
3. Authenticated `git fetch origin` (no push).
4. Reconfirm remote tip of `integration/post-hetzner-migration`.
5. If remote tip is still `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` and HEAD is still `549ab1fb1a40163fde991fc1ed12164ca6fc334e`, explicitly authorize a normal push of the 26-commit range `ff9a5e86..549ab1fb`.
6. If the remote tip differs, stop for a new ancestry review.

No push has been made.
