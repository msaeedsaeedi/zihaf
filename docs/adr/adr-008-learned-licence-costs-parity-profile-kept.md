---
id: ADR-008
title: "Learned licence costs; parity profile kept"
status: proposed
---

**Decision.** Rank readings by integer costs learned from metre-labelled verse; keep a zero-cost parity profile.

**Pending.** Accept when per-word accuracy (BM-ACC-03) beats legacy ordering and the expert reviews a sample.

**Amended 5 December 2026.** The learned costs cover all ranking: licence costs, reading priors and a metre prior from each metre's frequency class, optionally conditioned on word origin and position. Learning uses only lines that fit exactly, keeps islah edit costs fixed, puts a floor under every cost, and self-trains only on clear poems whose words are all in the lexicon ([§@sec-ranking]). Tiryaki's results motivate this [@R37]. The pending condition is unchanged.

**Amended 11 December 2026.** The maintainer made the cross-poet costs the improved profile's default before the pending condition can be checked: word accuracy (BM-ACC-03) needs golden labels, and the expert's sample review needs the review sheets (#116). The costs are learned by self-training on the differential corpus, without Ghalib (WP-ENG-09, `docs/evidence/cost-learning.md`). On development data they rank Pritchett's metre first on slightly more Ghalib lines than floor costs do, with fewer ties. Floor costs stay available as configuration (`FLOOR_COSTS`) for the protocol's ablations. The status stays *proposed* until the condition is met.

**Amended 17 December 2026.** By ADR-036: no expert reviews a sample. What is left of the condition is that per-word accuracy (BM-ACC-03) beats legacy ordering, measured on golden lines copied from published scansions (#116). The status stays *proposed* until then.
