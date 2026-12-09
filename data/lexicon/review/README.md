# Review sheets

Sheets for a person to fill in. They are not read by the engine, the tests or the lint. When a sheet is filled in, the accepted rows are added to the lexicon files (`../u*.tsv`) with new `n:` IDs, and the sheet is removed in the same pull request.

## `coverage.tsv`: words legacy guesses at (WP-DAT-07)

Each lookup key in the development part of the Ghalib corpus that legacy weighs by its letter-count heuristics, because neither its dictionary nor its plural and variation tables have the word. The list comes from the legacy oracle (mode `words`, every reading with ID `-1`); the held-out test part was not used. Keys are sorted by how often they occur.

Rows are drafted only from Platts, *A Dictionary of Urdu, Classical Hindi, and English* (1884), as served by the Digital South Asia Library (DSAL), searched by exact headword. No row is drafted from a model's guess (C-08). For a draft row, `syllables` is built from Platts' romanisation and the key's letters, and `weight` is what the engine's weight rules (WP-ENG-03) give for those syllables. `roman` is the weight read directly off the romanisation. `agree` says whether the two match; a final `x` (flexible) matches either weight. A row with `agree` = `no`, or with no syllables, is a Platts sense whose spelling does not fit the key, or a romanisation the drafter could not read. Leave it blank unless you want it.

| Column | Meaning |
|---|---|
| `key` | The lookup key, as the engine normalises it. |
| `freq` | Times it occurs in the development Ghalib lines. |
| `spellings` | The spellings in the text that give this key. |
| `legacy` | Legacy's heuristic weights, for comparison. |
| `class` | `headword`: Platts has this spelling. `inflection`: it is a form of `lemma` (a guess from its ending; check it). `none`: no Platts headword was found for the spelling or a dictionary form. |
| `lemma` | The dictionary form the draft is for. For `inflection` rows whose lemma is already in the lexicon, nothing is drafted: the lookup-time rules (R-LEX-020, issue #86) may derive the form. |
| `platts` | Page and entry number in Platts. |
| `origin`, `translit`, `gloss` | Platts' origin label, romanisation and the start of its gloss. |
| `syllables`, `language`, `weight` | The draft row: syllables in the lexicon's notation, the language from Platts' origin label, and the engine's weight. |
| `roman`, `agree` | The independent weight from the romanisation, and whether it matches. |
| `suggest` | `yes` for the first agreeing sense of each spelling and language. A hint only. |
| `verdict`, `note` | Yours to fill in. |

Fill in `verdict` with one of:

| Verdict | Meaning |
|---|---|
| `add` | Add this row to the lexicon as drafted. |
| `fix` | Add it, with the change written in `note` (syllables, weight or language). |
| `skip` | Don't add it: a wrong sense, a name, a letter, or a spelling the lexicon should not carry. |
| `unsure` | Leave it for the prosody expert; say why in `note`. |

Blank rows are not added. Keep each cell on one line and don't use tabs. Any spreadsheet or text editor that keeps TSV as TSV will do.

An added row cites its source in `note`: `Platts p. <page> #<entry> (DSAL)`, plus `checked: <verdict> (maintainer, <date>)`.
