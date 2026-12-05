// SPDX-License-Identifier: GPL-2.0-only
// RS-02 (Chapter 9). Only the edited line is rescanned; the poem-level choice
// reuses cached line results.
#import "../theme/diagrams.typ": *

#sequence(
  ([Poet], [Site UI], [Engine worker], [Line cache]),
  (
    (0, 1, [keystroke]),
    (1, 2, [scan poem (after a 30 ms pause)]),
    (2, 3, [look up each line]),
    (from: 3, to: 2, label: [hits for unchanged lines], kind: "reply"),
    (2, 2, [scan the edited line]),
    (2, 3, [store]),
    (from: 2, to: 1, label: [result; stale requests dropped], kind: "reply"),
    (from: 1, to: 0, label: [verdict, weights, feet], kind: "reply"),
  ),
)
