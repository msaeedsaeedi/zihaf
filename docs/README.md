# Zihaf — Software Architecture Document (ZHF-SAD-001)

The single reference document for Zihaf, the rebuild of the Aruuz taqti/islah
engine. It covers context, requirements, architecture, engine design, data,
interfaces, quality, decisions, risks and work breakdown. Once reviewed, this
document is the source of truth: when the code and the document disagree, one
of them gets fixed in the same pull request.

## Build

You need Docker and nothing else. CI builds the PDF for every pull request that touches `docs/` and attaches it to the workflow run. The build uses the `texlive/texlive:latest`
image (LuaLaTeX, HarfBuzz shaping), and the fonts are bundled in `fonts/`.

    ./build.sh            # output: build/main.pdf, log: build/main.log

If you have a local TeX Live 2024 or newer: `latexmk main.tex` (settings are in `latexmkrc`).

## Layout

    main.tex                   skeleton: Parts I–IV, reference appendices, appendices
    meta/document-info.tex     product name, document ID, version, status, legacy commit
    theme/zihaf-doc.sty        page, fonts, colours, tables, badges, boxes, TikZ styles
    frontmatter/               title page, document control (incl. basis of facts), reading guide
    chapters/01..16-*.tex      one file per arc42 chapter
    reference/a..c-*.tex       result schema, data formats, interfaces (field tables, no code)
    appendices/a..e-*.tex      glossary, legacy defects, Unicode tables, traceability, references
    fonts/                     Source Serif 4, Inter, JetBrains Mono, Noto Nastaliq Urdu,
                               Noto Naskh Arabic (all SIL OFL; see fonts/FONTS.md)

## Writing rules

- No source code in the document. Formats and interfaces go in the reference
  appendices as field tables; diagrams are TikZ, using the styles in the theme.
- Every factual claim about the legacy system, platform limits or prices is
  marked `\verified`, `\unverified` or `\target` and listed under "Basis of facts"
  in document control, together with its source.
- IDs (`FR-`, `QR-`, `ADR-`, `RSK-`, `WP-`, `LD-`, `OQ-`) are stable and never
  reused. A withdrawn item stays in place, marked `\superseded`.
- For each release, bump `\DocVersion` and add a row to the revision history.

## Macros

| Purpose | Macros |
|---|---|
| Urdu | `\ur{}` Nastaliq (verse), `\urn{}` Naskh (analysis), `\syl{}` syllable dot |
| Notation | `\wt{=-==}` weights, `\id{FR-TAQ-01}`, `\file{}`, `\code{}`, `\term{}`, `\translit{}` |
| Tables | `\hd{}` header cell, `\group{n}{label}` group row, column types `L{w}`, `C{w}`, `Y` |
| Badges | `\must \should \could \later`, `\accepted \proposed \superseded`, `\hi \med \lo`, `\verified \unverified \target`, `\TBD[]` |
| Boxes | `keybox`, `notebox`, `warnbox`, `steps` (numbered procedure), `adr` |
| Diagrams | node styles `n sys ext person db stage`, `zone`/`zonelabel`, arrows `a aa da`, `lbl`, `life`; `\nlabel{Title}{subtitle}` |

Licence: GPL-2.0-only, the same as the code it describes.
