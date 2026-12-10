# Paper draft (WP-RES-04)

Draft of the first research paper from Zihaf ([Ch. 17](../chapters/17-research-plan.md)). Only the parts that do not depend on results are written: they can be checked now and do not change when the held-out evaluation (WP-RES-03) is run. It is not part of the architecture document's PDF.

| File | Section | State |
|---|---|---|
| `01-introduction.md` | Introduction | Draft; contributions and results left as marked gaps |
| `02-background.md` | Urdu metre and the 2015 Aruuz engine | Draft |
| `03-related-work.md` | Related work | Draft; cited sources only |
| `04-data.md` | Data: corpora, lexicon, metre catalogue, oracle | Draft; labels pending OQ-08 |
| – | Method, evaluation, results, discussion | Not started: they follow the protocol and the run |

**Venue.** Not chosen (OQ-16). The draft has no length or format limit yet. Section order follows a usual ACL-style paper so it can be cut down to any of the venues in [§17 "Venues"](../chapters/17-research-plan.md).

## Rules for this draft

- **No results.** Nothing here states how well Zihaf does. Where a result will go, the text says `[RESULT: …]` and names the hypothesis or metric.
- **No model output as a prosody fact (C-08).** Statements about Urdu metre follow Pritchett and Khan's handbook [R1] or the legacy code [R24], and are cited. The rule specification and the examples in it are not yet reviewed by the expert (OQ-03); the paper says so where it matters.
- **Cited, verifiable sources only.** Every work cited is in the architecture document's references (App. E), which records when each was checked. Works the draft might cite but that nobody has checked yet are listed at the end of `03-related-work.md` under "Not yet verified" and are not cited in the text.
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
| Corpora: Ghalib 3,159 lines in 271 ghazals; development 2,372; held-out 787 lines in 71 poems (26%); differential 19,264 lines, ≤ 3,500 per poet; spot-check 50; trusted broken 622; 885 source pages | `data/corpus/README.md`; Ch. 7 "Corpora" |
| Tool spot checks and the benchmark at scale (all percentages) | App. F (`docs/appendices/f-evidence.md`) |
| Tiryaki's figures (77.6%, 28.4%, 90.6%), UPMVM's (94.6 and 94.4 F1) | App. F, "Prior work read in full" |

## Open decisions

- **OQ-16, venue.** The maintainer's decision, made once the date of the held-out run is known.
- **OQ-17, second annotator** and how their work is credited (acknowledgement or co-authorship). Affects the author list and RQ5.
- **Which contributions the paper makes** (Ch. 17, "Candidate contributions"): decided at WP-RES-04, after the run.
- **Author list and credit to the original author** (OQ-01): the draft names no authors.

**Waiting on others.** OQ-08 (Pritchett's permission to use her Ghalib labels as test truth, asked 8 December 2026) blocks the labelled corpus and golden v0, and so §4.1's label counts. OQ-03 (the prosody expert, approached at MS-3 under ADR-026) blocks the review of every prosody statement in §2 and of the golden lines.
