# Build image for the architecture document: Quarto + LuaLaTeX.
# Based on the "medium" TeX Live scheme (about a third of the full image) plus
# the few packages the theme and Quarto's LaTeX template need.
FROM texlive/texlive:latest-medium

RUN tlmgr install \
      tcolorbox tikzfill pdfcol listingsutf8 pgf-blur \
      titlesec xltabular ltablex needspace csquotes multirow \
      xurl framed fvextra fontawesome5 \
    && rm -rf /usr/local/texlive/*/tlpkg/backups/* /tmp/*

ARG QUARTO_VERSION=1.11.9
RUN curl -fsSL "https://github.com/quarto-dev/quarto-cli/releases/download/v${QUARTO_VERSION}/quarto-${QUARTO_VERSION}-linux-amd64.tar.gz" \
      | tar -xz -C /opt \
    && ln -s "/opt/quarto-${QUARTO_VERSION}/bin/quarto" /usr/local/bin/quarto \
    && quarto --version

WORKDIR /doc
