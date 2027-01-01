# Review sheets

Sheets for a person to fill in. They are not read by the engine, the tests or the lint. When a sheet is filled in, its verdicts are copied into the corpus file it reviews, and the sheet is removed in the same pull request.

## `broken.tsv`: the trusted broken set

**Status:** the maintainer looked through the sheet on 8 December 2026 and raised no problem, without marking verdicts. On 10 December the set was rebuilt after a corpus cleaning fix, so most rows are new and have not been looked at. The maintainer checks the sample (ADR-036, #116); until then the `checked` column stays empty.

Every line of `../broken.tsv`, beside the development line it was made from. §7 asks for a person to check a sample; the 21 rows with `sample` = `yes` (every 30th) are that sample. The other rows are there for a deeper look and may be left blank.

Fill in `verdict` with one of:

| Verdict | Meaning |
|---|---|
| `broken` | The line is out of metre. It stays in the set. |
| `scans` | The line still scans (in the poem's metre or another). Benchmarks skip it. |
| `unsure` | Can't tell without a closer look; say why in `note`. It stays, unmarked. |

`note` is free text. Keep each cell on one line and don't use tabs. Any spreadsheet or text editor that keeps TSV as TSV will do.

The verdicts go into `../broken.tsv`'s `checked` column as `<verdict> (maintainer, <date>)`. A row marked `scans` stays in the file with that mark, so a rebuild (which keeps the column) does not bring it back unmarked; benchmarks skip it.

## `golden-v0*.tsv`: golden lines copied from *Bahr-ul-Fasahat*

**Status:** no sheet is open. The first two batches (21 and 25 lines, #116, ADR-040) were checked and imported into `../golden.tsv` on 26 December 2026, the third (34 lines) on 1 January 2027. Each batch gets a sheet of its own; this is how to check one.

Each row is one misra copied from Najm-ul-Ghani, *Bahr-ul-Fasahat* (1927, archive.org item `bahrulfasaahat`): the verse in modern spelling, the book's foot-by-foot split as printed, the metre, a weight per word and the rules the split shows. Two agents (Claude Opus 5.5 in the first two batches) copied each line from the page photo without seeing each other's copy or any engine output; a third settled every cell where they differed by looking at the page. In the third batch the writer of the first copy (Claude Opus 5.6) settled them. `copies` says what was settled and how; `note` says what was hard to read. No engine has scanned these lines.

Check every row against the photo in `image` (1024 px is the scan's full size; the archive's reader at `https://archive.org/details/bahrulfasaahat/page/n<page>/mode/1up` shows the same page). For each row look at:

- `text`: every word of the printed misra, in order, in modern spelling (a word the book joins is written apart). Where `text_source` names a corpus line, the text is that line's, which has the same words;
- `split`: the pieces and foot names exactly as printed, letter for letter, except a misprint (a foot name, or a letter the verse shows to be wrong), which the row's `note` gives as printed;
- `weights`: one per word, from where its letters fall in the printed feet; together they spell the feet (the data lint checks the sum, not the division between words);
- `metre`: the catalogue metre whose feet the book prints;
- `rules`: only what the printed split itself shows (a dropped ں or ھ, a final long vowel counted short, an izafat syllable, a consonant moved by alif-wasl, an extra final short);
- `poet` and `page`: as printed. The poet's published death date is in the PR's notes (C-05).

Then fill in `verdict`:

| Verdict | Meaning |
|---|---|
| `ok` | The row is right as it now stands. Correct a wrong cell in place first, and say so in `note`. |
| `drop` | The line is not taken (unreadable, wrong poet, not split, or doubtful). |

Leave no row empty: the import refuses a sheet with a row unmarked. `bun run --cwd packages/data import:golden data/corpus/review/<sheet> --checked "maintainer, <date>"` then writes the `ok` rows to `../golden.tsv`, and the sheet is removed in the same pull request.

## `pritchett-text.tsv`: lines that differ from Pritchett's text

**Status:** written 11 December 2026 by `tools/corpus/scripts/check-pritchett-text.ts` (#119, ADR-030), after the first 17 corrections in `../corrections.tsv`. A reviewer filled in every verdict the same day: 2 `typo` (now rows of `../corrections.tsv`), 35 `variant`, 18 `spelling`, 8 `notsame`. Unlike other sheets it is kept, as the record of why the other 61 differences stay; it is not regenerated, since that would drop the verdicts. Its `ours` column shows the text before the 2 corrections.

Every development line, in the poems matched to Pritchett's ghazals, whose consonants differ from her closest line: our text (`ours`), hers, romanized (`hers`, at `her_line`: ghazal, verse and line, `x` for a verse she marks as left out of the divan), the similarity (`score`), the legacy engine's verdict on our line (`level`), her metre and whether our line fits it (`fits_hers`), and her page. Lines outside her metre come first. A low score with `fits_hers` = `yes` is usually a verse her edition does not have. The comparison drops each word's final ہ on both sides, since the scripts write a final vowel unevenly, so a line that differs only by a final ہ is not listed.

Fill in `verdict` with one of:

| Verdict | Meaning |
|---|---|
| `typo` | Wikisource's text is a typing error and hers is right. Give the corrected Urdu in `note`; it becomes a row of `../corrections.tsv`. |
| `variant` | Another edition's reading. It stays. |
| `spelling` | The same words spelt differently, or a difference of her romanization. It stays. |
| `notsame` | Not the same verse: her edition lacks ours. It stays. |
| `unsure` | Say why in `note`. |

Only `typo` rows change the corpus, through `../corrections.tsv` and `fetch-corpus.ts`, with the behaviour diff run. The rule for what is corrected is in ADR-030.
