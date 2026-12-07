#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Second-opinion review of the current branch (or a PR) with opencode.
#
#   tools/review/run.sh              # diff of HEAD against origin/main
#   tools/review/run.sh --pr 78      # diff of a GitHub PR (check out its head first)
#   tools/review/run.sh --base REF   # diff of HEAD against REF
#
# Prints the path of the JSON report. Reports are kept in .git/zihaf-review/,
# so they are never committed. Override the model with ZIHAF_REVIEW_MODEL and
# the time limit (seconds) with ZIHAF_REVIEW_TIMEOUT.
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
cd "$(git -C "$here" rev-parse --show-toplevel)"

base="origin/main"
pr=""
while [ $# -gt 0 ]; do
  case "$1" in
    --pr) pr="$2"; shift 2 ;;
    --base) base="$2"; shift 2 ;;
    -h|--help) sed -n '3,11p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

command -v opencode >/dev/null || { echo "opencode is not installed" >&2; exit 1; }
command -v jq >/dev/null || { echo "jq is not installed" >&2; exit 1; }

out="$(git rev-parse --absolute-git-dir)/zihaf-review"
mkdir -p "$out"
name="${pr:+pr$pr-}$(git rev-parse --short HEAD)-$(date +%Y%m%dT%H%M%S)"
diff="$out/$name.diff"

if [ -n "$pr" ]; then
  gh pr diff "$pr" > "$diff"
  if [ "$(git rev-parse HEAD)" != "$(gh pr view "$pr" --json headRefOid -q .headRefOid)" ]; then
    echo "warning: HEAD is not the head of PR #$pr; file reads will not match the diff" >&2
  fi
else
  git fetch --quiet origin main || true
  git diff "$base"...HEAD > "$diff"
fi

if [ ! -s "$diff" ]; then
  echo "empty diff, nothing to review" >&2
  exit 1
fi

model="${ZIHAF_REVIEW_MODEL:-opencode/deepseek-v4.1-flash-free}"
raw="$out/$name.md"

# Attach the diff and the changed files that still exist, are text and are
# under 100 KB, so the agent reviews from context instead of exploring.
# Paths with spaces are skipped; the repository has none.
set -- --file "$diff"
for f in $(grep -E '^\+\+\+ b/' "$diff" | sed 's#^+++ b/##' | sort -u); do
  [ -f "$f" ] || continue
  [ "$(wc -c < "$f")" -le 102400 ] || continue
  grep -Iq . "$f" 2>/dev/null || continue
  set -- "$@" --file "$f"
done

# --pure: no external plugins; the agent cannot run commands or edit (see opencode.json).
status=0
OPENCODE_CONFIG="$here/opencode.json" timeout "${ZIHAF_REVIEW_TIMEOUT:-600}" \
  opencode run --pure --agent zihaf-review --model "$model" \
  --title "zihaf review $name" \
  "$@" \
  -- "$(cat "$here/prompt.md")" > "$raw" 2> "$out/$name.log" || status=$?
if [ "$status" -ne 0 ]; then
  [ "$status" -eq 124 ] && echo "opencode timed out" >&2
  echo "opencode failed (exit $status); see $out/$name.log" >&2
  exit 1
fi

json="$out/$name.json"
# Take the last fenced json block from the answer.
awk '/^```json[[:space:]]*$/{buf=""; on=1; next} /^```[[:space:]]*$/{if(on){last=buf; on=0}; next} on{buf=buf $0 "\n"} END{printf "%s", last}' "$raw" > "$json"

if ! jq -e '.findings | type == "array"' "$json" >/dev/null 2>&1; then
  echo "could not parse a JSON report; raw answer at $raw" >&2
  exit 1
fi

jq --arg model "$model" --arg head "$(git rev-parse HEAD)" --arg base "$base" --arg pr "$pr" \
  '. + {meta: {model: $model, head: $head, base: $base, pr: $pr}}' "$json" > "$json.tmp"
mv "$json.tmp" "$json"

echo "$json"
