#!/usr/bin/env sh
# SPDX-License-Identifier: GPL-2.0-only
# Build the paper with LuaLaTeX in Docker (no local TeX needed).
#   ./build.sh          -> build/main.pdf, draft: open gaps are shown in colour
#   ./build.sh final    -> fails while any \result or \pending gap is left
# Fails on LaTeX errors, undefined references and undefined citations.
# Always a full build (-g): latexmk does not notice a change of mode.
set -eu
cd "$(dirname "$0")"
mode="${1:-draft}"
case "$mode" in
  draft|final) ;;
  *) echo "usage: $0 [draft|final]" >&2; exit 2 ;;
esac

image=zihaf-paper:local
docker build -q -t "$image" . >/dev/null   # cached unless the Dockerfile changes

mkdir -p build
log=build/build.log
# docs/ is mounted so the paper can read the shared fonts in docs/fonts.
if ! docker run --rm -u "$(id -u):$(id -g)" -v "$(cd .. && pwd)":/doc -w /doc/paper \
  -e HOME=/tmp -e TEXMFVAR=/tmp/texmf-var \
  "$image" latexmk -g -lualatex -bibtex -interaction=nonstopmode -halt-on-error \
  -outdir=build -usepretex="\\def\\zihafmode{$mode}" main.tex >"$log" 2>&1; then
  grep -E '^!|Error' build/main.log >&2 2>/dev/null || tail -n 30 "$log" >&2
  echo "build failed; full log: docs/paper/$log" >&2
  exit 1
fi
if grep -E 'undefined (references|citations)|Citation .* undefined|Reference .* undefined' build/main.log >&2; then
  echo "unresolved references; full log: docs/paper/build/main.log" >&2
  exit 1
fi
echo "docs/paper/build/main.pdf"
