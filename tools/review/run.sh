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
# the time limit (seconds) with ZIHAF_REVIEW_TIMEOUT. Files changed by more
# than ZIHAF_REVIEW_MAX_LINES lines (default 2000) are left out of the diff.
# Only code files up to ZIHAF_REVIEW_MAX_FILE_KB (default 30) are attached
# whole; docs and data are reviewed from the diff.
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
cd "$(git -C "$here" rev-parse --show-toplevel)"

base="origin/main"
pr=""
while [ $# -gt 0 ]; do
  case "$1" in
    --pr|--base)
      [ $# -ge 2 ] && [ -n "$2" ] || { echo "$1 needs a value" >&2; exit 2; }
      if [ "$1" = --pr ]; then pr="$2"; else base="$2"; fi
      shift 2 ;;
    -h|--help) sed -n '3,14p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

command -v opencode >/dev/null || { echo "opencode is not installed" >&2; exit 1; }
command -v jq >/dev/null || { echo "jq is not installed" >&2; exit 1; }

out="$(git rev-parse --absolute-git-dir)/zihaf-review"
mkdir -p "$out"
name="${pr:+pr$pr-}$(git rev-parse --short HEAD)-$(date +%Y%m%dT%H%M%S)"
diff="$out/$name.diff"
names="$out/$name.files"

if [ -n "$pr" ]; then
  # The PR's own base, so the report records what was actually diffed.
  base="origin/$(gh pr view "$pr" --json baseRefName -q .baseRefName)"
  if [ "$(git rev-parse HEAD)" != "$(gh pr view "$pr" --json headRefOid -q .headRefOid)" ]; then
    echo "warning: HEAD is not the head of PR #$pr; the diff is of HEAD" >&2
  fi
fi
git fetch --quiet origin "${base#origin/}" 2>/dev/null || true

# Files with more changed lines than the limit (generated data, fixtures)
# or binary are left out of the diff: a large diff stalls the free model.
# They are named in a note so the reviewer knows what it did not see.
limit="${ZIHAF_REVIEW_MAX_LINES:-2000}"
skipped="$out/$name.skipped"
# --no-renames: numstat prints a rename as `dir/{a => b}/f`, which matches
# no path; as a delete and an add, each side is excluded by its own path.
git -c core.quotePath=false diff --no-renames --numstat "$base"...HEAD \
  | awk -F '\t' -v m="$limit" '$1 == "-" || $1 + $2 > m { print $3 }' > "$skipped"
set --
while IFS= read -r f; do
  set -- "$@" ":(exclude,literal)$f"
done < "$skipped"
# Ten lines of context: docs and data are reviewed from the diff alone.
git diff --no-renames -U10 "$base"...HEAD -- . "$@" > "$diff"
# Unquoted names: git C-quotes non-ASCII paths in diff headers by default.
git -c core.quotePath=false diff --no-renames --name-only "$base"...HEAD -- . "$@" > "$names"
note="$out/$name.note.md"
if [ -s "$skipped" ]; then
  {
    echo "# Left out of this review"
    echo
    echo "These files changed by more than $limit lines or are binary (generated data, fixtures)."
    echo "They are not in the diff. Do not report findings about their content."
    echo
    sed 's/^/- /' "$skipped"
  } > "$note"
fi

if [ ! -s "$diff" ]; then
  if [ -s "$skipped" ]; then
    # Only large or binary files changed: say so instead of failing silently.
    cat "$note"
    echo "only skipped files changed, nothing to review" >&2
    exit 0
  fi
  echo "empty diff, nothing to review" >&2
  exit 1
fi

model="${ZIHAF_REVIEW_MODEL:-opencode/deepseek-v4.1-flash-free}"
raw="$out/$name.md"

# Attach the diff and the changed code files that still exist, are text and
# are small. Every model step sends all attachments again, and the free model
# took minutes per step on the 290 KB that #84 attached when docs and large
# files went in whole; docs and data are reviewed from the diff instead.
# A redirected loop runs in this shell, so `set --` keeps its effect.
max_file=$(( ${ZIHAF_REVIEW_MAX_FILE_KB:-30} * 1024 ))
set -- --file "$diff"
[ -s "$skipped" ] && set -- "$@" --file "$note"
while IFS= read -r f; do
  case "$f" in
    *.ts|*.tsx|*.js|*.mjs|*.sh|*.py|*.cs|*.sql|*.yml|*.yaml|*.json) ;;
    *) continue ;;
  esac
  [ -f "$f" ] || continue
  [ "$(wc -c < "$f")" -le "$max_file" ] || continue
  grep -Iq . "$f" 2>/dev/null || continue
  set -- "$@" --file "$f"
done < "$names"

# --pure: no external plugins; the agent cannot run commands or edit (see opencode.json).
# When the provider refuses a request ("Free usage limit reached"), opencode
# logs a stream error but does not exit, so the run would sit until the time
# limit. Its errors go to our log (--print-logs), which is watched: a stream
# error of the review agent stops the run at once and is reported.
log="$out/$name.log"
: > "$log"
OPENCODE_CONFIG="$here/opencode.json" \
  opencode run --pure --print-logs --log-level ERROR --agent zihaf-review --model "$model" \
  --title "zihaf review $name" \
  "$@" \
  -- "$(cat "$here/prompt.md")" > "$raw" 2> "$log" &
pid=$!
limit="${ZIHAF_REVIEW_TIMEOUT:-600}"
waited=0
while kill -0 "$pid" 2>/dev/null; do
  if grep -q 'stream error.*agent=zihaf-review' "$log"; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    reason="$(grep 'stream error.*agent=zihaf-review' "$log" | head -n 1 | sed -n 's/.*error\.error=//p')"
    echo "opencode: the model refused the request: ${reason:-see the log}" >&2
    echo "log: $log" >&2
    exit 1
  fi
  if [ "$waited" -ge "$limit" ]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    echo "opencode timed out after ${limit}s; see $log" >&2
    exit 1
  fi
  sleep 2
  waited=$((waited + 2))
done
status=0
wait "$pid" || status=$?
if [ "$status" -ne 0 ]; then
  echo "opencode failed (exit $status); see $log" >&2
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
