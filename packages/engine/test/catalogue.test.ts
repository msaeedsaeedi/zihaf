// SPDX-License-Identifier: GPL-2.0-only
// WP-ENG-05: the catalogue artefact decoder and the parity expansion. The
// agreement with the oracle on real metres is in
// packages/data/test/matcher-parity.test.ts; these tests pin the pieces.

import { describe, expect, test } from "bun:test";
import * as fc from "fast-check";
import {
  CATALOGUE_FORMAT,
  type CatalogueMetre,
  comparePaths,
  decodeCatalogue,
  improvedCatalogue,
  improvedOrder,
  patternFeet,
  patternTokens,
  matchImproved,
  PROVISIONAL_METRE_COSTS,
  parityCatalogue,
  PLAIN,
  scanParity,
  searchRank,
  VOWEL_CARRIED,
} from "../src/internal.ts";
import { lattice } from "./arbitraries.ts";
import { allPaths, referenceScan } from "./reference.ts";

// A test metre's feet are named by their patterns, so any pattern has them.
const metre = (over: Partial<CatalogueMetre> = {}): CatalogueMetre => {
  const pattern = over.pattern ?? "==/-=";
  return {
    id: "m",
    legacyIndex: 0,
    group: "regular",
    nameUr: "بحر",
    nameEn: "Bahr",
    family: over.id ?? "m",
    frequency: "common",
    usage: 1,
    pattern,
    legacyPattern: null,
    supersededBy: null,
    variants: ["final_short"],
    feet: patternFeet(pattern),
    ...over,
  };
};
const feetOf = (metres: unknown[]) =>
  [
    ...new Set(
      metres
        .flatMap((m) => (m as Partial<CatalogueMetre>).feet ?? [])
        // Only real feet, so a bad metre pattern is reported as the metre's.
        .filter((f) => typeof f === "string" && /^(?:\(=\)|[=-])+$/.test(f)),
    ),
  ].map((p) => ({ id: p, nameUr: `ر${p.length}`, nameEn: `foot ${p}`, pattern: p }));
const artefact = (...metres: unknown[]): unknown => ({
  format: CATALOGUE_FORMAT,
  feet: feetOf(metres),
  metres,
});

describe("WP-ENG-05: decodeCatalogue rejects malformed artefacts", () => {
  const err = (json: unknown): string => {
    try {
      decodeCatalogue(json);
      return "accepted";
    } catch (e) {
      return (e as Error).message;
    }
  };

  test("a valid artefact is accepted unchanged", () => {
    const m = metre();
    expect(decodeCatalogue(artefact(m))).toEqual({ format: 4, feet: feetOf([m]), metres: [m] });
    expect(err(artefact(metre({ group: "hindi", pattern: "=(=)/=(=)/=", usage: null })))).toBe(
      "accepted",
    );
    expect(err(artefact(metre({ group: "zamzama", pattern: "(=)=/(=)", usage: null })))).toBe(
      "accepted",
    );
  });

  test("the artefact itself", () => {
    expect(err(null)).toBe("catalogue: artefact: expected an object");
    expect(err([])).toBe("catalogue: artefact: expected an object");
    expect(err({ format: 1, feet: [], metres: [metre()] })).toBe(
      "catalogue: artefact: format 1, expected 4",
    );
    expect(err({ format: 4, feet: [], metres: [] })).toBe(
      "catalogue: artefact: expected a list of metres",
    );
    expect(err({ format: 4 })).toBe("catalogue: artefact: expected a list of metres");
    expect(err({ format: 4, metres: [metre()] })).toBe(
      "catalogue: artefact: expected a list of feet",
    );
  });

  test("R-POEM-010: a family is named by its first metre", () => {
    const a = metre({ id: "a" });
    const b = metre({ id: "b", legacyIndex: 1, family: "a" });
    expect(err(artefact(a, b))).toBe("accepted");
    expect(err(artefact(metre({ family: "none" })))).toBe(
      "catalogue: metre 0 family: none is not the first metre of a family",
    );
    // The metre that names the family comes before its others.
    expect(err(artefact(b, a))).toBe(
      "catalogue: metre 0 family: a is not the first metre of a family",
    );
    // c names b, which is itself in a's family.
    expect(err(artefact(a, b, metre({ id: "c", legacyIndex: 2, family: "b" })))).toBe(
      "catalogue: metre 2 family: b is not the first metre of a family",
    );
    expect(err(artefact({ ...a, family: undefined }))).toContain("metre 0 family: expected");
  });

  test("fields of a metre", () => {
    expect(err(artefact(7))).toBe("catalogue: metre 0: expected an object");
    expect(err(artefact(metre({ legacyIndex: -1 })))).toBe(
      "catalogue: metre 0 legacyIndex: expected a whole number from 0, or null",
    );
    expect(err(artefact(metre({ legacyIndex: 1.5 })))).toContain("legacyIndex");
    expect(err(artefact(metre({ usage: 2 })))).toBe(
      "catalogue: metre 0 usage: expected 0, 1 or null",
    );
    expect(err(artefact(metre({ group: "free" as "regular" })))).toBe(
      'catalogue: metre 0 group: "free" is not one of regular, rubai, hindi, zamzama',
    );
    expect(err(artefact(metre({ frequency: "often" as "common" })))).toContain("frequency");
    expect(err(artefact(metre({ variants: ["extra" as "final_short"] })))).toBe(
      'catalogue: metre 0 variants[0]: "extra" is not one of final_short, caesura_short',
    );
    expect(err(artefact(metre({ id: "" })))).toBe(
      "catalogue: metre 0 id: expected a non-empty string without surrounding space",
    );
    expect(err(artefact(metre({ nameUr: undefined as unknown as string })))).toContain("nameUr");
  });

  test("patterns", () => {
    const bad = (group: CatalogueMetre["group"], pattern: string): string =>
      err(artefact(metre({ group, pattern })));
    expect(bad("regular", "==x")).toBe(
      'catalogue: metre 0 pattern: "==x" is not a regular pattern',
    );
    expect(bad("regular", "=(=)/=")).toContain("is not a regular pattern");
    expect(bad("regular", "/==")).toContain("is not a regular pattern");
    expect(bad("regular", "==/")).toContain("is not a regular pattern");
    expect(bad("regular", "==//=")).toContain("is not a regular pattern");
    expect(bad("rubai", "==+")).toContain("is not a rubai pattern");
    expect(bad("regular", "=+=+=")).toBe("catalogue: metre 0 pattern: more than one caesura");
    expect(bad("hindi", "=(=")).toContain("is not a hindi pattern");
    expect(bad("hindi", "=+=")).toContain("is not a hindi pattern");
    expect(bad("regular", "=-+=-")).toBe("accepted");
  });

  test("variants must fit the pattern, once each", () => {
    expect(err(artefact(metre({ pattern: "==/-=", variants: ["caesura_short"] })))).toBe(
      "catalogue: metre 0 variants: caesura_short without a caesura",
    );
    expect(err(artefact(metre({ pattern: "==+-=", variants: ["caesura_short"] })))).toBe(
      "accepted",
    );
    expect(err(artefact(metre({ variants: ["final_short", "final_short"] })))).toBe(
      "catalogue: metre 0 variants: final_short repeats",
    );
  });

  test("text fields without surrounding space", () => {
    expect(err(artefact(metre({ id: " m" })))).toBe(
      "catalogue: metre 0 id: expected a non-empty string without surrounding space",
    );
    expect(err(artefact(metre({ nameEn: "  " })))).toContain("nameEn");
  });

  test("repeated ids and legacy indices", () => {
    expect(err(artefact(metre(), metre({ legacyIndex: 1 })))).toBe(
      "catalogue: metre 1: id m repeats metre 0",
    );
    expect(err(artefact(metre(), metre({ id: "n" })))).toBe(
      "catalogue: metre 1: legacyIndex 0 repeats",
    );
  });
});

describe("R-MTR-001 R-MTR-002 R-MTR-003 R-MTR-004: parity forms", () => {
  // Legacy's four forms (codeTree.cs:269–272): meter without "+", meter2 =
  // without "+" plus "-", meter3 = "+" as "-" plus "-", meter4 = "+" as "-".
  test("a metre without a caesura has two forms", () => {
    const cat = parityCatalogue(decodeCatalogue(artefact(metre({ pattern: "==/-=" }))) as never);
    expect(cat.patterns.map((p) => p.tokens.join(""))).toEqual(["==-=", "==-=S"]);
    expect(cat.forms.map((f) => f.form)).toEqual(["as-written", "final-short"]);
    expect(cat.patterns.every((p) => p.caesuras.length === 0)).toBe(true);
    expect(cat.patterns.every((p) => p.legacyCaesuras?.length === 0)).toBe(true);
  });

  test("a metre with a caesura has four forms and the last-word patterns", () => {
    const cat = parityCatalogue(
      decodeCatalogue(artefact(metre({ pattern: "=-/=+=-/=" }))) as never,
    );
    const by = (form: string) =>
      cat.patterns.filter((_, i) => cat.forms[i]?.form === form).map((p) => p.tokens.join(""));
    expect(by("as-written")).toEqual(["=-==-="]);
    expect(by("final-short")).toEqual(["=-==-=S"]);
    expect(by("caesura-short")).toEqual(["=-=-=-="]);
    expect(by("both")).toEqual(["=-=-=-=S"]);
    // final-short =-==-=- against caesura-short =-=-=-=: positions 3 to 6
    // differ, so from each possible start of the last word they become X.
    expect(by("final-short-flexible")).toEqual([
      "=-=XXXX",
      "=-=XXXX",
      "=-=XXXX",
      "=-=XXXX",
      "=-==XXX",
      "=-==-XX",
      "=-==-=X",
    ]);
    const flexible = cat.patterns.filter((_, i) => cat.forms[i]?.form === "final-short-flexible");
    expect(flexible.map((p) => p.caesuras)).toEqual([[], [1], [2], [3], [4], [5], [6]]);
    // Every form carries legacy's caesura after three syllables (R-MTR-010).
    expect(new Set(cat.patterns.map((p) => JSON.stringify(p.legacyCaesuras)))).toEqual(
      new Set(["[3]"]),
    );
  });

  test("in parity, Hindi and zamzama metres go to legacy's machines, not to pattern forms", () => {
    const cat = parityCatalogue(
      decodeCatalogue(
        artefact(
          metre(),
          metre({ id: "h", legacyIndex: 1, group: "hindi", pattern: "=(=)/=", usage: null }),
        ),
      ) as never,
    );
    expect(cat.forms.every((f) => cat.metres[f.metre]?.id === "m")).toBe(true);
    expect(cat.metres.map((m) => m.id)).toEqual(["m", "h"]);
  });
});

describe("#207: entries that differ from legacy's", () => {
  const h = { group: "hindi", usage: null } as const;
  const ms = [
    metre({ id: "old", pattern: "==/-=", supersededBy: "now", family: "now" }),
    metre({ id: "now", legacyIndex: 1, pattern: "==/-=" }),
    metre({
      id: "cut",
      legacyIndex: 2,
      pattern: "==+--=",
      legacyPattern: "==/--=",
      variants: ["final_short", "caesura_short"],
    }),
    metre({ id: "new", legacyIndex: null, usage: null, pattern: "=-=/=" }),
    metre({ ...h, id: "end", legacyIndex: 3, pattern: "=(=)/==", legacyPattern: "=(=)/=(=)" }),
  ];
  const cat = decodeCatalogue(artefact(...ms));

  test("R-MTR-040: parity has legacy's entries and patterns, improved the current ones", () => {
    const parity = parityCatalogue(cat);
    expect(parity.metres.map((m) => [m.id, m.pattern])).toEqual([
      ["old", "==/-="],
      ["now", "==/-="],
      ["cut", "==/--="],
      ["end", "=(=)/=(=)"],
    ]);
    expect(parity.forms.some((f) => f.form === "caesura-short")).toBe(false);
    const improved = improvedCatalogue(cat);
    expect(improved.metres.map((m) => [m.id, m.pattern])).toEqual([
      ["now", "==/-="],
      ["cut", "==+--="],
      ["new", "=-=/="],
      ["end", "=(=)/=="],
    ]);
    expect(improved.forms.some((f) => f.form === "caesura-short")).toBe(true);
  });

  test("R-MTR-050: parity's class is legacy's usage flag, not the catalogue's", () => {
    const parity = parityCatalogue(
      decodeCatalogue(
        artefact(
          metre({ id: "used", frequency: "rare", usage: 1 }),
          metre({ id: "unused", legacyIndex: 1, frequency: "common", usage: 0 }),
          metre({ ...h, id: "z", legacyIndex: 2, frequency: "rare", pattern: "=(=)/=" }),
        ),
      ),
    );
    expect(parity.metres.map((m) => [m.id, m.frequency])).toEqual([
      ["used", "common"],
      ["unused", "rare"],
      ["z", "common"],
    ]);
  });

  test("decodeCatalogue rejects a broken link or a pattern with no legacy entry", () => {
    const err = (...bad: unknown[]): string => {
      try {
        decodeCatalogue(artefact(...bad));
        return "accepted";
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(err(...ms)).toBe("accepted");
    expect(err(metre({ supersededBy: "none" }))).toBe(
      "catalogue: metre 0 supersededBy: none is not a current metre",
    );
    expect(err(metre({ supersededBy: "m" }))).toBe(
      "catalogue: metre 0 supersededBy: m is not a current metre",
    );
    expect(err(metre({ supersededBy: "b" }), metre({ id: "b", legacyIndex: 1 }))).toBe(
      "catalogue: metre 0 family: m is not the family of b",
    );
    expect(err({ ...metre(), supersededBy: undefined })).toContain("supersededBy: expected");
    expect(err(metre({ legacyPattern: "=x" }))).toBe(
      'catalogue: metre 0 legacyPattern: "=x" is not a regular pattern',
    );
    // R-MTR-060: parity names legacy's feet, so each must be in the artefact.
    expect(err(metre({ legacyPattern: "-----" }))).toBe(
      "catalogue: metre 0 legacyPattern: no foot is -----",
    );
    expect(err(metre({ legacyIndex: null, usage: null, legacyPattern: "==" }))).toBe(
      "catalogue: metre 0 legacyPattern: on a metre legacy lacks",
    );
    expect(err(metre({ legacyIndex: null }))).toBe(
      "catalogue: metre 0 usage: on a metre legacy lacks",
    );
    expect(
      err(
        metre({ id: "a" }),
        metre({ id: "b", legacyIndex: null, usage: null, supersededBy: "a", family: "a" }),
      ),
    ).toBe("catalogue: metre 1 supersededBy: on a metre legacy lacks");
    // Two metres legacy lacks share no index.
    expect(
      err(
        metre({ id: "a", legacyIndex: null, usage: null }),
        metre({ id: "b", legacyIndex: null, usage: null }),
      ),
    ).toBe("accepted");
  });

  test("R-MTR-050: improved searches common metres first, then by group and legacy's order", () => {
    const of = (id: string, over: Partial<CatalogueMetre>) => metre({ id, family: id, ...over });
    const order = improvedOrder(
      decodeCatalogue(
        artefact(
          of("rare", { legacyIndex: 0, frequency: "rare" }),
          of("rubai", { legacyIndex: 5, group: "rubai", usage: null }),
          of("added", { legacyIndex: null, usage: null }),
          of("unused", { legacyIndex: 4, usage: 0 }),
          of("used", { legacyIndex: 6 }),
          of("gone", { legacyIndex: 1, supersededBy: "used", family: "used" }),
        ),
      ),
    );
    // Legacy's usage flag no longer counts; its frequency class does.
    expect(order.map((m) => m.id)).toEqual(["unused", "used", "added", "rubai", "rare"]);
  });
});

describe("R-MTR-050: legacy's search order", () => {
  test("used regular metres, then unused, then rubai, then Hindi and zamzama", () => {
    const ms = [
      metre({ id: "rubai", legacyIndex: 1, group: "rubai", usage: null }),
      metre({ id: "unused", legacyIndex: 2, usage: 0 }),
      metre({ id: "used-late", legacyIndex: 3, usage: 1 }),
      metre({ id: "hindi", legacyIndex: 0, group: "hindi", pattern: "=(=)", usage: null }),
      metre({ id: "used", legacyIndex: 4, usage: 1, pattern: "==" }),
    ];
    const order = [...ms].sort((a, b) => searchRank(a) - searchRank(b)).map((m) => m.id);
    expect(order).toEqual(["used-late", "used", "unused", "rubai", "hindi"]);
    const cat = parityCatalogue(decodeCatalogue(artefact(...ms)) as never);
    // A line that fits two metres lists them in that order.
    const line = [{ word: "دل", length: 2, ids: [1], readings: [{ code: "==-=", rules: [] }] }];
    expect(scanParity(cat, line).map((m) => m.id)).toEqual(["used-late", "unused", "rubai"]);
  });
});

describe("R-MTR-001: in parity an empty first reading never matches", () => {
  test("the path through the empty reading is dropped, the others stay", () => {
    const cat = parityCatalogue(decodeCatalogue(artefact(metre({ pattern: "==" }))) as never);
    const word = (codes: string[]) => ({
      word: "دل",
      length: 2,
      ids: [1],
      readings: codes.map((code) => ({ code, rules: [] })),
    });
    expect(scanParity(cat, [word(["", "="]), word(["="])]).map((m) => m.id)).toEqual(["m"]);
    expect(scanParity(cat, [word([""]), word(["=="])])).toEqual([]);
    // An empty reading later in the line is fine.
    expect(scanParity(cat, [word(["=="]), word([""])]).map((m) => m.id)).toEqual(["m"]);
    expect(PLAIN).toBe(0);
  });
});

describe("R-MTR-002 R-MTR-003 R-MTR-004: improved forms follow the catalogue's variants", () => {
  const forms = (
    m: CatalogueMetre,
    costs = { finalShort: 2, finalShortOpen: 5, caesuraShort: 3, hindiSplit: 4 },
  ) => {
    const cat = improvedCatalogue(decodeCatalogue(artefact(m)) as never, costs);
    return cat.patterns.map((p, i) => ({
      form: cat.forms[i]?.form,
      tokens: p.tokens.join(""),
      caesuras: p.caesuras,
      cost: p.cost,
      ...(p.splitCost === undefined ? {} : { splitCost: p.splitCost }),
    }));
  };

  test("no variants: only the pattern as written", () => {
    expect(forms(metre({ pattern: "-===/-===", variants: [] }))).toEqual([
      { form: "as-written", tokens: "-===-===", caesuras: [], cost: 0 },
    ]);
  });

  test("final short: one more form at its licence cost", () => {
    expect(forms(metre({ pattern: "==/-=", variants: ["final_short"] }))).toEqual([
      { form: "as-written", tokens: "==-=", caesuras: [], cost: 0 },
      { form: "final-short", tokens: "==-=-", caesuras: [], cost: 2 },
    ]);
  });

  test("caesura: the extra short ends the first half-line, the caesura after it", () => {
    expect(
      forms(metre({ pattern: "=-/=+=-/=", variants: ["final_short", "caesura_short"] })),
    ).toEqual([
      { form: "as-written", tokens: "=-==-=", caesuras: [3], cost: 0 },
      { form: "final-short", tokens: "=-==-=-", caesuras: [3], cost: 2 },
      { form: "caesura-short", tokens: "=-=-=-=", caesuras: [4], cost: 3 },
      { form: "both", tokens: "=-=-=-=-", caesuras: [4], cost: 5 },
    ]);
    // caesura_short alone gives no final short, and no "both".
    expect(
      forms(metre({ pattern: "=-/=+=-/=", variants: ["caesura_short"] })).map((f) => f.form),
    ).toEqual(["as-written", "caesura-short"]);
    // A caesura metre without caesura_short keeps only the plain caesura.
    expect(
      forms(metre({ pattern: "=-/=+=-/=", variants: ["final_short"] })).map((f) => f.form),
    ).toEqual(["as-written", "final-short"]);
  });

  test("R-MTR-020: a Hindi or zamzama (=) is a substitutable long, each split at its cost", () => {
    const hindi = { group: "hindi" as const, usage: null };
    expect(forms(metre({ ...hindi, pattern: "=(=)/=(=)/=", variants: ["final_short"] }))).toEqual([
      { form: "as-written", tokens: "=L=L=", caesuras: [], cost: 0, splitCost: 4 },
      { form: "final-short", tokens: "=L=L=-", caesuras: [], cost: 2, splitCost: 4 },
    ]);
    expect(
      forms(metre({ group: "zamzama", usage: null, pattern: "(=)=/(=)", variants: [] })),
    ).toEqual([{ form: "as-written", tokens: "L=L", caesuras: [], cost: 0, splitCost: 4 }]);
    // L is written only as (=), and never with a caesura. The artefact decoder
    // refuses both too; patternTokens does not rely on it.
    expect(() => patternTokens("=L/=")).toThrow("pattern =L/=: L");
    expect(() => patternTokens("=(=)+=(=)")).toThrow("a caesura with substitutable longs");
    expect(patternTokens("=(=)/=").tokens).toEqual(["=", "L", "="]);
    // A regular metre has no substitutable long, so no split cost.
    expect(forms(metre({ pattern: "==", variants: [] }))[0]).not.toHaveProperty("splitCost");
  });

  test("the provisional costs are 1 each", () => {
    expect(PROVISIONAL_METRE_COSTS).toEqual({
      finalShort: 1,
      finalShortOpen: 1,
      caesuraShort: 1,
      hindiSplit: 1,
    });
  });
});

describe("R-MTR-010 R-RNK-050: improved matches, cheapest form first", () => {
  const edge = (w: string, cost = 0, to: 0 | 1 | 2 = PLAIN, from: 0 | 1 | 2 = PLAIN) => ({
    from,
    to,
    weights: Array.from(w) as ("=" | "-" | "x")[],
    cost,
  });

  test("R-MTR-002: an open vowel as the extra short costs more, on the last word and in that form only", () => {
    const cat = improvedCatalogue(
      decodeCatalogue(
        artefact(
          metre({ id: "long", legacyIndex: 0, pattern: "==-", variants: [] }),
          metre({ id: "short", legacyIndex: 1, pattern: "==", variants: ["final_short"] }),
        ),
      ) as never,
      { finalShort: 2, finalShortOpen: 5, caesuraShort: 3, hindiSplit: 4 },
    );
    const costs = (...col: ReturnType<typeof edge>[]) =>
      Object.fromEntries(
        matchImproved(cat, [[edge("=")], col]).map((m) => [m.metre.id, [m.cost, m.path]]),
      );
    const open = { ...edge("=x"), openFinal: true };
    expect(costs(edge("=x"))).toEqual({ long: [0, [0, 0]], short: [2, [0, 0]] });
    expect(costs(open)).toEqual({ long: [0, [0, 0]], short: [7, [0, 0]] });
    // A dearer reading that ends in a consonant is then the cheaper way to end.
    expect(costs(open, edge("=-", 3))).toEqual({ long: [0, [0, 0]], short: [5, [0, 1]] });
  });

  test("a line fitting a metre as written and another with a licence lists the free one first", () => {
    const cat = improvedCatalogue(
      decodeCatalogue(
        artefact(
          metre({ id: "long", legacyIndex: 0, pattern: "==-", variants: [] }),
          metre({ id: "short", legacyIndex: 1, pattern: "==", variants: ["final_short"] }),
        ),
      ) as never,
    );
    const got = matchImproved(cat, [[edge("==-")]]);
    expect(got.map((m) => [m.metre.id, m.form, m.cost])).toEqual([
      ["long", "as-written", 0],
      ["short", "final-short", 1],
    ]);
  });

  test("R-MTR-020: a split long costs licence.hindi_split; the metre without splits comes first", () => {
    const cat = improvedCatalogue(
      decodeCatalogue(
        artefact(
          metre({ id: "h", legacyIndex: 1, group: "hindi", usage: null, pattern: "=(=)/=(=)/=" }),
          metre({ id: "r", legacyIndex: 2, pattern: "=--=--=", variants: [] }),
        ),
      ) as never,
    );
    // =--=--= is the regular metre as written, and the Hindi one with two splits.
    expect(matchImproved(cat, [[edge("=--=--=")]]).map((m) => [m.metre.id, m.cost])).toEqual([
      ["r", 0],
      ["h", 2],
    ]);
    // One split costs 1; a lone short is no split, and fits nothing.
    expect(matchImproved(cat, [[edge("=--===")]]).map((m) => [m.metre.id, m.cost])).toEqual([
      ["h", 1],
    ]);
    expect(matchImproved(cat, [[edge("=-===")]])).toEqual([]);
    // Of two readings, the one with fewer splits is the path.
    expect(matchImproved(cat, [[edge("=--==="), edge("=====")]]).map((m) => m.path)).toEqual([[1]]);
    // The last long is no (=), so it never splits.
    expect(matchImproved(cat, [[edge("====--")]])).toEqual([]);
  });

  test("x fills the extra final short in the improved profile", () => {
    const cat = improvedCatalogue(decodeCatalogue(artefact(metre({ pattern: "==" }))) as never);
    expect(matchImproved(cat, [[edge("==x")]]).map((m) => m.form)).toEqual(["final-short"]);
  });

  test("a metre without the final-short variant does not take one", () => {
    const cat = improvedCatalogue(
      decodeCatalogue(artefact(metre({ pattern: "==", variants: [] }))) as never,
    );
    expect(matchImproved(cat, [[edge("==-")]])).toEqual([]);
  });

  test("a carried boundary at the caesura blocks the metre; a plain one does not", () => {
    const cat = improvedCatalogue(
      decodeCatalogue(artefact(metre({ pattern: "==+==", variants: [] }))) as never,
    );
    expect(matchImproved(cat, [[edge("==")], [edge("==")]])).toHaveLength(1);
    expect(
      matchImproved(cat, [[edge("==", 0, VOWEL_CARRIED)], [edge("==", 0, PLAIN, VOWEL_CARRIED)]]),
    ).toEqual([]);
    expect(matchImproved(cat, [[edge("=")], [edge("===")]])).toEqual([]);
  });

  test("the cheapest path within a metre is chosen, and its cost reported", () => {
    const cat = improvedCatalogue(decodeCatalogue(artefact(metre({ pattern: "==" }))) as never);
    const got = matchImproved(cat, [[edge("=", 2), edge("x", 1)], [edge("=")]]);
    expect(got.map((m) => [m.form, m.cost, m.path])).toEqual([["as-written", 1, [1, 0]]]);
  });
});

describe("ADR-007 R-MTR-010 R-RNK-050: matchImproved agrees with the reference matcher", () => {
  // Random catalogues, some metres taken from a path of the lattice so that
  // matches occur; lattices with carries, empty readings and path costs.
  const metreFrom = (weights: readonly string[], seed: number, i: number): CatalogueMetre => {
    const ts = weights.map((w, k) => (w === "x" ? ((seed >> k) & 1 ? "=" : "-") : w));
    // Sometimes drop the last syllable, so the final-short form is what fits.
    if (seed % 3 === 0 && ts.length > 2 && ts.at(-1) === "-") ts.pop();
    // Some are Hindi metres: two shorts, and some longs, folded into (=)
    // (R-MTR-020); no caesura.
    if (seed % 4 === 1) {
      let pattern = "";
      for (let k = 0; k < ts.length; k++) {
        if (ts[k] === "-" && ts[k + 1] === "-") {
          pattern += "(=)";
          k++;
        } else if (ts[k] === "=" && (seed >> k) & 1) pattern += "(=)";
        else pattern += ts[k];
      }
      const variants = seed % 5 === 0 ? [] : (["final_short"] as const);
      return metre({
        id: `m${i}`,
        legacyIndex: i,
        group: "hindi",
        usage: null,
        pattern,
        variants: [...variants],
      });
    }
    const c = ts.length > 2 && seed % 2 === 0 ? 1 + (seed % (ts.length - 1)) : undefined;
    const pattern =
      c === undefined ? ts.join("") : `${ts.slice(0, c).join("")}+${ts.slice(c).join("")}`;
    const variants: ("final_short" | "caesura_short")[] = [];
    if (seed % 5 !== 0) variants.push("final_short");
    if (c !== undefined && seed % 7 !== 0) variants.push("caesura_short");
    return metre({ id: `m${i}`, legacyIndex: i, usage: seed % 4 === 0 ? 0 : 1, pattern, variants });
  };
  const scanCaseImproved = fc
    .tuple(lattice, fc.array(fc.nat(10_000), { minLength: 1, maxLength: 5 }))
    .map(([lat, seeds]) => {
      const ps = allPaths(lat).filter((p) => p.weights.length > 0);
      const metres = seeds.flatMap((s, i) => {
        const p = ps[s % Math.max(1, ps.length)];
        return p ? [metreFrom(p.weights, s, i)] : [];
      });
      return { lattice: lat, metres };
    })
    .filter(({ metres }) => metres.length > 0);

  test("10,000 random lattices: same metres, forms, costs and paths", async () => {
    let matched = 0;
    let hindi = 0;
    await fc.assert(
      fc.property(scanCaseImproved, ({ lattice: lat, metres }) => {
        const cat = improvedCatalogue(decodeCatalogue(artefact(...metres)) as never, {
          finalShort: 2,
          finalShortOpen: 5,
          caesuraShort: 3,
          hindiSplit: 4,
        });
        const best = new Map<number, { cost: number; path: readonly number[]; pattern: number }>();
        for (const m of referenceScan(lat, cat.patterns)) {
          const f = cat.forms[m.pattern];
          if (!f) continue;
          const prev = best.get(f.metre);
          if (!prev || comparePaths(m.cost, m.path, prev.cost, prev.path) < 0)
            best.set(f.metre, { cost: m.cost, path: m.path, pattern: m.pattern });
        }
        const want = [...best.entries()]
          .sort(([a, x], [b, y]) => x.cost - y.cost || a - b)
          .map(([i, b]) =>
            JSON.stringify([cat.metres[i]?.id, cat.forms[b.pattern]?.form, b.cost, b.path]),
          );
        const got = matchImproved(cat, lat).map((m) =>
          JSON.stringify([m.metre.id, m.form, m.cost, m.path]),
        );
        expect(got).toEqual(want);
        if (want.length > 0) matched++;
        if (got.some((g) => cat.metres.find((m) => g.startsWith(`["${m.id}"`))?.group === "hindi"))
          hindi++;
      }),
      { numRuns: 10_000, seed: 29 },
    );
    expect(matched).toBeGreaterThan(2_000);
    expect(hindi).toBeGreaterThan(500);
  });
});

describe("R-MTR-060: the catalogue's feet", () => {
  const err = (json: unknown): string => {
    try {
      decodeCatalogue(json);
      return "accepted";
    } catch (e) {
      return (e as Error).message;
    }
  };
  const foot = (id: string, pattern: string) => ({ id, nameUr: "رکن", nameEn: id, pattern });

  test("a metre's feet must exist and spell its pattern", () => {
    const m = metre({ pattern: "==/-=", feet: ["a", "b"] });
    const feet = [foot("a", "=="), foot("b", "-=")];
    expect(err({ format: CATALOGUE_FORMAT, feet, metres: [m] })).toBe("accepted");
    expect(err({ format: CATALOGUE_FORMAT, feet: [feet[0]], metres: [m] })).toBe(
      "catalogue: metre 0 feet: no foot b",
    );
    expect(
      err({ format: CATALOGUE_FORMAT, feet: [foot("a", "=="), foot("b", "=-")], metres: [m] }),
    ).toBe("catalogue: metre 0 feet: a|b do not spell ==/-=");
    expect(
      err({ format: CATALOGUE_FORMAT, feet, metres: [metre({ pattern: "==/-=", feet: ["a"] })] }),
    ).toBe("catalogue: metre 0 feet: a do not spell ==/-=");
    // The caesura splits feet like `/`.
    expect(
      err({
        format: CATALOGUE_FORMAT,
        feet,
        metres: [metre({ pattern: "==+-=", feet: ["a", "b"] })],
      }),
    ).toBe("accepted");
  });

  test("feet are checked: unique IDs, foot patterns, a list", () => {
    const m = metre({ pattern: "==", feet: ["a"] });
    expect(
      err({ format: CATALOGUE_FORMAT, feet: [foot("a", "=="), foot("a", "==")], metres: [m] }),
    ).toBe("catalogue: foot 1: id a repeats");
    expect(err({ format: CATALOGUE_FORMAT, feet: [foot("a", "=/=")], metres: [m] })).toBe(
      'catalogue: foot 0 pattern: "=/=" is not a foot',
    );
    expect(err({ format: CATALOGUE_FORMAT, feet: [7], metres: [m] })).toBe(
      "catalogue: foot 0: expected an object",
    );
    expect(
      err({ format: CATALOGUE_FORMAT, feet: [foot("a", "==")], metres: [{ ...m, feet: "a" }] }),
    ).toBe("catalogue: metre 0 feet: expected a list");
  });

  test("patternFeet splits at / and +", () => {
    expect(patternFeet("==/-=+=-/=")).toEqual(["==", "-=", "=-", "="]);
    expect(patternFeet("=(=)/=")).toEqual(["=(=)", "="]);
  });
});
