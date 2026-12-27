// SPDX-License-Identifier: GPL-2.0-only
// RS-04 (Chapter 9). The Worker only stores the report; the maintainer reads
// and closes it in D1.
#import "../theme/diagrams.typ": *

#sequence(box-width: 21mm,
  ([Poet], [Site UI], [Worker], [Turnstile], [D1], [Maintainer]),
  (
    (0, 1, [“this is wrong”]),
    (1, 2, [form, consent, token]),
    (2, 3, [verify]),
    (from: 3, to: 2, label: [ok], kind: "reply"),
    (2, 4, [insert]),
    (from: 2, to: 1, label: [accepted], kind: "reply"),
    (from: 1, to: 0, label: [thanks], kind: "reply"),
    (from: 5, to: 4, label: [list, read, close], kind: "main"),
  ),
)
