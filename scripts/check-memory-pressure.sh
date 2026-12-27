#!/usr/bin/env bash
# Refuse a heavy task when this host is short on RAM or swap is already heavily used.
#
# Thresholds for the 15 GiB integration host. Do not lower them to squeeze a
# build through: on 2026-12-12 this host still had only about 6.3 GiB available
# and about 3.5 GiB of swap in use, which is already too tight for another
# Next.js build.
#
#   CELEVENTIC_MIN_AVAILABLE_MIB   default 8192
#     Exit 1 when MemAvailable is below 8 GiB.
#   CELEVENTIC_MAX_SWAP_USED_MIB   default 2048
#     Exit 1 when (SwapTotal - SwapFree) is above 2 GiB.
#
# Either condition refuses the task. Exit 0 only when both are clear.
# Exit 2 when meminfo cannot be read or is missing those fields.
#
# CELEVENTIC_MEMINFO_FILE overrides /proc/meminfo for a dry check.
# This script does not start a build, a dev server, or any other task.
#   bash scripts/check-memory-pressure.sh --self-test
set -euo pipefail

MIN_AVAILABLE_MIB="${CELEVENTIC_MIN_AVAILABLE_MIB:-8192}"
MAX_SWAP_USED_MIB="${CELEVENTIC_MAX_SWAP_USED_MIB:-2048}"
MEMINFO="${CELEVENTIC_MEMINFO_FILE:-/proc/meminfo}"

self_test() {
  local dir low swap healthy missing code
  dir="$(mktemp -d)"
  trap 'rm -rf "$dir"' RETURN
  cat >"$dir/low" <<'EOF'
MemAvailable:    1048576 kB
SwapTotal:       8388604 kB
SwapFree:        8388604 kB
EOF
  cat >"$dir/swap" <<'EOF'
MemAvailable:    12582912 kB
SwapTotal:       8388604 kB
SwapFree:        1048576 kB
EOF
  cat >"$dir/healthy" <<'EOF'
MemAvailable:    12582912 kB
SwapTotal:       8388604 kB
SwapFree:        7340032 kB
EOF
  printf 'MemTotal: 1 kB\n' >"$dir/missing"

  set +e
  CELEVENTIC_MEMINFO_FILE="$dir/low" bash "$0"
  code=$?
  set -e
  [[ "$code" -eq 1 ]] || {
    printf '[memory-pressure] self-test FAIL: low RAM exited %s\n' "$code" >&2
    exit 1
  }

  set +e
  CELEVENTIC_MEMINFO_FILE="$dir/swap" bash "$0"
  code=$?
  set -e
  [[ "$code" -eq 1 ]] || {
    printf '[memory-pressure] self-test FAIL: heavy swap exited %s\n' "$code" >&2
    exit 1
  }

  set +e
  CELEVENTIC_MEMINFO_FILE="$dir/healthy" bash "$0" >/dev/null
  code=$?
  set -e
  [[ "$code" -eq 0 ]] || {
    printf '[memory-pressure] self-test FAIL: healthy host exited %s\n' "$code" >&2
    exit 1
  }

  set +e
  CELEVENTIC_MEMINFO_FILE="$dir/missing" bash "$0" >/dev/null
  code=$?
  set -e
  [[ "$code" -eq 2 ]] || {
    printf '[memory-pressure] self-test FAIL: bad meminfo exited %s\n' "$code" >&2
    exit 1
  }

  printf '[memory-pressure] self-test ok\n'
}

if [[ "${1:-}" == "--self-test" ]]; then
  self_test
  exit 0
fi

darwin_meminfo() {
  local page_size free inactive speculative purgeable available_kib swap_total_kib swap_free_kib swap_line
  page_size="$(pagesize)"
  free="$(vm_stat | awk '/Pages free:/ { gsub("\\.", "", $3); print $3 }')"
  inactive="$(vm_stat | awk '/Pages inactive:/ { gsub("\\.", "", $3); print $3 }')"
  speculative="$(vm_stat | awk '/Pages speculative:/ { gsub("\\.", "", $3); print $3 }')"
  purgeable="$(vm_stat | awk '/Pages purgeable:/ { gsub("\\.", "", $3); print $3 }')"
  if [[ -z "$free" || -z "$inactive" || -z "$page_size" ]]; then
    return 2
  fi
  available_kib=$(( (free + inactive + ${speculative:-0} + ${purgeable:-0}) * page_size / 1024 ))
  swap_line="$(sysctl -n vm.swapusage)"
  swap_total_kib="$(printf '%s\n' "$swap_line" | awk '{ for (i = 1; i <= NF; i++) if ($i == "total") { gsub("M", "", $(i+2)); print int($(i+2) * 1024) } }')"
  swap_free_kib="$(printf '%s\n' "$swap_line" | awk '{ for (i = 1; i <= NF; i++) if ($i == "free") { gsub("M", "", $(i+2)); print int($(i+2) * 1024) } }')"
  if [[ -z "$swap_total_kib" || -z "$swap_free_kib" ]]; then
    return 2
  fi
  printf 'MemAvailable:    %s kB\nSwapTotal:       %s kB\nSwapFree:        %s kB\n' \
    "$available_kib" "$swap_total_kib" "$swap_free_kib"
}

if [[ ! -r "$MEMINFO" ]]; then
  if [[ "$(uname -s)" == "Darwin" && -z "${CELEVENTIC_MEMINFO_FILE:-}" ]]; then
    MEMINFO="$(mktemp)"
    trap 'rm -f "$MEMINFO"' EXIT
    if ! darwin_meminfo >"$MEMINFO"; then
      printf '[memory-pressure] ERROR: cannot read Darwin memory statistics\n' >&2
      exit 2
    fi
  else
    printf '[memory-pressure] ERROR: cannot read %s\n' "$MEMINFO" >&2
    exit 2
  fi
fi

parsed="$(
  awk '
    $1 == "MemAvailable:" { avail = $2 }
    $1 == "SwapTotal:" { total = $2 }
    $1 == "SwapFree:" { free = $2 }
    END {
      if (avail == "" || total == "" || free == "") exit 2
      printf "%s %s %s\n", avail, total, free
    }
  ' "$MEMINFO"
)" || {
  printf '[memory-pressure] ERROR: MemAvailable, SwapTotal, or SwapFree missing in %s\n' "$MEMINFO" >&2
  exit 2
}

read -r available_kib swap_total_kib swap_free_kib <<<"$parsed"
available_mib=$((available_kib / 1024))
swap_used_kib=$((swap_total_kib - swap_free_kib))
if ((swap_used_kib < 0)); then
  swap_used_kib=0
fi
swap_used_mib=$((swap_used_kib / 1024))

printf '[memory-pressure] available=%s MiB (min %s) swap_used=%s MiB (max %s)\n' \
  "$available_mib" "$MIN_AVAILABLE_MIB" "$swap_used_mib" "$MAX_SWAP_USED_MIB"

fail=0
if ((available_mib < MIN_AVAILABLE_MIB)); then
  printf '[memory-pressure] REFUSE: available RAM %s MiB is below %s MiB\n' \
    "$available_mib" "$MIN_AVAILABLE_MIB" >&2
  fail=1
fi
if ((swap_used_mib > MAX_SWAP_USED_MIB)); then
  printf '[memory-pressure] REFUSE: swap used %s MiB is above %s MiB\n' \
    "$swap_used_mib" "$MAX_SWAP_USED_MIB" >&2
  fail=1
fi
exit "$fail"
