# Build image for the research papers: LuaLaTeX (LuaHBTeX, for Nastaliq through
# HarfBuzz), biber and latexmk from Debian's TeX Live. Fonts are in
# research/shared/fonts, so no font packages are needed.
FROM debian:trixie-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
      latexmk biber \
      texlive-luatex texlive-latex-recommended texlive-latex-extra \
      texlive-bibtex-extra texlive-science texlive-lang-arabic \
    && rm -rf /var/lib/apt/lists/* \
    && lualatex --version | head -n 1

WORKDIR /research
