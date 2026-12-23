#!/usr/bin/env bash
# Stage only Assignment 14 scoped paths (see SOURCE_INVENTORY.md). Default: dry-run.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$ROOT"

APPLY=0
if [[ "${1:-}" == "--apply" ]]; then
  APPLY=1
elif [[ -n "${1:-}" ]]; then
  echo "Usage: $0 [--apply]" >&2
  exit 2
fi

paths=(
  src/lib/app-url.ts
  src/lib/__tests__/app-url.test.ts
  src/lib/auth/local-callback-origin.ts
  src/lib/auth/__tests__/local-callback-origin.test.ts
  .env.runtime.template
  src/services/vendor-os/vendor-directory.service.ts
  src/services/vendor-os/__tests__/category-match.test.ts
  src/app/vendors/\[slug\]/vendor-profile-client.tsx
  src/app/venues
  src/app/qr/scan
  src/app/qr/\[token\]/page.tsx
  src/components/invitation-mvp/invitations-landing-content.tsx
  src/components/invitation/experience3/experience3-shell.module.css
  src/components/invitation/experience3/modules/ix3-rsvp-experience.tsx
  src/components/invitation/experience3/modules/ix3-rsvp-experience.module.css
  src/components/legal/legal-content-renderer.tsx
  src/lib/legal/__tests__/legal-content-renderer.test.ts
  src/lib/celeventic-guide/guest-article-i18n.ts
  src/services/celeventic-guide/guide.service.ts
  src/lib/celeventic-guide/search.ts
  src/lib/celeventic-guide/__tests__/guide-card-locale.test.ts
  docs/engineering/assignment-14
  AGENTS.md
)

missing=0
for p in "${paths[@]}"; do
  if [[ ! -e "$p" ]]; then
    echo "MISSING: $p" >&2
    missing=1
  fi
done
if [[ "$missing" -eq 1 ]]; then
  echo "Fix missing paths before staging." >&2
  exit 1
fi

if [[ "$APPLY" -eq 0 ]]; then
  echo "[dry-run] Would: git add --"
  printf '  %q\n' "${paths[@]}"
  echo "Re-run with --apply to stage."
  exit 0
fi

git add -- "${paths[@]}"
echo "Staged Assignment 14 scoped paths. Review: git status && git diff --cached --stat"