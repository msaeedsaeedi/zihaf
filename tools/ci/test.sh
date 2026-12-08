#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Tests for file-budget.sh: the boundary, a large file, and bad arguments.
#
#   sh tools/ci/test.sh
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT INT TERM
fails=0
# expect NAME CODE ARGS...: file-budget.sh ARGS exits with CODE.
expect() {
  name="$1" want="$2"
  shift 2
  code=0
  sh "$here/file-budget.sh" "$@" > "$tmp/out" 2>&1 || code=$?
  if [ "$code" -eq "$want" ]; then
    echo "ok   $name"
  else
    echo "FAIL $name (exit $code, wanted $want)"
    sed 's/^/     /' "$tmp/out"
    fails=$((fails + 1))
  fi
}

mkdir -p "$tmp/site/a/b"
i=0
while [ "$i" -lt 3 ]; do : > "$tmp/site/a/b/f$i"; i=$((i + 1)); done
: > "$tmp/site/index.html"
expect "four files fit a budget of four" 0 "$tmp/site" 4
expect "four files break a budget of three" 1 "$tmp/site" 3
grep -q "has 4 files, over the budget of 3" "$tmp/out" || { echo "FAIL message names the count"; fails=$((fails + 1)); }
expect "files in subdirectories count" 1 "$tmp/site" 2
expect "the default budget is 400" 0 "$tmp/site"

i=0
while [ "$i" -lt 397 ]; do : > "$tmp/site/g$i"; i=$((i + 1)); done
expect "401 files break the default budget" 1 "$tmp/site"

mkdir "$tmp/big"
truncate -s 25M "$tmp/big/exact"
expect "a file of exactly 25 MiB passes" 0 "$tmp/big" 10
truncate -s 26214401 "$tmp/big/over limit"
expect "a file one byte over 25 MiB fails" 1 "$tmp/big" 10
grep -qx "  $tmp/big/over limit" "$tmp/out" || { echo "FAIL the large file is named whole"; fails=$((fails + 1)); }

expect "a missing directory is an error" 2 "$tmp/none" 4
expect "a non-numeric budget is an error" 2 "$tmp/site" 4x
expect "no arguments is an error" 2

[ "$fails" -eq 0 ] || { echo "$fails failed" >&2; exit 1; }
