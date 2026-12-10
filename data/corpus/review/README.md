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
