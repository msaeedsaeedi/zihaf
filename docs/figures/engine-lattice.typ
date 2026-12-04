// SPDX-License-Identifier: GPL-2.0-only
// A two-word reading lattice (Chapter 6): the boundary after دل either stays
// plain (1) or carries the consonant into the next word (1′, R-CRW-030).
#import "../theme/diagrams.typ": *

#let v(pos, body, name, ..args) = node(pos, text(size: 6.6pt, weight: "semibold", body),
  shape: "circle", radius: 3.6mm, fill: white, stroke: 0.6pt + ink.transparentize(55%), name: name, ..args)
#let carried = (paint: plum, thickness: 0.7pt)
#let rd(u, w) = [#zurn(u)#h(5pt)#zwt(w)]

#fig(spacing: (26mm, 5mm),
  v((0, 1), [0], <a>),
  v((1, 0), [1], <b>),
  v((1, 2), [1′], <bc>, fill: plum.lighten(92%), stroke: 0.7pt + plum),
  v((2, 1), [2], <c>),
  node((1, -0.75), text(size: sub-size, fill: muted)[1: plain boundary]),
  node((1, 2.75), text(size: sub-size, fill: muted)[1′: consonant carried (#text(weight: "medium", fill: accentdark)[R-CRW-030])]),

  flow(<a>, <b>, rd("دِل", "="), label-side: left),
  flow(<b>, <c>, rd("اَب", "="), label-side: right),
  edge(<a>, <bc>, text(fill: plum, rd("دِ", "-")), marks: "-}>", stroke: carried, label-side: left),
  edge(<bc>, <c>, text(fill: plum, rd("لَب", "=")), marks: "-}>", stroke: carried, label-side: right),
)
