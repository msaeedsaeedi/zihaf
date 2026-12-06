// SPDX-License-Identifier: GPL-2.0-only
// Milestones (Chapter 15). Blue arrows are the critical path to the public
// launch at MS-4. MS-0 is the architecture baseline before engine code.
#import "../theme/diagrams.typ": *

#fig(spacing: (6mm, 10mm), node-width: 25mm,
  system((0, 0), [MS-0], sub: [baseline], name: <m0>),
  system((1, 0), [MS-1], sub: [oracle and data], name: <m1>),
  system((2, 0), [MS-2], sub: [exact parity], name: <m2>),
  system((3, 0), [MS-3], sub: [live taqti beta], name: <m3>),
  system((4, 0), [MS-4], sub: [islah, v1 launch], name: <m4>,
    stroke: 1.6pt + accent),
  comp((3.5, 1), [MS-5], sub: [coverage], name: <m5>),
  comp((4.5, 1), [MS-6], sub: [agents after v1], name: <m6>),

  main-flow(<m0>, <m1>), main-flow(<m1>, <m2>), main-flow(<m2>, <m3>), main-flow(<m3>, <m4>),
  flow(<m4>, <m5>), flow(<m4>, <m6>),
  comp((2.5, 1), [Paper], sub: [WP-RES-03, 04], name: <p>),
  soft(<m2>, <p>),
)
