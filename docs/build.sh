#!/usr/bin/env sh
# Build the PDF with Quarto + Typst in Docker (no local Quarto, Typst or TeX needed).
#   ./build.sh                    -> build/main.pdf, log: build.log
# Fails on Typst or LaTeX errors and on unresolved cross-references.
set -eu
cd "$(dirname "$0")"
image=zihaf-docs:local
docker build -q -t "$image" . >/dev/null   # cached unless the Dockerfile changes

# .cache keeps the font cache and the rendered diagrams between builds.
mkdir -p .cache
log=build.log
: >"$log"
run() {
  docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/doc -w /doc \
    -e HOME=/tmp -e TEXMFVAR=/doc/.cache/texmf-var -e XDG_CACHE_HOME=/doc/.cache \
    "$image" "$@" >>"$log" 2>&1
}
fail() {
  grep -E '^\./.*:[0-9]+:|^!|error:|ERROR' "$log" >&2 || tail -n 30 "$log" >&2
  echo "build failed; full log: docs/$log" >&2
  exit 1
}

# Typst cannot run TikZ: LuaLaTeX renders figures/*.tex to one PDF, one page
# each (theme/figures.tex). Skipped when no diagram or its style has changed.
ls figures/*.tex | LC_ALL=C sort | sed 's/.*/\\input{&}/' > .cache/figures-list.new
if ! cmp -s .cache/figures-list.new .cache/figures-list.tex || [ ! -f .cache/figures.pdf ] \
   || [ -n "$(find figures theme/figures.tex theme/diagrams.sty -newer .cache/figures.pdf | head -n 1)" ]; then
  mv .cache/figures-list.new .cache/figures-list.tex
  run lualatex -interaction=nonstopmode -halt-on-error -output-directory=.cache theme/figures.tex || fail
else
  rm .cache/figures-list.new
fi

# Typst stops on an unknown label; Quarto only warns about an unknown @-reference.
run quarto render --to typst "$@" || fail
if grep -E 'Unable to resolve crossref|WARNING.*(crossref|reference)' "$log" >&2; then
  echo "unresolved references; full log: docs/$log" >&2
  exit 1
fi
echo "docs/build/main.pdf"
