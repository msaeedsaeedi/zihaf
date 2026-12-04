// SPDX-License-Identifier: GPL-2.0-only
// Milestones (Chapter 15). Blue arrows are the critical path to the public
// launch at MS-4.
#import "../theme/diagrams.typ": *

#fig(spacing: (8mm, 10mm), node-width: 28mm,
  system((0, 0), [MS-1], sub: [oracle and data], name: <m1>),
  system((1, 0), [MS-2], sub: [exact parity], name: <m2>),
  system((2, 0), [MS-3], sub: [live taqti beta], name: <m3>),
  system((3, 0), [MS-4], sub: [islah, public launch], name: <m4>,
    stroke: 1.6pt + accent),
  comp((2.5, 1), [MS-5], sub: [coverage], name: <m5>),
  comp((3.5, 1), [MS-6], sub: [agents], name: <m6>),

  main-flow(<m1>, <m2>), main-flow(<m2>, <m3>), main-flow(<m3>, <m4>),
  flow(<m4>, <m5>), flow(<m4>, <m6>),
  soft(<m2>, (1, 1.75), (3.5, 1.75), <m6>, [static agent files can start after MS-2],
    label-pos: 1.5, label-side: center),
)
