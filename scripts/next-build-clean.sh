#!/usr/bin/env bash
# Remove the default .next directory, then run next build.
# Call this only through scripts/with-next-build-lock.sh so the delete and the
# build share one lock and one memory check. npm run build:clean does that.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
node -e "require('fs').rmSync('.next',{recursive:true,force:true})"
exec next build
