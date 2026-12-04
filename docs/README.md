# Zihaf — Software Architecture Document (ZHF-SAD-001)

The single reference document for Zihaf, the rebuild of the Aruuz taqti/islah
engine. It covers context, requirements, architecture, engine design, data,
interfaces, quality, decisions, risks and work breakdown. Once reviewed, this
document is the source of truth: when the code and the document disagree, one
of them gets fixed in the same pull request.

The source is Markdown, built into a PDF by [Quarto](https://quarto.org) with
LuaLaTeX and the document theme in `theme/`.

## Build

You need Docker and nothing else. CI builds the PDF for every pull request that
touches `docs/` and attaches it to the workflow run.

    ./build.sh            # output: build/main.pdf, log: build.log

The image (`Dockerfile`) is TeX Live "medium" plus the few packages the theme
needs, and Quarto. The first build creates the image; later builds reuse it.
The script fails on LaTeX errors and on undefined references.

## Finding things

| Looking for | Where |
|---|---|
| A decision (`ADR-…`) | `adr/adr-NNN-*.md`, one file each; `ls adr` is the index |
| A chapter | `chapters/NN-*.md`; appendices in `reference/` and `appendices/` |
| A requirement, risk, work package | `grep -rl 'FR-TAQ-01' docs` → its table row |
| Revision history, basis of facts | `index.md` (document control) |
| A diagram | `figures/*.tex` (TikZ), included by the chapter |
| Chapter order and parts | `_quarto.yml` |

## Layout

    _quarto.yml                book: chapter order, parts, appendices, PDF options
    index.md                   document control (revision history, basis of facts) + contents
    frontmatter/reading-guide.md  how to read this document
    frontmatter/titlepage.tex  title page (LaTeX)
    chapters/NN-*.md           one file per arc42 chapter
    adr/adr-NNN-*.md           one file per architecture decision (see adr/README.md)
    reference/, appendices/    reference appendices and appendices
    figures/*.tex              TikZ diagrams, one per file
    meta/document-info.tex     product name, document ID, version, status, legacy commit
    theme/zihaf-doc.sty        page, fonts, colours, tables, badges, boxes, TikZ styles
    theme/zihaf.lua            maps plain Markdown onto the theme (see below)
    theme/zihaf-quarto.sty     undoes Quarto defaults that fight the theme
    fonts/                     Source Serif 4, Inter, JetBrains Mono, Noto Nastaliq Urdu,
                               Noto Naskh Arabic (all SIL OFL; see fonts/FONTS.md)

## Writing rules

- No source code in the document. Formats and interfaces go in the reference
  appendices as field tables; diagrams are TikZ in `figures/`, using the
  styles in the theme.
- Every factual claim about the legacy system, platform limits or prices is
  marked Verified, Unverified or Target and listed under "Basis of facts"
  in document control, together with its source.
- IDs (`FR-`, `QR-`, `ADR-`, `RSK-`, `WP-`, `LD-`, `OQ-`) are stable and never
  reused. A withdrawn item stays in place, marked superseded.
- For each release, bump `\DocVersion` and add a row to the revision history.

## Markdown conventions

Write plain Markdown; `theme/zihaf.lua` adds the house style in the PDF.

| You write | You get |
|---|---|
| `FR-TAQ-01`, `ADR-024`, `R-CRW-010` as plain text | styled ID |
| Urdu as plain text | Naskh, right-to-left; `·` between letters is a syllable dot |
| `[نقش فریادی]{.ur}` | Nastaliq, for verse |
| `` `=-==`{.wt} `` | weight string |
| `` `code` `` | code or file name |
| `[Must]{.badge}` (also Should, Could, Later, Accepted, Proposed, Superseded, High, Med, Low, Verified, Unverified, Target, TBD) | badge |
| `[@R10]`, `[@R6; @R7]` | reference to the references appendix |
| `@sec-islah`, `## Title {#sec-islah}` | cross-reference (§6.11) and its target |
| `**Lifecycle.** text` as its own paragraph | run-in paragraph heading |
| `Term` then `: definition` | term list |
| `::: {.keybox title="…"}` (also `.notebox`, `.warnbox`) | callout box |
| `::: {.steps title="…"}` around a numbered list | numbered procedure |
| pipe table | theme table; the separator's dash counts set column widths (1 dash ≈ 1 mm; the widest column stretches); over 10 rows it may break across pages |
| `\| **Group** \| \| \|` row | group heading row inside a table |
| `: Caption` under a table | numbered table caption |
| `## Title {.unnumbered}` | unnumbered section, kept out of the contents |
| `::: verse` | one centred line of Nastaliq verse |
| `::: {#fig-name}` with a raw `\input{figures/…}` and a caption | numbered figure |

Cross-references: `[§@sec-x]` gives §6.2, `[Ch. @sec-x]` Ch. 6, `[App. @sec-x]`
App. B, and `-@sec-x` the bare number. Every chapter and section that is
referenced has an `{#sec-…}` ID; the build fails on an unresolved reference.

Licence: GPL-2.0-only, the same as the code it describes.
