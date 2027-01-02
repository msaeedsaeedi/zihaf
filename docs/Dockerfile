# Build image for the architecture document: Quarto, which bundles Pandoc and
# Typst. Diagrams are Typst too (figures/*.typ), and the fonts are in fonts/,
# so nothing else is needed. Typst downloads the diagram packages (fletcher,
# CeTZ) on first use into XDG_CACHE_HOME (scripts/pdf.ts points it at docs/.cache).
FROM debian:trixie-slim

ARG QUARTO_VERSION=1.11.10
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && curl -fsSL "https://github.com/quarto-dev/quarto-cli/releases/download/v${QUARTO_VERSION}/quarto-${QUARTO_VERSION}-linux-amd64.tar.gz" \
      | tar -xz -C /opt \
    && ln -s "/opt/quarto-${QUARTO_VERSION}/bin/quarto" /usr/local/bin/quarto \
    && apt-get purge -y curl && apt-get autoremove -y && rm -rf /var/lib/apt/lists/* \
    && quarto --version

WORKDIR /doc
