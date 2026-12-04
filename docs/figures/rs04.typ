// SPDX-License-Identifier: GPL-2.0-only
// RS-04 (Chapter 9). The Worker only stores the report; an hourly job opens
// triage issues.
#import "../theme/diagrams.typ": *

#sequence(box-width: 21mm,
  ([Poet], [Site UI], [Worker], [Turnstile], [D1], [Triage repo]),
  (
    (0, 1, [“this is wrong”]),
    (1, 2, [form, consent, token]),
    (2, 3, [verify]),
    (from: 3, to: 2, label: [ok], kind: "reply"),
    (2, 4, [insert]),
    (from: 2, to: 1, label: [accepted], kind: "reply"),
    (from: 1, to: 0, label: [thanks], kind: "reply"),
    (from: 4, to: 5, label: [hourly job: new reports], kind: "main"),
  ),
)
