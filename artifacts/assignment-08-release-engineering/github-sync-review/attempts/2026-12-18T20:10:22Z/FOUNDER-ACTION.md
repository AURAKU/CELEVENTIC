# Founder action required before any GitHub push

GitHub SSH authentication **failed**.

Exact error: `git@github.com: Permission denied (publickey).`

Existing key (do not replace unless you choose to):

- File: `~/.ssh/id_ed25519_github_celeventic`
- Fingerprint: `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE`
- Comment: `celeventic-hetzner-dev`
- Public key: `existing-public-key.pub`

Required sequence:

1. Restore GitHub authorization for that existing public key on `AURAKU/CELEVENTIC`.
2. Confirm `ssh -T git@github.com` succeeds.
3. Authenticated `git fetch origin` (no push).
4. Reconfirm remote tip of `integration/post-hetzner-migration`.
5. If remote tip is still `ff9a5e86d056ac60eb53b35a71c488b7276c32e4` and HEAD is still `549ab1fb1a40163fde991fc1ed12164ca6fc334e`, explicitly authorize a normal push of the 26-commit range `ff9a5e86..549ab1fb`.
6. If the remote tip differs, stop for a new ancestry review.

Public HTTPS currently shows the remote tip still at `ff9a5e86`. That observation is not a substitute for authenticated fetch.

No push has been made.
