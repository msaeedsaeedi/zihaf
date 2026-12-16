# taqti.org spot check: protocol (prepared, not run)

**Status: not run.** Nothing here has been done on taqti.org. The maintainer must first read its terms (<https://taqti.org/terms>, updated 14 September 2026) and agree in writing in the pull request or issue that a hand check is allowed (C-07). If they do not agree, the check is not made and the survey keeps its "read, not run" status.

**What the terms say** (read 16 December 2026): the app may be used for "personal, non-commercial purposes"; that permission "does not extend to reverse engineering it". Users must not "hammer the app with automated requests". So: type each line by hand, once, at human speed; do not script, paste in bulk, open the developer tools, read its code or network traffic, or save its output outside the sheet. The free version needs no account. Pro features (AI explanations, rewrites) are not tested. A line is never sent to the Pro AI features.

**Method** (the same as [App. F, "Tool spot checks"](../appendices/f-evidence.md), `sec-ev-tools`):

- Test set: `r4-testset.json`, the 50 lines, in the order of `taqti-org-sheet.tsv`. Metres are scored at family level against the maintainer's expected family, which no expert has checked.
- One line per check, one run per line, in the free metre checker, on one device and one date, which are written at the top of the filled sheet with the app version (the Mac page showed 1.1.3 on 16 December 2026).
- Record for each line: the verdict (fits / not sure / no fit / error); the metre named; whether its family matches the expected one; whether it says it is unsure; whether it shows repair suggestions; notes. For non-verse lines the question is only whether it is accepted.
- The same table as the appendix: clean and tricky lines with the expected metre (of 25), Mir's Hindi metre (of 2), broken lines accepted (of 15), non-verse accepted (of 5), says when unsure.
- Report kinds of behaviour only. No ranking. Small differences are noise. Say that the tool changes without notice, and that its own claims (48 metres, an audit on 14,000+ lines, offline checking) are not tested by this.
- Do not quote the tool's output beyond what the table needs; the sheet stays in the repository only with the maintainer's agreement.

**After the run:** add taqti.org to the table and bullets in `docs/appendices/f-evidence.md`, update `docs/chapters/03-legacy-analysis.md` and the paper's "Online tools" paragraph, and change the status line above. Do these in one pull request.
