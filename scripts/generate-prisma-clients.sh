#!/usr/bin/env bash
# Generate all Prisma clients required for Next.js builds.
# - Main product schema (SQLite)
# - CeleWallet isolated PostgreSQL schema → node_modules/.prisma/celewallet-pg
#
# Generate does not require a live database. A placeholder URL is used when
# CELEWALLET_DATABASE_URL is unset (Hostinger / CI without wallet PG).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "[prisma-clients] Generating main client (prisma/schema.prisma)"
npx prisma generate --schema=prisma/schema.prisma

echo "[prisma-clients] Generating CeleWallet client (prisma/celewallet-pg/schema.prisma)"
export CELEWALLET_DATABASE_URL="${CELEWALLET_DATABASE_URL:-postgresql://127.0.0.1:5432/celewallet_generate_placeholder}"
npx prisma generate --schema=prisma/celewallet-pg/schema.prisma

echo "[prisma-clients] Generating isolated ticket PostgreSQL client (prisma/tickets-pg/schema.prisma)"
export CELEVENTIC_PG_TEST_URL="${CELEVENTIC_PG_TEST_URL:-postgresql://127.0.0.1:5432/celeventic_pg_generate_placeholder}"
npx prisma generate --schema=prisma/tickets-pg/schema.prisma

echo "[prisma-clients] OK"