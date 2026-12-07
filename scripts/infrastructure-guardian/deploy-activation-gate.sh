#!/usr/bin/env bash
# Sourced by the Celeventic deploy scripts.
# This file does not deploy, does not copy a database, and does not contact a cloud API.
#
# Production activation requires the exact acknowledgement
# CELEVENTIC_GUARDIAN_PRODUCTION_DEPLOY=OWNER_APPROVED_PRODUCTION_DEPLOY.
# That value is not set by Infrastructure Guardian.
# Any other target requires CELEVENTIC_DEPLOY_ACK=local-rehearsal.
# Automatic database rollback stays disabled either way.

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  printf '%s\n' "deploy-activation-gate: source this file from a deploy script. It does not deploy."
  exit 0
fi

guardian_assert_deploy_allowed() {
  local app_dir="${APP_DIR:-}"
  local lower
  lower="$(printf '%s' "$app_dir" | tr '[:upper:]' '[:lower:]')"
  if [[ "$lower" == /var/www/celeventic || "$lower" == /var/www/celeventic/* ]]; then
    if [[ "${CELEVENTIC_GUARDIAN_PRODUCTION_DEPLOY:-}" != "OWNER_APPROVED_PRODUCTION_DEPLOY" ]]; then
      printf '%s\n' "DATABASE AND DEPLOY REFUSED: production activation is not approved. No database or process change is authorized." >&2
      return 2
    fi
    printf '%s\n' "WARNING: production acknowledgement is set. DATABASE ROLLBACK REFUSED remains in force." >&2
    return 0
  fi
  if [[ "${CELEVENTIC_DEPLOY_ACK:-}" != "local-rehearsal" ]]; then
    printf '%s\n' "DEPLOY REFUSED: CELEVENTIC_DEPLOY_ACK=local-rehearsal is required until the owner approves production activation." >&2
    return 2
  fi
  return 0
}
