# Review sheets

The prosody expert's review sheets (WP-QA-06, ADR-029, #116): one PDF per batch, sent by email or WhatsApp. Each opens with a page on the project and how to answer, then numbers its questions. Every question shows the item and the engine's candidate, with three answers: confirm, correct (with a line to write the right answer) or unsure, and a line for a note.

The sheets are Urdu in Nastaliq, with numbers in Naskh, since Nastaliq's ۱ reads as alif. They give only what an answer needs: no rule IDs, corpus names or lexicon details. A candidate is never a label until the expert confirms it (C-08).

## Batches

| Batch                   | Questions | Source                                                                                                                                                                                          |
| ----------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `words`                 | 81        | Answered 13 December 2026. The coverage rows added to the lexicon unreviewed, `n:1`–`n:96` (`data/lexicon/review/coverage.tsv`), one question per word, since no word's senses differ in weight |
| `broken`                | 21        | The sample of the broken set (`data/corpus/review/broken.tsv`, `sample` = `yes`): is the line really out of metre?                                                                              |
| `ghalib-1` … `ghalib-5` | 40 each   | Ghalib's development ghazals: the matla, and the metre most of the ghazal's lines fit as the candidate                                                                                          |

Still to build, under #116: the question sheet (`docs/evidence/expert-questions.md`, which needs an Urdu version first), golden candidates, the held-out ghazals (labelled without engine output, ADR-027), and the import of the other batches' answers into the data.

## Building

```sh
bun run --cwd tools/review sheets            # every batch
bun run --cwd tools/review sheets words      # one batch
```

This needs Chrome (`/usr/bin/google-chrome`, as `apps/web perf` does). It writes `build/<batch>.pdf` (not committed) and `batches/<batch>.tsv`, the batch's list: each question's code, the number the expert sees, the data row it is about (`ref`) and the candidate. Commit the list when the batch is sent, and do not rebuild it while answers are out: answers are read against it.

A page whose content does not fit fails the build. `REVIEW_DRAFT=1` prints it anyway, to see what overflows.

Chrome lays out the page and shapes the Nastaliq; pdf-lib then adds a form field on each answer box where Chrome measured it. The fonts are TrueType (`docs/fonts`, Liberation Sans for the one Latin name), so nothing is embedded as Type 3.

## Reading answers

```sh
bun run --cwd tools/review fields <batch> returned.pdf
```

prints the answers as TSV, each joined to the batch's list: `number`, `code`, `ref`, `candidate`, `choice`, `corrected`, `note`. A question left blank is not in the output; it is not a confirmation. A correction written without ticking an answer counts as a correction. A note with nothing ticked is kept with an empty `choice`, so the remark is not lost. Urdu digits in a correction are written as ASCII, as the data writes weights. A sheet read against the wrong batch's list is an error.

Answers on paper or in a message are typed into the same TSV by hand, by question number.

## Importing answers

An answered batch's TSV is committed as `response/<batch>.tsv`; its first line names the reviewer and the date. Returned PDFs stay out of git.

```sh
bun run --cwd tools/review import:words
```

marks each confirmed row in `data/lexicon` as checked, with the reviewer and date. A corrected row is edited by hand, since a weight does not say how the letters split: the command still marks the confirmed rows, then lists the corrections to do and fails until none are left. Unsure and unanswered rows stay unreviewed. Running it again changes nothing.
