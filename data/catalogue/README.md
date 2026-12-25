# Metre catalogue

Zihaf's metres and feet: `metres.tsv` (155 entries: legacy's 152 and three more) and `feet.tsv` (37 feet). The columns are defined in the architecture document, App. B, "Metre catalogue".

**Origin.** Exported from the legacy catalogue `Models/Meters.cs` (upstream commit `058fcd6`) by Sayed Zeeshan Asghar, under the GPL-2.0 (ADR-025; see `NOTICE`). Each legacy metre keeps its position in legacy's search order (`legacy_index`) and the ID legacy reports (`legacy_id`), so the parity profile can reproduce legacy's order and grouping.

**Since the export (#207).** The files are the source, changed by pull request. What differs from legacy comes from published sources, mostly Pritchett and Khaliq's handbook (`docs/evidence/prosody-answers.md`, B1 to B4 and "The size in a metre's name"), and each changed pattern says so in its `note`:

- `frequency`: the handbook's metres are common, the rest rare.
- Three metres with no `legacy_index`: the handbook's #12, #13 and #31.
- `legacy_pattern`: legacy's own pattern, on the five entries whose pattern is corrected. The parity profile uses it.
- `legacy_name`: legacy's own name, on the two entries whose name said the wrong number of feet (#262). Their IDs changed with their names. Only the round trip uses it; both profiles show the corrected name.
- `superseded_by`: legacy has `muzare-musamman-akhrab` under two names. The improved profile, the metre list and the site use only the entry named here.

**Round trip.** The two files rebuild the legacy arrays exactly; the tests check this against a digest pinned from the legacy file (`LEGACY_DIGEST` in `packages/data/src/catalogue/legacy.ts`).

**Anomalies.** `anomalies.md` lists what is odd in the legacy arrays instead of fixing it (L-26). The six entries that break a catalogue check carry a `waive` list and a `note`; the lint fails on any other finding and on a waiver that is no longer needed.

**Regenerating.** `bun run --cwd tools/oracle migrate:catalogue OUT_DIR [Meters.cs]` writes the three files as first exported, to another directory: it refuses this one. It is deterministic, and it stops unless the round trip holds and the lint finds no error but the three wrong sizes in legacy's names (#262). The tool is kept only for reproducibility (§7). `anomalies.md` describes the legacy arrays, so it names the waivers of the first export.
