---
id: ADR-038
title: "The first baselines, and which budgets bind"
status: accepted
---

**Context.** Every numeric target in Chapter 4 is an estimate until an ADR fixes it after the first baseline. The baselines exist: the benchmark suite (WP-QA-02, 11 December 2026) and the browser checks (WP-QA-04, 13 December 2026). No ADR followed, so the document still called all the numbers estimates, while the build already fails over some of them. The current figures, from `docs/evidence/browser-performance.md` and `docs/evidence/benchmark.md` (both measured on 16 December 2026):

| Requirement | Budget | Measured | Met |
|---|---|---|---|
| QR-03 Keystroke to result, p95 | 50 ms | 191 ms | no |
| QR-04 One line, exact, median | 200 µs | 184 µs (improved profile) | yes |
| QR-05 First visit, repeat visit, median | 2,500 ms, 500 ms | 2,567 ms, 587 ms | no |
| QR-06 Engine, lexicon (brotli), fonts | 60 KB, 1.2 MB, 350 KB | 21 KB, 377 KB, 230 KB | yes |
| QR-15 Files deployed | 400 | 178 | yes |

**Decision.** No number changes.

- **Binding now: QR-06 and QR-15.** They are exact, the same on every machine, and met. The build fails over them.
- **Kept as targets, not met: QR-03 and QR-05.** The work to meet them is #144, #145 and #146. They are not loosened to fit what was measured.
- **Kept as a target, met: QR-04.** It depends on the machine, so it is measured and published. CI gates on work counters instead (ADR-015).
- **Not measured, so still estimates:** QR-01 on golden lines (#116) and the three rates of QR-16 together (WP-QA-09).
- A change to a binding budget, in either direction, needs an ADR.

**Consequences.** A reader can tell a limit from a hope. The size budgets leave room: the engine uses about a third of its budget and so does the lexicon. QR-04 is met with little to spare, on one development machine. This record does not say whether v1 may launch with QR-03 or QR-05 missed; that is for the launch checklist (WP-OPS-03).

**Approved.** By the maintainer, 17 December 2026.

**Rejected.** Making the timing budgets CI gates: shared runners vary too much (ADR-015), and the browser run does not slow the workers down. Lowering the size budgets to today's sizes: the vowelled forms and the repair index are still to come (WP-ENG-16, WP-ENG-13).
