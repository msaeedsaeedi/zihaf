# Research

Research papers from Zihaf ([Ch. 17](../docs/chapters/17-research-plan.md)), in LaTeX. They live outside `docs/` and are not part of the architecture document's PDF. Their results come only from `docs/evidence/`.

| Paper | What | State |
|---|---|---|
| [`papers/zihaf-engine/`](papers/zihaf-engine/) | Zihaf: an open engine for Urdu scansion and islah (WP-RES-04) | Draft; results wait for the held-out run (WP-RES-03) |

| Path | What |
|---|---|
| `papers/<paper>/` | One folder per paper: `main.tex`, `sections/`, its own README with its rules, sources of numbers and open decisions; `build/` (not committed) |
| `shared/zihaf-paper.sty` | Layout and typography: page, fonts, Urdu, headings, tables, citations, title block, gap macros |
| `shared/zihaf-figures.sty` | Figures, charts and algorithms in the same visual language (TikZ, pgfplots, algpseudocodex) |
| `shared/references.bib` | Bibliography, copied from the architecture document's App. E, with each R-number |
| `shared/fonts/` | Libertinus 7.051, Noto Nastaliq Urdu, Noto Naskh Arabic (OFL; see `shared/fonts/FONTS.md`) |
| `scripts/pdf.ts`, `Dockerfile` | Build in Docker |

A new paper is a new folder under `papers/` with a `main.tex` that loads `zihaf-paper` and `zihaf-figures`; the build finds the shared files.

## Building


```sh
bun run --cwd research pdf <paper>          # draft: papers/<paper>/build/main.pdf, gaps shown in colour
bun run --cwd research pdf <paper> final    # fails while any gap is left
```

LuaLaTeX (LuaHBTeX) from Debian's TeX Live, with Debian's biber and latexmk packages, in Docker; nothing to install locally. The build fails on a LaTeX error, an undefined reference or an undefined citation. A draft numbers its lines for reviewers and marks open gaps; a final build has neither.

**Design.** Two columns on A4 at 10 pt, in the manner of ACM and ACL proceedings. Libertinus Serif for text (oldstyle figures in prose, lining tabular figures in tables), Libertinus Sans for headings, captions and table heads, Libertinus Math for formulae, Libertinus Mono for weight strings; Urdu verse in Noto Nastaliq Urdu and Urdu words in Noto Naskh Arabic, both shaped by HarfBuzz. One accent colour (deep blue) for links and section numbers. Tables use booktabs rules only; figures are TikZ or pgfplots, so they are vector graphics in the paper's own fonts; algorithms use algpseudocodex. Captions go above tables and below figures.

**Writing conventions.**

- `\result{H3}` marks where a measured result goes; `\pending{…}` marks data, text or decisions not there yet. Drafts show both in colour; a `final` build stops at the first one, so a submission cannot carry a gap.
- `\citep` and `\citet` (natbib style, through biblatex), `\Cref` for cross-references, `\num` and `\qty{…}{\percent}` (siunitx) for numbers.
- `\wt{=-==}` for weight strings, `\ur{…}` for Urdu in a sentence, `\term{taqti'}{تقطیع}` for a term with its Urdu spelling, the `urduverse` environment for a line of verse in Nastaliq.
- Section files hold text only; everything about layout is in `shared/zihaf-paper.sty`. When the venue is chosen (OQ-16), its class or style replaces the layout there. If the venue requires BibTeX with natbib instead of biblatex, only the citation block in the preamble changes, not the sections.
