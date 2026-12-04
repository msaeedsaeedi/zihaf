#!/usr/bin/env sh
# Build the PDF with Quarto + LuaLaTeX in Docker (no local TeX or Quarto needed).
#   ./build.sh                    -> build/main.pdf, log: build.log
# Fails on LaTeX errors and on undefined references or cross-references.
set -eu
cd "$(dirname "$0")"
image=zihaf-docs:local
docker build -q -t "$image" . >/dev/null   # cached unless the Dockerfile changes

# The font cache lives in .cache, so later builds skip the font scan.
mkdir -p .cache
log=build.log
status=0
docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/doc -w /doc \
  -e HOME=/tmp -e TEXMFVAR=/doc/.cache/texmf-var -e XDG_CACHE_HOME=/doc/.cache \
  "$image" quarto render --to pdf "$@" >"$log" 2>&1 || status=$?
if [ "$status" -ne 0 ]; then
  grep -E '^\./.*:[0-9]+:|ERROR' "$log" >&2 || tail -n 30 "$log" >&2
  echo "build failed; full log: docs/$log" >&2
  exit "$status"
fi

# Only the last LaTeX pass counts: earlier passes always miss references.
last=$(grep -n 'running lualatex' "$log" | tail -n 1 | cut -d: -f1)
if tail -n "+${last:-1}" "$log" | grep -E 'Reference .* undefined|Citation .* undefined' >&2 \
   || grep -E 'Unable to resolve crossref' "$log" >&2; then
  echo "undefined references; full log: docs/$log" >&2
  exit 1
fi
echo "docs/build/main.pdf"
