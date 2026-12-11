# Review sheets

Sheets for a person to fill in. They are not read by the engine, the tests or the lint. When a sheet is filled in, its verdicts are copied into the corpus file it reviews, and the sheet is removed in the same pull request.

## `broken.tsv`: the trusted broken set

**Status:** the maintainer looked through the sheet on 8 December 2026 and raised no problem, without marking verdicts. On 10 December the set was rebuilt after a corpus cleaning fix, so most rows are new and have not been looked at. The sheet is kept for the prosody expert's first batch (ADR-026, §11 "Expert workflow"); until then the `checked` column stays empty.

Every line of `../broken.tsv`, beside the development line it was made from. §7 asks for a person to check a sample; the 21 rows with `sample` = `yes` (every 30th) are that sample. The other rows are there for a deeper look and may be left blank.

Fill in `verdict` with one of:

| Verdict | Meaning |
|---|---|
| `broken` | The line is out of metre. It stays in the set. |
| `scans` | The line still scans (in the poem's metre or another). Benchmarks skip it. |
| `unsure` | Can't tell without a closer look; say why in `note`. It stays, unmarked. |

`note` is free text. Keep each cell on one line and don't use tabs. Any spreadsheet or text editor that keeps TSV as TSV will do.

The verdicts go into `../broken.tsv`'s `checked` column as `<verdict> (maintainer, <date>)`. A row marked `scans` stays in the file with that mark, so a rebuild (which keeps the column) does not bring it back unmarked; benchmarks skip it.

## `pritchett-text.tsv`: lines that differ from Pritchett's text

**Status:** written 11 December 2026 by `packages/data/scripts/check-pritchett-text.ts` (#119, ADR-030), after the first 17 corrections in `../corrections.tsv`. A reviewer filled in every verdict the same day: 2 `typo` (now rows of `../corrections.tsv`), 35 `variant`, 18 `spelling`, 8 `notsame`. Unlike other sheets it is kept, as the record of why the other 61 differences stay; it is not regenerated, since that would drop the verdicts. Its `ours` column shows the text before the 2 corrections.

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
