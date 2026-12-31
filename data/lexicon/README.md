# Lexicon

Zihaf's word list: one row per reading, one TSV file per initial letter (`u0627.tsv` is ا). The columns are defined in the architecture document, App. B, "Lexicon rows".

**Origin.** Converted from the Aruuz database dump (`DB/AruuzDB.sql`, upstream commit `058fcd6`) by Sayed Zeeshan Asghar, under the GPL-2.0 (ADR-025; see `NOTICE`). Each row's `id` names the legacy table it came from: `m:` mastertable, `p:` plurals, `v:` variations, `e:` exceptions, `n:` new.

**Regenerating.** `bun run --cwd tools/oracle migrate:lexicon [AruuzDB.sql]` rewrites the `u*.tsv` files and `migration/`. It is deterministic. After the first reviewed edit to these files the tool is kept only for reproducibility; changes are made here, by pull request (§7).

**Migration report.** `migration/report.md` gives the reconciled counts and the cleaning steps. `migration/held.tsv` lists the rows held out for review, `migration/changed-keys.tsv` the keys the normaliser changed, and `migration/parity-notes.tsv` the rows whose cleaning can change a parity-profile result.

**Held entries.** A plural or variation whose entry is held keeps its row, with an empty `parent`; its note names the held entry.

**Parity order.** Legacy reads homographs in table-ID order, which differs from `sense` order for 25 keys. The parity build sorts a key's base rows by the number in `id`. Legacy also adds variations only for the *first* base row of a key (`Scansion.cs:1754`); 219 variations here hang off a later homograph and are reached only by their own word.

**Artefact.** `bun run --cwd packages/data build` builds the lexicon artefact the engine reads (WP-ENG-02) into `packages/data/dist/`, which is not committed.

**Lint.** `bun run lint:data` checks every file against L-01–L-13 (App. B). L-12 only warns: it lists readings that no longer weigh as legacy weighed them (`--warnings` prints them). `migration/legacy-weights.tsv` holds legacy's weights; `tools/oracle/scripts/weights-parity.ts` writes it from the oracle (needs Docker). `migration/legacy-readings.tsv` holds the codes and IDs legacy gives each key looked up on its own; `tools/oracle/scripts/lexicon-parity.ts` writes it from the oracle, and the data tests compare it with the built lexicon (WP-ENG-02). `lint-baseline.tsv` lists the legacy rows that still break L-04, L-08 or L-09, waiting for a reviewed fix; the lint reports them without failing. When you fix a row, delete its baseline line: an entry that no longer fires is an error. New findings cannot be baselined without a reviewer's agreement (`--write-baseline`).

**New rows.** Rows added after the migration have `n:` IDs and cite their source in `note`. Legacy's dictionary does not have them, so only the improved profile reads them (R-LEX-001). They are base rows, or plurals with a parent that replace a 2015 plural row (ADR-049): such a row takes its base's origin, as other plurals do.

**Superseded rows.** `superseded.tsv` lists the 2015 rows that a published source contradicts, each with the `n:` row that replaces it (or none) and the page (ADR-049). The parity profile still reads them, as legacy did; the improved profile leaves them out. List a row only where an opened source contradicts it: a different weight alone may be another word. Lint L-13 checks the table.

**Review sheets.** `review/` holds drafts for a person to check before they become rows; see `review/README.md`.
