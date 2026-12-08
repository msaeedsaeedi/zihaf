#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Fails if a deploy directory breaks the file budget (QR-15, ADR-020): more
# than MAX files, or one file over Cloudflare's 25 MiB static-asset limit.
#
#   sh tools/ci/file-budget.sh DIR [MAX]    MAX defaults to 400
set -eu

dir="${1:?usage: file-budget.sh DIR [MAX]}"
max="${2:-400}"
case "$max" in '' | *[!0-9]*) echo "file-budget: MAX must be a number, not '$max'" >&2; exit 2 ;; esac
[ -d "$dir" ] || { echo "file-budget: no directory $dir" >&2; exit 2; }

n="$(find "$dir" -type f | wc -l | tr -d ' ')"
big="$(find "$dir" -type f -size +25600k -exec printf '  %s\n' {} +)"
status=0
if [ "$n" -gt "$max" ]; then
  echo "file-budget: $dir has $n files, over the budget of $max (QR-15)" >&2
  status=1
fi
if [ -n "$big" ]; then
  echo "file-budget: over 25 MiB, which Workers static assets refuse:" >&2
  printf '%s\n' "$big" >&2
  status=1
fi
[ "$status" -eq 0 ] && echo "file-budget: $dir has $n files (budget $max)"
exit "$status"
