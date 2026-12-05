---
id: ADR-008
title: "Learned licence costs; parity profile kept"
status: proposed
---

**Decision.** Rank readings by integer costs learned from metre-labelled verse; keep a zero-cost parity profile.

**Pending.** Accept when per-word accuracy (BM-ACC-03) beats legacy ordering and the expert reviews a sample.

**Amended 5 December 2026.** The learned costs cover all ranking: licence costs, reading priors and a metre prior from each metre's frequency class, optionally conditioned on word origin and position. Learning uses only lines that fit exactly, keeps islah edit costs fixed, puts a floor under every cost, and self-trains only on clear poems whose words are all in the lexicon ([§@sec-ranking]). Tiryaki's results motivate this [@R37]. The pending condition is unchanged.
