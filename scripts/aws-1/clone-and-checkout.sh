#!/usr/bin/env bash
# AWS-1B — Clone private Celeventic repo and check out the approved branch.
# RUN ON THE AWS DEV SERVER as the non-root ubuntu user.
#
# Authentication options (pick ONE — never paste tokens into Cursor chat):
#   A) SSH deploy key loaded in ~/.ssh (recommended)
#   B) GitHub CLI: gh auth login (device flow in the SSM session)
#   C) HTTPS with a credential helper you configure yourself
set -euo pipefail

BRANCH="${CELEVENTIC_BRANCH:-feature/celeventic-unified-ecosystem}"
DEST="${CELEVENTIC_DIR:-$HOME/CELEVENTIC}"
# Set CELEVENTIC_GIT_URL before running, e.g.:
#   export CELEVENTIC_GIT_URL="git@github.com:YOUR_ORG/CELEVENTIC.git"
GIT_URL="${CELEVENTIC_GIT_URL:-}"

log() { printf '[aws-1-clone] %s\n' "$*"; }
die() { printf '[aws-1-clone] ERROR: %s\n' "$*" >&2; exit 1; }

[[ -n "$GIT_URL" ]] || die "Set CELEVENTIC_GIT_URL to your private repo SSH/HTTPS URL (do not paste secrets into chat)."

if [[ -d "$DEST/.git" ]]; then
  log "Repo exists at $DEST — fetching"
  git -C "$DEST" fetch --all --prune
else
  log "Cloning into $DEST"
  mkdir -p "$(dirname "$DEST")"
  git clone "$GIT_URL" "$DEST"
fi

cd "$DEST"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH" || log "ff-only pull skipped (no remote tracking yet)"

REQUIRED_COMMITS=(
  "8c7fe139"
  "e23a7759"
  "4ad22230"
  "96b1cfcd"
)

log "Verifying required commits are reachable from HEAD ancestry / repo"
for c in "${REQUIRED_COMMITS[@]}"; do
  if git cat-file -e "${c}^{commit}" 2>/dev/null; then
    log "  OK commit present: $c"
  else
    die "Missing required commit $c — fetch full history before remote Phase 10.2G execution"
  fi
done

if [[ -d docs/acceptance-evidence/phase10_2 ]]; then
  log "Acceptance evidence directory present: docs/acceptance-evidence/phase10_2"
  find docs/acceptance-evidence/phase10_2 -type f | wc -l | xargs -I{} log "  evidence files: {}"
else
  die "Missing docs/acceptance-evidence/phase10_2 — do not proceed"
fi

log "Checked out $(git rev-parse --short HEAD) on $BRANCH"
log "NEXT: create .env.local from .env.example with DEV-ONLY values; then npm ci"