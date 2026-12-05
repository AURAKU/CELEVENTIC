#!/usr/bin/env bash
# AWS-1B — Bootstrap Celeventic remote development host (Ubuntu 24.04).
# RUN ON THE AWS DEV SERVER (via SSM), NOT on the MacBook.
#
# Does NOT copy production credentials, customer DBs, or Cursor application DB.
# Does NOT start terraform apply.
set -euo pipefail

log() { printf '[aws-1-bootstrap] %s\n' "$*"; }
die() { printf '[aws-1-bootstrap] ERROR: %s\n' "$*" >&2; exit 1; }

[[ "$(uname -s)" == "Linux" ]] || die "This script is for the Ubuntu AWS-1 host."
[[ "${EUID}" -eq 0 ]] || die "Re-run with sudo: sudo bash scripts/aws-1/bootstrap-dev-server.sh"

export DEBIAN_FRONTEND=noninteractive

log "Updating apt and installing base packages"
apt-get update -y
apt-get install -y \
  ca-certificates curl gnupg git build-essential python3 \
  jq unzip software-properties-common apt-transport-https \
  sqlite3 libnss3 libatk-bridge2.0-0 libdrm2 libxkbcommon0 \
  libgbm1 libasound2t64 libxcomposite1 libxdamage1 libxfixes3 \
  libxrandr2 libpangocairo-1.0-0 fonts-liberation

# Node.js 24.x (align with Hostinger TransformStream guidance ≥24.15)
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 24 ]]; then
  log "Installing Node.js 24.x from NodeSource"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
log "Node $(node -v) / npm $(npm -v)"

# Docker for PostgreSQL 16 + Redis (bound to localhost only)
if ! command -v docker >/dev/null 2>&1; then
  log "Installing Docker Engine"
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi

# Create non-root deploy user group access
usermod -aG docker "${SUDO_USER:-ubuntu}" 2>/dev/null || true

log "Starting PostgreSQL 16 (127.0.0.1:5432) — no public publish beyond host loopback"
docker rm -f celeventic-pg16 >/dev/null 2>&1 || true
docker run -d --name celeventic-pg16 --restart unless-stopped \
  -e POSTGRES_USER=celewallet_dev \
  -e POSTGRES_PASSWORD=celewallet_dev_local_only \
  -e POSTGRES_DB=celewallet_sandbox \
  -p 127.0.0.1:5432:5432 \
  postgres:16-alpine

log "Starting Redis (127.0.0.1:6379)"
docker rm -f celeventic-redis >/dev/null 2>&1 || true
docker run -d --name celeventic-redis --restart unless-stopped \
  -p 127.0.0.1:6379:6379 \
  redis:7-alpine redis-server --save "" --appendonly no

log "PostgreSQL and Redis are LOCALHOST-ONLY. Do not remap ports to 0.0.0.0."

# Playwright OS deps (browsers installed later as the workspace user via npx)
npx --yes playwright install-deps chromium || log "Playwright deps helper skipped — install later as user"

log "Bootstrap complete. Next (as ubuntu user):"
log "  1) Clone private repo (see clone-and-checkout.sh)"
log "  2) cp .env.example .env.local and fill DEV-ONLY values (never production secrets)"
log "  3) npm ci"
log "  4) bash scripts/aws-1/verify-dev-environment.sh"