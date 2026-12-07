#!/usr/bin/env bash
# Reports remote-development readiness. Does not provision, SSH, or download.
set -euo pipefail
printf '%s\n' "CELEVENTIC_REMOTE_DEV status=NOT_PROVISIONED"
printf '%s\n' "Hetzner server is not provisioned. This script does not contact Hetzner, AWS, or Hostinger."
printf '%s\n' "iOS native compilation is not available on a Linux development server. Use a separate macOS or an approved cloud build."
if [[ "${CELEVENTIC_REMOTE_DEV_AUTHORIZED:-}" != "1" ]]; then
  printf '%s\n' "authorization=ABSENT"
  exit 0
fi
printf '%s\n' "authorization=PRESENT"
printf '%s\n' "provisioning=REFUSED until the owner approves a selected Hetzner server"
exit 0
