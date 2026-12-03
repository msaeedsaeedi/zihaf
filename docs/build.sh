#!/usr/bin/env sh
# Build the PDF with LuaLaTeX inside the official TeX Live image (no local TeX needed).
# Usage: ./build.sh          -> build/main.pdf
set -eu
cd "$(dirname "$0")"
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/doc -w /doc \
  texlive/texlive:latest latexmk -lualatex -interaction=nonstopmode -halt-on-error -file-line-error main.tex
