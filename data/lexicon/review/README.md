# Review sheets

Sheets for a person to fill in. They are not read by the engine, the tests or the lint. When a sheet is filled in, the accepted rows are added to the lexicon files (`../u*.tsv`) with new `n:` IDs, and the sheet is removed in the same pull request.

## `coverage.tsv`: words legacy guesses at (WP-DAT-07)

**Status:** on 10 December 2026 the maintainer chose to add the rows on which both dictionaries and the engine agree, and to keep the rest for the prosody expert (ADR-026). Those 96 rows became `n:1`–`n:96`. On 13 December 2026 the maintainer checked all of them (`tools/review/response/words.tsv`), and `bun run --cwd tools/review import:words` marked them in the lexicon. 95 were confirmed. `n:95` was removed: the sheet had drafted ہوگئے from the entry for ہوگا, so the row was a second copy of ہوگا. ہوگئے itself is 212, which the engine already reads as ہو + گئے (R-LEX-030). In this sheet their `note` says what became of each. The other `decide` rows have not been added.

Each lookup key in the development part of the Ghalib corpus that legacy weighs by its letter-count heuristics, because its dictionary does not have the word. The list comes from the legacy oracle (mode `words`, every reading with ID `-1`); the held-out test part was not used.

### What to do

Only the `todo` column decides how much a row needs from you. Rows are sorted by it, and by how often the word occurs.

| `todo` | What to do |
|---|---|
| `decide` | A drafted lexicon row. Fill in `verdict`. Where `verdict` is already `add`, two independent sources agree with the engine's weight (see below): check the row and change the verdict if it is wrong. |
| `optional` | Another sense of the same word, or a draft whose weights disagree. Leave it blank unless you want it. |
| `none` | Nothing to add: a form the lookup-time rules may derive (issue #86), a single letter, or a word neither dictionary has in this spelling, usually a compound written as one word or a damaged token. Leave it blank, or write a row in `note` yourself if you know the word. |

For a `decide` row, check three things: the sense (`gloss`) fits the word in Ghalib's lines, the syllable split (`syllables`) is right, and the weight (`vazn`) is how the word scans. `legacy` shows what legacy guessed, for comparison.

### Sources

Rows are drafted only from dictionaries, never from a model's guess (C-08):

- **Platts**, *A Dictionary of Urdu, Classical Hindi, and English* (1884), searched by exact headword in the Digital South Asia Library (DSAL). `syllables` is built from Platts' romanisation and the key's letters.
- **Rekhta Dictionary** (rekhtadictionary.com), for words with no usable Platts entry, and as a check on Platts drafts: its entries give a weight (`Vazn`, 2 long and 1 short). Only the weight and a link are kept here; the `rekhta` column opens the search for the word.

`vazn` is the engine's weight for the drafted syllables (WP-ENG-03), in Rekhta's digits; a final flexible syllable counts as long. `platts_vazn` is the weight read off Platts' romanisation, and `rekhta_vazn` the weights Rekhta gives for this spelling. A draft is `decide` when its `vazn` matches the weight of the source it was drafted from. `verdict` is pre-filled with `add` only when it matches both Platts and Rekhta. Otherwise `note` says why not: Rekhta gives a different weight (check these first), or only one dictionary has the word.

### Columns

| Column | Meaning |
|---|---|
| `todo` | See above. |
| `key`, `freq`, `spellings` | The lookup key as the engine normalises it, how often it occurs in the development lines, and the spellings in the text that give it. |
| `legacy` | Legacy's heuristic weight (`=` long, `-` short, `x` flexible). |
| `source`, `ref` | Where the draft comes from: Platts page and entry number, or the Rekhta entry. `platts (X)` drafts the dictionary form X of an inflected word. |
| `origin`, `translit`, `gloss` | The source's origin label, romanisation and the start of its gloss. |
| `syllables`, `language`, `weight` | The draft row: syllables in the lexicon's notation, the language, and the engine's weight in legacy notation. |
| `vazn`, `platts_vazn`, `rekhta_vazn` | The weight as digits, and the two independent weights to compare it with. |
| `verdict`, `note` | Yours. |
| `rekhta` | A link to search Rekhta for the word. |

Fill in `verdict` with one of:

| Verdict | Meaning |
|---|---|
| `add` | Add this row to the lexicon as drafted. |
| `fix` | Add it, with the change written in `note` (syllables, weight or language). |
| `skip` | Don't add it: a wrong sense, a name, a letter, or a spelling the lexicon should not carry. |
| `unsure` | Leave it until a published source settles it (ADR-036); say why in `note`. |

Blank rows are not added. Keep each cell on one line and don't use tabs. Any spreadsheet or text editor that keeps TSV as TSV will do.

An added row cites its source in `note` (`Platts p. 707 #1 (DSAL)`, or `Rekhta Dictionary, sahii`), plus `checked: <verdict> (maintainer, <date>)`.
