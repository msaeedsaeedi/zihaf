# Zihaf — Software Architecture Document (ZHF-SAD-001)

The single reference document for Zihaf, the rebuild of the Aruuz taqti/islah
engine. It covers context, requirements, architecture, engine design, data,
interfaces, quality, decisions, risks and work breakdown. Since version 1.0
(6 December 2026) it is the baseline and the source of truth: when the code and
the document disagree, one of them gets fixed in the same pull request, and a
design change needs an ADR.

The source is Markdown, built into a PDF by [Quarto](https://quarto.org) and
[Typst](https://typst.app) with the document theme in `theme/`.

## Build

You need Docker and nothing else. CI builds the PDF for every pull request that
touches `docs/` and attaches it to the workflow run.

    bun run --cwd docs pdf    # output: build/main.pdf, log: build.log (about 30 s)

The image (`Dockerfile`) is Debian slim with Quarto, which bundles Pandoc and
Typst; diagrams are Typst too, so there is no TeX. The first build creates the
image and downloads the diagram packages (fletcher, CeTZ) into `.cache/`; later
builds reuse both. The script fails on Typst errors and on unresolved
cross-references.

## Finding things

| Looking for | Where |
|---|---|
| A decision (`ADR-…`) | `adr/adr-NNN-*.md`, one file each; `ls adr` is the index |
| A chapter | `chapters/NN-*.md`; appendices in `reference/` and `appendices/` |
| A requirement, risk, work package | `grep -rl 'FR-TAQ-01' docs` → its table row |
| Revision history, basis of facts | `index.md` (document control) |
| A diagram | `figures/*.typ` (Typst), included by the chapter as `![](../figures/….typ)` |
| A prosody rule (`R-…`) | `prosody/rules.md` (normative; not part of the PDF) |
| Chapter order and parts | `_quarto.yml` |
| Title, version, status, date | `meta/document.yml` (the commit comes from `scripts/pdf.ts`) |

## Layout

    _quarto.yml                book: chapter order, parts, appendices, output options
    index.md                   document control (revision history, basis of facts) + contents
    frontmatter/reading-guide.md  how to read this document
    chapters/NN-*.md           one file per arc42 chapter
    adr/adr-NNN-*.md           one file per architecture decision (see adr/README.md)
    reference/, appendices/    reference appendices and appendices
    figures/*.typ              diagrams (Typst), one per file
    meta/document.yml          title, document ID, version, status, date, owner, licence
    theme/zihaf.typ            page, fonts, colours, title page, contents, headings,
                               tables, badges, boxes (Typst)
    theme/zihaf.lua            maps plain Markdown onto the theme (see below)
    theme/typst/               Quarto partials that load theme/zihaf.typ
    theme/diagrams.typ         node, arrow, zone and sequence helpers for figures/
    fonts/                     Source Serif 4, Inter, JetBrains Mono, Noto Nastaliq Urdu,
                               Noto Naskh Arabic (all SIL OFL; see fonts/FONTS.md)

## Writing rules

- No source code in the document. Formats and interfaces go in the reference
  appendices as field tables; diagrams are Typst in `figures/`, drawn only
  with the helpers in `theme/diagrams.typ` (`system`, `comp`, `ext`, `person`,
  `store`, `zone`, `flow`, `main-flow`, `soft`, `sequence`) so they all share
  one look.
- Every factual claim about the legacy system, platform limits or prices is
  marked Verified, Unverified or Target and listed under "Basis of facts"
  in document control, together with its source.
- IDs (`FR-`, `QR-`, `ADR-`, `RSK-`, `WP-`, `OQ-`) are stable and never
  reused. A withdrawn item stays in place, marked superseded.
- A pull request does not change `version` or `date` in `meta/document.yml` and
  adds no row to the revision history: its title and description record the
  change. Parallel branches would otherwise all take the next version and
  conflict. The title page names the commit the PDF was built from.
- At a release or a milestone, a pull request of its own sets `version` and
  `date` and adds one row that sums up what changed since the last: patch for
  corrections, minor for new or amended ADRs, major only for a redesign.
- A new ADR, rule or reference takes the next free number. If another branch
  merges the same number first, `packages/data/test/docs-ids.test.ts` fails
  once `main` is merged in: renumber yours, with every mention of it.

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
| `::: {#fig-name}` around `![](../figures/name.typ)` and a caption | numbered figure |

Cross-references: `[§@sec-x]` gives §6.2, `[Ch. @sec-x]` Ch. 6, `[App. @sec-x]`
App. B, and `-@sec-x` the bare number. Every chapter and section that is
referenced has an `{#sec-…}` ID; the build fails on an unresolved reference.

Licence: GPL-2.0-only, the same as the code it describes.
