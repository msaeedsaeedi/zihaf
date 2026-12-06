# Metre catalogue

Zihaf's metres and feet: `metres.tsv` (152 metres) and `feet.tsv` (37 feet). The columns are defined in the architecture document, App. B, "Metre catalogue".

**Origin.** Exported from the legacy catalogue `Models/Meters.cs` (upstream commit `058fcd6`) by Sayed Zeeshan Asghar, under the GPL-2.0 (ADR-025; see `NOTICE`). Each metre keeps its position in legacy's search order (`legacy_index`) and the ID legacy reports (`legacy_id`), so the parity profile can reproduce legacy's order and grouping.

**Round trip.** The two files rebuild the legacy arrays exactly; the tests check this against a digest pinned from the legacy file (`LEGACY_DIGEST` in `packages/data/src/catalogue/legacy.ts`).

**Anomalies.** `anomalies.md` lists what is odd in the legacy arrays instead of fixing it (L-26). The eight entries that break a catalogue check carry a `waive` list and a `note`; the lint fails on any other finding and on a waiver that is no longer needed.

**Regenerating.** `bun packages/data/scripts/export-catalogue.ts [Meters.cs]` rewrites the three files. It is deterministic, and it stops unless the round trip holds and the lint finds no error. After the first reviewed edit the files are the source and the tool is kept only for reproducibility (§7).
