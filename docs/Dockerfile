# Build image for the architecture document: Quarto (which bundles Pandoc and
# Typst) for the document, and a small TeX Live (LuaLaTeX + TikZ) for the
# diagrams in figures/, which Typst cannot draw.
FROM texlive/texlive:latest-basic

RUN tlmgr install \
      luaotfload fontspec babel microtype xcolor amsfonts \
      pgf pgf-blur standalone xkeyval luatex85 luatexbase \
    && rm -rf /usr/local/texlive/*/tlpkg/backups/* /tmp/*

ARG QUARTO_VERSION=1.11.9
RUN curl -fsSL "https://github.com/quarto-dev/quarto-cli/releases/download/v${QUARTO_VERSION}/quarto-${QUARTO_VERSION}-linux-amd64.tar.gz" \
      | tar -xz -C /opt \
    && ln -s "/opt/quarto-${QUARTO_VERSION}/bin/quarto" /usr/local/bin/quarto \
    && quarto --version

WORKDIR /doc
