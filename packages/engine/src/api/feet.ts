// SPDX-License-Identifier: GPL-2.0-only
// R-MTR-060: a match's feet over its syllables (FR-TAQ-03). For a regular
// or rubai metre each foot covers as many syllables as its pattern has
// weights; the extra short of R-MTR-003 ends the foot before the caesura,
// and that of R-MTR-002 ends the last foot. Hindi and zamzama feet are
// left null: there a long may be two shorts (R-MTR-020), so a foot's
// length is not fixed by its pattern (#133).
import { type CatalogueFoot, type CatalogueMetre, patternFeet } from "../catalogue/artefact.ts";
import type { Foot, Variant, Weights } from "./result.ts";

export function alignFeet(
  metre: CatalogueMetre,
  feet: ReadonlyMap<string, CatalogueFoot>,
  variant: Variant,
  weights: Weights | null,
): Foot[] | null {
  if (weights === null || (metre.group !== "regular" && metre.group !== "rubai")) return null;
  const lengths = patternFeet(metre.pattern).map((p) => p.length);
  // The foot before the caesura: as many feet as there are marks before `+`.
  const plus = metre.pattern.indexOf("+");
  const caesura = plus < 0 ? -1 : (metre.pattern.slice(0, plus).match(/[/+]/g)?.length ?? 0);
  const add = (k: number): void => {
    lengths[k] = (lengths[k] ?? 0) + 1;
  };
  if ((variant === "caesuraShort" || variant === "both") && caesura >= 0) add(caesura);
  if (variant === "finalShort" || variant === "both") add(lengths.length - 1);
  // A path that does not fill the pattern exactly is not aligned rather
  // than misaligned; the tests hold that this never happens for a match.
  if (lengths.reduce((a, b) => a + b, 0) !== weights.length) return null;
  const out: Foot[] = [];
  let at = 0;
  metre.feet.forEach((id, k) => {
    const f = feet.get(id);
    const n = lengths[k] ?? 0;
    if (f) out.push({ id, nameUr: f.nameUr, nameEn: f.nameEn, first: at, last: at + n - 1 });
    at += n;
  });
  return out.length === metre.feet.length ? out : null;
}
