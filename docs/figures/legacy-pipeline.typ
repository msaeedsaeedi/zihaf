// SPDX-License-Identifier: GPL-2.0-only
// The legacy Aruuz pipeline (Chapter 3), as reverse-engineered.
#import "../theme/diagrams.typ": *

#fig(spacing: (8mm, 9mm), node-width: 30mm,
  comp((0, 0), [Word lookup], sub: [4 tables, then heuristics], name: <lk>),
  comp((1, 0), [Weight codes], sub: [#raw("assignCode"), run time], name: <wc>),
  comp((2, 0), [Line rules], sub: [izafat, ataf, wasl, al-], name: <lr>),
  comp((3, 0), [Reading tree], sub: [all combinations], name: <tr>),
  comp((3, 1), [Exact match], sub: [per metre, 4 variants], name: <ex>),
  comp((2, 1), [Fuzzy match], sub: [Levenshtein + threshold], name: <fz>),
  comp((1, 1), [Poem choice], sub: [most lines covered], name: <pm>),
  store((0, -1), [MySQL], sub: [one query per word], name: <db>),

  flow(<db>, <lk>),
  flow(<lk>, <wc>), flow(<wc>, <lr>), flow(<lr>, <tr>), flow(<tr>, <ex>),
  flow(<ex>, <fz>), flow(<fz>, <pm>),
)
