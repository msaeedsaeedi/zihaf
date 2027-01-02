# Corpora

Text corpora for testing the engine (architecture document §7, "Corpora"; WP-DAT-05). All tables are TSV with a header row; a line is named by its poem and its 1-based number in the poem (`poem:n`).

| File | What | Lines |
|---|---|--:|
| `ghalib.tsv` | Ghalib's Urdu ghazals, development part | 2,371 |
| `test/ghalib.tsv` | Ghalib, held-out test part (see below) | 786 |
| `test/hashes.txt` | SHA-256 of each held-out line | |
| `differential.tsv` | Unlabelled lines by ten classical poets, for oracle comparison and performance | 19,264 |
| `spot-check.tsv` | The 50 lines used to test other tools (App. F); expected metres unverified | 50 |
| `broken.tsv` | Trusted broken set: corrupted Ghalib lines (see below) | 622 |
| `corrections.tsv` | Typing errors in Wikisource's Ghalib corrected from Pritchett's text (see below) | 19 |
| `sources.tsv` | Every Wikisource page used, with its pinned revision | 885 pages |
| `golden-pilot.tsv` | The 20-line golden pilot: verse, metre, printed split and word weights from *Bahr-ul-Fasahat* (1927), checked by the maintainer (#116, ADR-040) | 20 |
| `golden.tsv` | Golden v0 after the pilot, the same columns; each batch is imported from its checked review sheet (#116, ADR-040) | 80 |
| `regression.tsv` | Lines that a fault once broke, with what a published source says of each (see "Regression lines"; #199) | 15 |
| `review/` | Sheets for a person to fill in; read by no code | |

**Metre labels.** Ghalib's are Pritchett's, one metre per ghazal from *A Desertful of Roses* (R2), in `pritchett-ghalib.tsv` (ADR-033). A poem not matched there has no label. Golden v0, with per-word weights, is in `golden-pilot.tsv` and `golden.tsv`, 100 lines together (#116). The columns of `pritchett-ghalib.tsv` are her code, the catalogue metre with the same pattern as her chart (empty when none has), Arshi's number, her first line, the development poem containing her first verse, matched by consonants (empty when none matches clearly, or the poem is held out or not in Wikisource's text), the match score and her page. `bun run --cwd tools/corpus fetch:pritchett` rebuilds it; her pages are cached outside the repository and not committed. The Ghalib text itself carries no labels.

## Sources and licence

`golden-pilot.tsv` and `golden.tsv` are the exception to what follows: their verse is copied from *Bahr-ul-Fasahat* (Najm-ul-Ghani, 1927, archive.org `bahrulfasaahat`, public domain mark there), cited line by line with its page. Their poets died between 1781 and 1941, all in the public domain in Pakistan and India (C-05); the dates and their sources are in `docs/evidence/golden-pilot.md` and `golden-v0.md`.

The poems are in the public domain: every poet died before 1915 (C-05). The text is taken from Urdu Wikisource, whose transcriptions are licensed **CC BY-SA 4.0**; this directory is a separate data set under that licence, not under the code's GPL. Attribution is per page: `sources.tsv` lists each page's title, page ID (`ws:<id>`) and revision, which is at `https://ur.wikisource.org/w/index.php?oldid=<revision>`. Wikisource's typing errors are kept, as realistic input, except in Ghalib's lines where Pritchett's text shows them (see "Corrections").

| Poet | Slug | Wikisource |
|---|---|---|
| Mirza Ghalib | `ghalib` | `دیوان غالب/غزلیات/…` |
| Mir Taqi Mir | `mir` | مصنف:میر تقی میر |
| Dagh Dehlvi | `dagh` | مصنف:داغ دہلوی |
| Haidar Ali Atish | `atish` | مصنف:حیدر علی آتش |
| Nazeer Akbarabadi | `nazir` | مصنف:نظیر اکبر آبادی |
| Ibrahim Zauq | `zauq` | مصنف:محمد ابراہیم ذوق |
| Momin Khan Momin | `momin` | مصنف:مومن خان مومن |
| Mirza Rafi Sauda | `sauda` | مصنف:مرزا محمد رفیع سودا |
| Khwaja Mir Dard | `dard` | مصنف:خواجہ میر درد |
| Imam Bakhsh Nasikh | `nasikh` | مصنف:بخش ناسخ |
| Amir Minai | `amir` | مصنف:امیر مینائی |

## How the files are made

`bun run --cwd tools/corpus fetch` refetches the pinned revisions and rewrites every file except `broken.tsv`, `pritchett-ghalib.tsv`, `corrections.tsv`, `regression.tsv` and `review/`; the output is the same on every run. `--update` fetches the current revisions instead and pins them. Poem IDs are `ghalib:<page id>:<section>` for the diwan and `<poet>:<page id>` for single-poem pages.

- **Lines.** A section's or `<poem>` block's lines, with markup and tatweel (ـ) removed and spaces collapsed. Dropped: lines with fewer than three Urdu words (headings such as غزل or ق, separators, dates), editorial notes (starting with `*` or `نوٹ:`, or naming a manuscript, نسخہ or نسخوں), lines made only of heading words (غزل (مطلع ثانی)), and lines wholly in quotes (editors' markers). A footnote mark `*` inside a line becomes a space. A few ghazals keep an odd number of lines because the page lacks a line.
- **Damaged sections.** A heading glued to the end of a verse is a paste into the middle of a poem: the poem it cuts is dropped, and so is any section whose number already appeared on the page. At the pinned revision this drops one ghazal (ردیف ے, 167), into whose last couplet a second copy of 163 was pasted.
- **Corrections.** `corrections.tsv` corrects typing errors in Ghalib's development lines that Pritchett's text (*A Desertful of Roses*, R2) shows (ADR-030). Each row gives the line, the kind (`letter`, `word`, `spacing` or `order`), the Wikisource text it replaces, the corrected text, her verse page, and who checked it. A spacing error is always corrected; a wrong letter, word or word order only when the Wikisource line does not fit her metre in the legacy engine, so an edition variant that scans is kept, unless a person reviewing the sheet confirms it is a typing error. `fetch-corpus.ts` applies the table and fails if a row's Wikisource text is no longer the line's (the page changed). Held-out lines stay as typed (evaluation protocol §2.2); the lint rejects a correction for one (L-36).
- **Differential set.** At most 3,500 lines per poet, whole poems in the order of their hash, so that the set stays within 10–20k lines (§7) and no poet dominates it.
- **Split.** A Ghalib poem is held out if the first four bytes of SHA-256 of `zihaf-split-1\0<poem id>` are below 0.3 × 2³². The nine poems with a spot-check line stay in development, because tests read the spot-check set. That gives 71 of 271 poems (26%) held out. Only the fetch script and the data lint open `test/`; a test fails if any other code names its files (it looks for the names, so code that lists the directory would get past it), and the lint fails if any other corpus line is a held-out line (L-34).
- **Broken set.** `bun run --cwd tools/oracle broken-corpus` (needs Docker) makes 1,000 corruptions of development lines with 6–14 words, seeded: one word dropped, added (a short word such as بھی, or a word from the corpus) or replaced by a word at least two letters longer or shorter. It keeps those the legacy oracle rejects (mode `exact`, no metre) although it accepts the line they came from. The oracle is the only engine run so far; other engines join when they are run (§11). The `checked` column records a person's check of a sample, as `<verdict> (<who>, <date>)` and a note if there is one, and is kept when the file is rebuilt. The maintainer checked every 30th row, 21 in all, on 2 January 2027, without being shown this engine's results for them (#116): 16 `broken`, 4 `scans`, 1 `unsure`. The verdicts mean:
  - `broken`: the line is out of metre;
  - `scans`: the line still scans, in the poem's metre or another. It stays in the file, so a rebuild does not bring it back unmarked, but the benchmark and the behaviour diff leave it out;
  - `unsure`: not settled, with the reason in the note. It is still counted as broken.

  The other 601 rows are not checked, so lines that scan are likely among them too.

## Checking the text

`bun run --cwd tools/corpus check:pritchett --out review/pritchett-text.tsv` compares every line of the development poems matched to her ghazals with her closest line, by consonants (the same as `pritchett-ghalib.tsv`), and writes the lines that differ, with the legacy engine's verdict and whether the line fits her metre. Her pages come from the cache `fetch-pritchett.ts` fills. On 11 December 2026: 168 poems, 2,160 lines, 63 differed after the first 17 corrections, 9 of them outside her metre (`review/pritchett-text.tsv`). A reviewer marked them: 2 typing errors, now corrected, 35 variants, 18 spellings and 8 verses her edition does not have. For the held-out part, `--lines test/ghalib.tsv --ids-only` prints only counts, line IDs, scores and verdicts: 62 poems matched, 30 lines differ, 11 of them outside her metre. They stay as typed, and the paper reports the count (evaluation protocol §8).

## Regression lines

When a fault in scansion is put right, a line that showed it is added to `regression.tsv` in the same pull request, before the fix. A test (`packages/data/test/regression.test.ts`) scans every line and fails if its metre or the weights of the words named change.

- **The line** comes from `ghalib.tsv` or `differential.tsv` (`source` is its `poem:n`), or from a book in the public domain (`<book> p. <page>`; the books accepted are listed in `packages/data/src/corpus/regression.ts`). The lint cannot open the book, so the reviewer does. For a reported fault, find such a line with the same fault. The reporter's text is never used (ADR-050, C-05).
- **What is expected** comes from a published source, not from the engine: Pritchett's metre for the ghazal (`pritchett <number>`) or a book and page. `metre` must come first among the line's metres. `words` is for a fault that leaves the metre as it was: `word:weights`, joined by `;`, with its source in `words_source`.
- **The fault**: `fault` says in a sentence what went wrong, `rules` are its rule IDs, and `fix` is the pull request that put it right.

The first 14 lines are from five fixes made before the file existed. Each was read in a wrong metre, or in none, by the commit before its fix, and in the right one by the fix.

## Lint

`bun run lint:data` checks L-30–L-38: tables parse; IDs are unique and lines numbered 1..n; every line cites a pinned page and every page is cited; the split matches the hash rule; the hash list is exact and no held-out line appears elsewhere; every broken line comes from a development line and differs from it; every correction names a development line, which has its corrected text. L-37 checks the golden lines and L-38 the regression lines (App. B).
