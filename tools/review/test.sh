#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Tests for run.sh with a fake opencode: model fallback, cooldown, refusals,
# timeouts, and which files are attached. Needs git and jq; no network.
#
#   sh tools/review/test.sh
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
# A fake that survives a broken run.sh is killed on the way out.
trap 'pkill -9 -f "$tmp/bin/opencode" 2>/dev/null || true; rm -rf "$tmp"' EXIT INT TERM
fails=0
check() {
  if eval "$2"; then
    echo "ok   $1"
  else
    echo "FAIL $1"
    fails=$((fails + 1))
  fi
}

# A repository with a base commit and a branch that changes a small code
# file, a large generated file and a doc.
repo="$tmp/repo"
git init -q -b main "$repo"
cd "$repo"
git config user.email test@example.invalid
git config user.name test
mkdir -p src docs data
echo 'export const a = 1;' > src/a.ts
echo '# Doc' > docs/a.md
: > data/big.tsv
git add . && git commit -q -m base
git checkout -q -b change
echo 'export const a = 2;' > src/a.ts
echo 'More text.' >> docs/a.md
i=0
while [ "$i" -lt 2100 ]; do echo "row $i"; i=$((i + 1)); done > data/big.tsv
git add . && git commit -q -m change
mkdir -p tools/review
cp "$here/run.sh" "$here/opencode.json" "$here/prompt.md" "$here/models.txt" tools/review/

# The fake opencode. `models` lists five models unless FAKE_MODELS_FAIL is
# set; `run` behaves by model and records its arguments.
mkdir "$tmp/bin"
cat > "$tmp/bin/opencode" <<'EOF'
#!/bin/sh
if [ "$1" = models ]; then
  [ -n "${FAKE_MODELS_FAIL:-}" ] && exit 1
  printf 'a/refuses\nb/hangs\nc/nojson\nd/works\ne/works\nf/stubborn\ng/exits\n'
  exit 0
fi
printf '%s\n' "$@" > "$FAKE_ARGS"
m=""
prev=""
for x in "$@"; do
  [ "$prev" = --model ] && m="$x"
  prev="$x"
done
refuse() {
  echo "level=ERROR message=\"stream error\" small=false agent=zihaf-review error.error=\"AI_APICallError: $1\"" >&2
}
case "$m" in
  a/refuses) refuse "Free usage limit reached."; exec sleep 60 ;;
  b/hangs) exec sleep 60 ;;
  c/nojson) echo "Looks fine." ;;
  d/works|e/works)
    echo 'level=ERROR message="stream error" small=true agent=title error.error="Model access is disabled"' >&2
    printf '```json\n{"summary":"s","verdict":"approve","findings":[]}\n```\n' ;;
  f/stubborn) trap '' TERM; while :; do sleep 1; done ;;
  g/exits) refuse "temporarily rate-limited upstream"; exit 1 ;;
esac
EOF
chmod +x "$tmp/bin/opencode"
out="$repo/.git/zihaf-review"
export PATH="$tmp/bin:$PATH" FAKE_ARGS="$tmp/args" ZIHAF_REVIEW_TIMEOUT=3
# run [VAR=value ...]: runs run.sh with those variables; sets $code and $log.
run() {
  code=0
  # A hang in run.sh shows as exit 124 instead of stopping the test.
  timeout 60 env "$@" sh tools/review/run.sh --base main > "$tmp/stdout" 2> "$tmp/stderr" || code=$?
  log="$(cat "$tmp/stdout" "$tmp/stderr")"
  sleep 1 # report names carry the second
}
model_of_last() { jq -r .meta.model "$(tail -n 1 "$tmp/stdout")"; }
has() { printf '%s\n' "$log" | grep -qF -- "$1"; }

run ZIHAF_REVIEW_MODELS="a/refuses b/hangs c/nojson d/works"
check "three failures stop at the attempt limit" '[ "$code" -eq 1 ] && has "no model produced a review (3 tried)" && ! has "trying d/works"'
check "a refusal and a timeout are recorded" 'grep -q "a/refuses	refused	" "$out/refused.tsv" && grep -q "b/hangs	timeout" "$out/refused.tsv"'
check "a model without a JSON answer is not recorded" '! grep -q "c/nojson" "$out/refused.tsv"'

run ZIHAF_REVIEW_MODELS="a/refuses b/hangs d/works"
check "models in cooldown are skipped" 'has "skip a/refuses" && has "skip b/hangs" && [ "$code" -eq 0 ] && [ "$(model_of_last)" = d/works ]'
check "a title-helper error is not a refusal" '! grep -q "d/works" "$out/refused.tsv"'

run ZIHAF_REVIEW_COOLDOWN=0 ZIHAF_REVIEW_MODELS="a/refuses d/works"
check "cooldown 0 retries a refused model" 'has "trying a/refuses" && [ "$(model_of_last)" = d/works ]'

run ZIHAF_REVIEW_MODELS="x/gone e/works"
check "a model opencode does not list is skipped" 'has "skip x/gone" && [ "$(model_of_last)" = e/works ]'

run ZIHAF_REVIEW_MODEL=e/works ZIHAF_REVIEW_MODELS="a/refuses"
check "ZIHAF_REVIEW_MODEL runs that model only" '! has "a/refuses" && [ "$(model_of_last)" = e/works ]'

run FAKE_MODELS_FAIL=1 ZIHAF_REVIEW_MODELS="x/gone e/works"
check "an empty model list tries every candidate" 'has "listed no models" && has "trying x/gone" && [ "$(model_of_last)" = e/works ]'

run ZIHAF_REVIEW_TIMEOUT=2 ZIHAF_REVIEW_MODELS="f/stubborn e/works"
check "a run that ignores SIGTERM is killed" 'has "timed out" && [ "$(model_of_last)" = e/works ]'

run ZIHAF_REVIEW_MODELS="g/exits e/works"
check "a refusal where opencode exits is recorded" 'grep -q "g/exits	refused	.*rate-limited" "$out/refused.tsv" && [ "$(model_of_last)" = e/works ]'

# Attachments of the last run: the diff, the skip note and the small code
# file; not the doc or the large file, which is left out of the diff.
diff_file="$(grep -A1 -x -- --file "$tmp/args" | grep '\.diff$')"
check "the small code file is attached" 'grep -qx "src/a.ts" "$tmp/args"'
check "docs and data are not attached whole" '! grep -qx "docs/a.md" "$tmp/args" && ! grep -qx "data/big.tsv" "$tmp/args"'
check "the large file is named in the note, not in the diff" 'grep -q "data/big.tsv" "$out"/*.note.md && ! grep -q "row 1000" "$diff_file"'
check "the diff has the doc change" 'grep -q "More text" "$diff_file"'
check "no fake opencode is left running" '! pgrep -f "^sleep 60$" >/dev/null'

[ "$fails" -eq 0 ] || { echo "$fails failed" >&2; exit 1; }
