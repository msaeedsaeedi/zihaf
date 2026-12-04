// SPDX-License-Identifier: GPL-2.0-only
// Ghalib's first line scanned (Chapter 2): weights, the feet of ramal, and the
// words each weight comes from. Long syllables are tinted.
#import "../theme/diagrams.typ": *

#let weights = "=-===-===-===-=".clusters()
#let feet = ((0, 3, "fā'ilātun"), (4, 7, "fā'ilātun"), (8, 11, "fā'ilātun"), (12, 14, "fā'ilun"))
#let words = ((0, 1, "naqsh"), (2, 4, "faryādī"), (5, 5, "hai"), (6, 6, "kis"), (7, 7, "kī"),
  (8, 10, "shokhī-e"), (11, 13, "tahrīr"), (14, 14, "kā"))

#let row-label(s) = align(right + horizon, labelfont(5.6pt, fill: muted, s))
#let syl(w) = {
  let long = w == "="
  box(width: 100%, height: 6.4mm, radius: 2pt,
    fill: if long { accenttint } else { white },
    stroke: 0.6pt + if long { accent.transparentize(30%) } else { rule-c },
    align(center + horizon, text(font: mono, size: 8pt, fill: if long { accentdark } else { muted }, w)))
}
#let span-cells(spans, body) = spans.map(((s, e, t)) => grid.cell(x: s + 1, colspan: e - s + 1, body(t)))

#block(inset: (bottom: 2mm), width: 100%, align(center, {
  set text(font: sans, size: label-size, fill: ink, top-edge: "cap-height", bottom-edge: "baseline")
  grid(
    columns: (auto,) + (6.6mm,) * weights.len(),
    column-gutter: (3mm,) + (1.2mm,) * weights.len(),
    row-gutter: (2mm, 1.6mm, 1.6mm),
    // feet
    grid.cell(x: 0, y: 0, row-label[feet]),
    ..span-cells(feet, t => block(width: 100%, inset: (bottom: 3pt),
      stroke: (bottom: 1.2pt + accent), align(center, text(size: 6.8pt, weight: "medium", fill: accentdark, t)))),
    // weights
    grid.cell(x: 0, y: 1, row-label[weights]),
    ..weights.enumerate().map(((i, w)) => grid.cell(x: i + 1, y: 1, syl(w))),
    // words: a bracket under the weights each word contributes, then the word
    grid.cell(x: 0, y: 3, row-label[words]),
    ..span-cells(words, t => grid.cell(y: 2, box(width: 100% - 1mm, height: 1.6mm,
      stroke: (left: 0.6pt + faint, right: 0.6pt + faint, bottom: 0.6pt + faint)))),
    ..span-cells(words, t => grid.cell(y: 3, align(center, text(fill: body-c, t)))),
  )
}))
