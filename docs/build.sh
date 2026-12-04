#!/usr/bin/env sh
# Build the PDF with Quarto + Typst in Docker (no local Quarto or Typst needed).
#   ./build.sh                    -> build/main.pdf, log: build.log
# Fails on Typst errors and on unresolved cross-references.
set -eu
cd "$(dirname "$0")"
image=zihaf-docs:local
docker build -q -t "$image" . >/dev/null   # cached unless the Dockerfile changes

# .cache keeps Typst's package cache (the diagram libraries) between builds.
mkdir -p .cache
log=build.log
: >"$log"
run() {
  docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/doc -w /doc \
    -e HOME=/tmp -e XDG_CACHE_HOME=/doc/.cache \
    "$image" "$@" >>"$log" 2>&1
}
fail() {
  grep -E 'error:|ERROR' "$log" >&2 || tail -n 30 "$log" >&2
  echo "build failed; full log: docs/$log" >&2
  exit 1
}

# Typst stops on an unknown label; Quarto only warns about an unknown @-reference.
run quarto render --to typst "$@" || fail
if grep -E 'Unable to resolve crossref|WARNING.*(crossref|reference)' "$log" >&2; then
  echo "unresolved references; full log: docs/$log" >&2
  exit 1
fi
echo "docs/build/main.pdf"
