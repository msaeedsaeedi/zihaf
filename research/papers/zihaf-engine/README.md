# Zihaf: An Open Engine for Urdu Scansion and Islah (WP-RES-04)

Draft of the first research paper from Zihaf ([Ch. 17](../../../docs/chapters/17-research-plan.md)), in LaTeX. The title is a neutral working title. Only the parts that do not depend on results are written: they can be checked now and do not change when the held-out evaluation (WP-RES-03) is run.

```sh
bun run --cwd research pdf zihaf-engine          # draft: build/main.pdf, gaps shown in colour
bun run --cwd research pdf zihaf-engine final    # fails while any gap is left
```

| File | What | State |
|---|---|---|
| `main.tex` | Title, abstract, section order | Title is a neutral working title; abstract pending |
| `sections/introduction.tex` | Introduction | Draft; contributions and results left as marked gaps |
| `sections/background.tex` | Urdu metre and the 2015 Aruuz engine | Draft |
| `sections/related-work.tex` | Related work | Draft; cited sources only |
| `sections/data.tex` | Corpora, lexicon, metre catalogue, oracle | Draft; labels pending the expert (WP-QA-06) |
| – | Method, evaluation, discussion, reproducibility | Placeholders in `main.tex`; they follow the protocol and the run |

Layout, fonts and the bibliography are shared by all papers (`../../shared/`, see [the research README](../../README.md)).

**Venue.** Not chosen (OQ-16). Section order follows a usual ACL-style paper, so it can be cut down to any of the venues in [§17 "Venues"](../../../docs/chapters/17-research-plan.md).

## Rules for this draft


- **No results.** Nothing here states how well Zihaf does. Where a result will go, the text has `\result{…}` naming the hypothesis or metric.
- **No model output as a prosody fact (C-08).** Statements about Urdu metre follow Pritchett and Khan's handbook [R1] or the legacy code [R24], and are cited. The rule specification and the examples in it are not yet reviewed by the expert (OQ-03); the paper says so where it matters.
- **Cited, verifiable sources only.** Every work cited is in the architecture document's references (App. E), which records when each was checked. Works the draft might cite but that nobody has checked yet are listed in a draft-only list at the end of `sections/related-work.tex` and are not cited; a `final` build leaves the list out.
- **Modest claims about other tools.** The spot checks are small (≤ 50 lines, one run each) and describe kinds of failure, not rankings (App. F). Web tools change without notice; every statement about one carries its date.
- **Numbers only from recorded evidence.** Each number in the draft is in the table below with its source. A number that cannot be traced to one of these files does not go in.

## Sources of numbers

| Number in the draft | Source |
|---|---|
| Legacy code: line counts of `Scansion.cs` (5,835); 129 regular, 12 rubai and 11 Hindi/zamzama metres; fuzzy thresholds | Architecture document Ch. 2 and 3, checked against `sayedzeeshan/Aruuz` at `058fcd6` ("Basis of facts", Verified) |
| Legacy lexicon tables: 79,943 / 12,361 / 3,206 / 838 rows; 96,348 read, 95,599 written, 578 dropped, 171 held | `data/lexicon/migration/report.md` (generated) |
| 4,134 homograph rows over 2,742 spellings; 30% of base rows without language | Ch. 3, "Data inventory" (computed from the dump) |
| 152 metres, 37 feet | `data/catalogue/README.md` |
| Artefact: 88,871 keys, 98,836 readings, 777,697 bytes brotli; lookup parity 40,872 of 41,180 | `docs/evidence/lexicon-artefact.md` (generated) |
| Weight parity: 97,758 readings; 13,000 and 2,407 random inputs | `docs/evidence/weights-parity.md` (generated) |
| Oracle validation: 35 of 37 stored lines | `docs/evidence/oracle-validation.md` (generated) |
| Corpora: Ghalib 3,157 lines in 271 ghazals; development 2,371; held-out 786 lines in 71 poems (26%), so 200 development poems; differential 19,264 lines, ≤ 3,500 per poet; spot-check 50; trusted broken 622; 885 source pages | `data/corpus/README.md`; Ch. 7 "Corpora" |
| Tool spot checks, the Aruuz-Nigar run over Ghalib (9.2% of tokens guessed, 53.8% of lines with a guessed word) and the benchmark at scale (all percentages) | App. F (`docs/appendices/f-evidence.md`) |
| Tiryaki's figures (77.6%, 28.4%, 90.6%), UPMVM's (94.6 and 94.4 F1) | App. F, "Prior work read in full" |

## Open decisions

- **OQ-16, venue.** The maintainer's decision, made once the date of the held-out run is known.
- **OQ-17, second annotator** and how their work is credited (acknowledgement or co-authorship). Affects the author list and RQ5.
- **Which contributions the paper makes** (Ch. 17, "Candidate contributions"): decided at WP-RES-04, after the run.
- **Author list and credit to the original author** (OQ-01): the draft names no authors.

**Waiting on others.** The expert's labels, through the review dashboard (WP-QA-06, ADR-029; Pritchett's published labels serve as a cited cross-check), block the labelled corpus and golden v0, and so the label counts in the data section. OQ-03 (the prosody expert, approached at MS-3 under ADR-026) blocks the review of every prosody statement in the background section and of the golden lines.
