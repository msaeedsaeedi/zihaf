// SPDX-License-Identifier: GPL-2.0-only
// R-POEM-030: free verse from lattices made by hand. The reference here
// lists every reading of a line and every way to lay feet over it, so the
// matcher is held to the rule's words and not to itself. Real words:
// packages/data/test/free-verse.test.ts.

import { describe, expect, test } from "bun:test";
import {
  type CatalogueArtefact,
  type CatalogueMetre,
  chooseFree,
  type Edge,
  FREE_EVIDENCE,
  FREE_LEAD,
  type FreeChoice,
  type FreeFoot,
  type FreeInput,
  freeFeet,
  type Lattice,
  type MetreGroup,
  type Weight,
} from "../src/internal.ts";

const FEET: Record<string, string> = {
  A: "-==",
  a: "-=",
  F: "=-==",
  I: "--==",
  L: "--=",
  l: "==",
  H: "=(=)",
  h: "=",
};
const metre = (id: string, feet: string, o: Partial<CatalogueMetre> = {}): CatalogueMetre => ({
  id,
  legacyIndex: 0,
  legacyPattern: null,
  supersededBy: null,
  group: "regular",
  nameUr: id,
  nameEn: id,
  family: id,
  frequency: "common",
  usage: null,
  pattern: Array.from(feet, (f) => FEET[f]).join("/"),
  variants: ["final_short"],
  feet: Array.from(feet),
  ...o,
});
const catalogue = (...metres: CatalogueMetre[]): CatalogueArtefact => ({
  format: 4,
  feet: Object.entries(FEET).map(([id, pattern]) => ({ id, nameUr: id, nameEn: id, pattern })),
  metres,
});
const GROUPS: MetreGroup[] = ["regular", "rubai", "hindi", "zamzama"];
const foot = (cat: CatalogueArtefact, id: string): FreeFoot => {
  const f = freeFeet(cat, GROUPS).find((x) => x.foot.id === id);
  if (!f) throw new Error(`no foot ${id}`);
  return f;
};
/** Words of one plain reading each, split at spaces; `a|b:2` gives two readings, the second at cost 2. */
const lattice = (line: string): Lattice =>
  line.split(" ").map((w) =>
    w.split("|").map((r): Edge => {
      const [code = "", cost = "0"] = r.split(":");
      return { from: 0, to: 0, weights: Array.from(code) as Weight[], cost: Number(cost) };
    }),
  );
const FIN = 1;
const COSTS = { finalShort: FIN, finalShortOpen: 4, caesuraShort: 1, hindiSplit: 1 };
/** The choice for lines that all count; null is a line that was not scanned. */
const choose = (feet: readonly FreeFoot[], lines: readonly (string | null)[], lead?: number) =>
  chooseFree(
    lines.map((l) => ({ lattice: l === null ? null : lattice(l), counts: true })),
    feet,
    COSTS,
    lead,
  );
/** The lines laid out whatever they prove. */
const layAll = (feet: readonly FreeFoot[], lines: readonly (string | null)[]) =>
  choose(feet, lines, Number.NEGATIVE_INFINITY)?.lines ?? [];

const mutaqarib = catalogue(metre("salim", "AAAA"), metre("mahzuf", "AAAa"));
const ramal = catalogue(
  metre("r1", "FIIL"),
  metre("r2", "IIIL"),
  metre("r3", "FIIl"),
  metre("r4", "IIIl"),
);

describe("R-POEM-030: the feet free verse may repeat", () => {
  test("come from metres of one repeated inner foot, with their first and last forms", () => {
    const forms = (c: CatalogueArtefact, id: string) =>
      foot(c, id).forms.map((f) => `${f.place}:${f.foot.id}`);
    expect(forms(mutaqarib, "A")).toEqual(["inner:A", "last:a"]);
    expect(forms(ramal, "I")).toEqual(["first:F", "inner:I", "last:L", "last:l"]);
  });

  test("not from metres whose inner feet differ, short ones, or the rubai", () => {
    const none = (...m: CatalogueMetre[]) => expect(freeFeet(catalogue(...m), GROUPS)).toEqual([]);
    none(metre("varied", "FAIL"));
    // One inner foot between two others is not a repeated foot.
    none(metre("three", "FIL"));
    none(metre("two", "AA"));
    none(metre("rubai", "FIIL", { group: "rubai" }));
    expect(freeFeet(catalogue(metre("three", "AAA")), GROUPS).map((f) => f.foot.id)).toEqual(["A"]);
    expect(freeFeet(mutaqarib, ["hindi"])).toEqual([]);
  });

  test("a metre with no extra final short does not give it to its foot", () => {
    const c = catalogue(metre("salim", "AAAA", { variants: [] }));
    expect(foot(c, "A").finalShort).toBe(false);
    expect(foot(mutaqarib, "A").finalShort).toBe(true);
  });
});

/** Every syllable string a foot accepts for whole lines of at most `max` syllables, at its least cost. */
function whole(f: FreeFoot, max: number): Map<string, number> {
  const out = new Map<string, number>();
  const put = (s: string, c: number): void => {
    if (s.length <= max && c < (out.get(s) ?? Number.POSITIVE_INFINITY)) out.set(s, c);
  };
  const spell = (p: string): [string, number][] =>
    (p.match(/\(=\)|[=-]/g) ?? []).reduce<[string, number][]>(
      (acc, t) =>
        acc.flatMap(([s, c]): [string, number][] =>
          t === "(=)"
            ? [
                [`${s}=`, c],
                [`${s}--`, c + 1],
              ]
            : [[s + t, c]],
        ),
      [["", 0]],
    );
  const grow = (s: string, c: number, open: boolean): void => {
    if (s.length > max) return;
    if (s !== "") {
      put(s, c);
      if (f.finalShort) put(`${s}-`, c + FIN);
    }
    if (!open) return;
    for (const form of f.forms)
      if (s === "" || form.place !== "first")
        for (const [x, d] of spell(form.foot.pattern)) grow(s + x, c + d, form.place !== "last");
  };
  grow("", 0, true);
  return out;
}

describe("R-POEM-030: lines of any number of feet", () => {
  const hindi = catalogue(metre("hindi", "HHHh", { group: "hindi" }));
  for (const [c, id] of [
    [mutaqarib, "A"],
    [ramal, "I"],
    [hindi, "H"],
  ] as const)
    test(`foot ${id}: every line of up to nine syllables, against an enumeration`, () => {
      const f = foot(c, id);
      const accepted = whole(f, 9);
      expect(accepted.size).toBeGreaterThan(5);
      for (let n = 1; n <= 9; n++)
        for (let bits = 0; bits < 2 ** n; bits++) {
          const s = Array.from({ length: n }, (_, i) => ((bits >> i) & 1 ? "=" : "-")).join("");
          // One line alone, so no foot can run over its end.
          expect([s, layAll([f], [s])[0]?.cost]).toEqual([s, accepted.get(s)]);
        }
    });

  test("each line names its feet and reads a flexible syllable as its foot does", () => {
    const r = choose([foot(ramal, "I")], ["=-x= --=", "--== ==", "--== --x= ==", "=-== --=-"]);
    const feet = r?.lines.map((l) => l?.feet.map((f) => `${f.form.foot.id}${f.first}-${f.last}`));
    expect(feet).toEqual([
      ["F0-3", "L4-6"],
      ["I0-3", "l4-5"],
      ["I0-3", "I4-7", "l8-9"],
      ["F0-3", "L4-7"],
    ]);
    expect(r?.lines.map((l) => l?.read)).toEqual(["=-==--=", "--====", "--==--====", "=-==--=-"]);
  });

  test("the cheapest readings are taken", () => {
    const r = layAll(
      [foot(mutaqarib, "A")],
      ["-==|==-:0 -==", "-==:5|-==:2 -==", "-== -== -==", "-=="],
    );
    expect(r.map((l) => [l?.path, l?.cost])).toEqual([
      [[0, 0], 0],
      [[1, 0], 2],
      [[0, 0, 0], 0],
      [[0], 0],
    ]);
  });
});

describe("R-POEM-030: a foot may run over the line break", () => {
  const A = [foot(mutaqarib, "A")];
  const W = "-== -==";

  test("the next line finishes it, and both fit", () => {
    const r = layAll(A, [W, "-== -=", "= -==", W, W]);
    expect(r.map((l) => l && [l.startsInFoot, l.endsInFoot])).toEqual([
      [false, false],
      // `-=` is also a last form: the line is whole only if the next is not left over.
      [false, true],
      [true, false],
      [false, false],
      [false, false],
    ]);
    expect(r[2]?.feet.map((f) => [f.form.foot.id, f.first, f.last])).toEqual([
      ["A", 0, 0],
      ["A", 1, 3],
    ]);
  });

  test("a line that begins or ends inside a foot alone does not fit", () => {
    const fits = (...ls: string[]) =>
      choose(A, [W, W, W, W, ...ls, W])?.lines.map((l) => l !== null);
    expect(fits("== -==")?.[4]).toBe(false);
    expect(fits("-== -")?.[4]).toBe(true); // an extra final short
    expect(fits("-== --")?.[4]).toBe(false);
    // A line that does not fit breaks the run.
    expect(
      choose(A, [W, W, W, W, W, W, "-== -=", "---", "= -=="])?.lines.map((l) => l !== null),
    ).toEqual([true, true, true, true, true, true, true, false, false]);
  });

  test("a foot left open is finished by the next line or not at all", () => {
    const bare = [foot(catalogue(metre("salim", "AAAA", { variants: [] })), "A")];
    const fits = (...ls: string[]) => layAll(bare, ls).map((l) => l !== null);
    expect(fits(W, "-== -=", "---", W)).toEqual([true, false, false, true]);
    expect(fits(W, "-== -=", W)).toEqual([true, false, true]);
  });

  test("whole feet win at an equal cost, where the broken one saves a licence", () => {
    // The extra short costs 1; taken as the start of a foot it would be free.
    const r = layAll(A, [W, "-== -", "==|-== -==", W]);
    expect(r.map((l) => [l?.endsInFoot, l?.cost])).toEqual([
      [false, 0],
      [false, FIN],
      [false, 0],
      [false, 0],
    ]);
  });

  test("words that join do so only with each other, and not over the break", () => {
    // The first word hands its last consonant on; only the second reading of the next takes it.
    const open: Edge = { from: 0, to: 1, weights: ["-", "="], cost: 0 };
    const plain: Edge = { from: 0, to: 0, weights: ["="], cost: 0 };
    const taken: Edge = { from: 1, to: 0, weights: ["="], cost: 3 };
    const of = (l: Lattice) =>
      chooseFree([{ lattice: l, counts: true }], A, COSTS, Number.NEGATIVE_INFINITY)?.lines[0];
    expect(of([[open], [plain, taken]])).toMatchObject({ path: [0, 1], cost: 3 });
    expect(of([[open], [plain]])).toBeNull();
    // `-=` alone is a whole last form, but its consonant has nowhere to go.
    expect(of([[open]])).toBeNull();
  });

  test("R-MTR-002: an open vowel as the extra short costs more here too", () => {
    const of = (openFinal: boolean, last: Weight[]) =>
      chooseFree(
        [
          {
            lattice: [
              [{ from: 0, to: 0, weights: ["-", "=", "="], cost: 0 }],
              [{ from: 0, to: 0, weights: last, cost: 0, ...(openFinal && { openFinal }) }],
            ],
            counts: true,
          },
        ],
        A,
        COSTS,
        Number.NEGATIVE_INFINITY,
      )?.lines[0]?.cost;
    expect(of(false, ["-", "=", "=", "x"])).toBe(FIN);
    expect(of(true, ["-", "=", "=", "x"])).toBe(FIN + 4);
    // The same end as the foot's own last syllable.
    expect(of(true, ["-", "=", "x"])).toBe(0);
  });

  test("the end of the poem finishes nothing", () => {
    // No shorter last form and no extra short: `-=` is only the start of a foot.
    const bare = [foot(catalogue(metre("salim", "AAAA", { variants: [] })), "A")];
    const r = layAll(bare, [W, "-== -=", "= -==", "-== -="]);
    expect(r.map((l) => l !== null)).toEqual([true, true, true, false]);
  });

  test("a line not scanned breaks the run and does not count", () => {
    expect(choose(A, [W, W, W, W, null])?.fits).toBe(4);
    expect(choose(A, [W, W, W, null])).toBeNull();
    const r = layAll(A, [W, "-== -=", null, "= -==", "-== -=", "= -=="]);
    expect(r.map((l) => l !== null)).toEqual([true, true, false, false, true, true]);
  });

  test("whole feet are preferred to a broken one", () => {
    const r = layAll(A, [W, "-== -=", "=-==|-==", W]);
    expect(r.map((l) => [l?.endsInFoot, l?.path])).toEqual([
      [false, [0, 0]],
      [false, [0, 0]],
      [false, [1]],
      [false, [0, 0]],
    ]);
  });
});

describe("R-POEM-030: when a poem is free verse", () => {
  const A = [foot(mutaqarib, "A")];
  const W = "-== -==";

  test("four more lines fit than do not", () => {
    expect(FREE_LEAD).toBe(4);
    expect(choose(A, [W, W, W])).toBeNull();
    expect(choose(A, [W, W, W, W])?.fits).toBe(4);
    expect(choose(A, [W, W, W, W, "---"])).toBeNull();
    expect(choose(A, [W, W, W, W, W, "---"])?.fits).toBe(5);
  });

  test("a line under six syllables is laid out but proves nothing; one that misses still does", () => {
    expect(FREE_EVIDENCE).toBe(6);
    expect(choose(A, Array(9).fill("-== -=") as string[])).toBeNull();
    expect(choose(A, [W, W, W, "-== -="])).toBeNull();
    const r = choose(A, [W, W, W, W, "-=="]);
    expect([r?.fits, r?.lines[4]?.read]).toEqual([4, "-=="]);
    expect(choose(A, [W, W, W, W, "--"])).toBeNull();
  });

  test("a line that does not count is laid out, and neither proves nor disproves", () => {
    const of = (...ls: [string, boolean][]) =>
      chooseFree(
        ls.map(([l, counts]) => ({ lattice: lattice(l), counts })),
        A,
        COSTS,
      );
    const four: [string, boolean][] = [1, 2, 3, 4].map(() => [W, true]);
    expect(of(...four.slice(1), [W, false], [W, false])).toBeNull();
    const r = of(...four, [W, false], ["---", false]);
    expect([r?.fits, r?.lines.map((l) => l !== null)]).toEqual([
      4,
      [true, true, true, true, true, false],
    ]);
  });

  test("lines that do not count have no say in the foot, beyond a tie", () => {
    const feet = freeFeet(catalogue(metre("salim", "AAAA"), metre("r", "IIII")), GROUPS);
    const I = "--== --==";
    const of = (...ls: [string, boolean][]) =>
      chooseFree(
        ls.map(([l, counts]) => ({ lattice: lattice(l), counts })),
        feet,
        COSTS,
      )?.foot.foot.id;
    const many = (n: number, l: string, counts: boolean) =>
      Array.from({ length: n }, (): [string, boolean] => [l, counts]);
    expect(of(...many(4, W, true), ...many(6, I, false))).toBe("A");
    // Both feet fit the lines that count: the others settle it, before the cost.
    const either = "-==-==:1|--==--==:0";
    expect(of(...many(4, either, true))).toBe("I");
    expect(of(...many(4, either, true), [W, false])).toBe("A");
  });

  test("the foot most lines fit, then the cheaper, then the earlier", () => {
    const both = catalogue(metre("salim", "AAAA"), metre("r", "IIII"));
    const feet = freeFeet(both, GROUPS);
    const I = "--== --==";
    expect(choose(feet, [I, I, I, I, I, W])?.foot.foot.id).toBe("I");
    expect(choose(feet, Array(4).fill("-==-==:3|--==--==:1") as string[])?.foot.foot.id).toBe("I");
    expect(choose(feet, Array(4).fill("-==-==|--==--==") as string[])?.foot.foot.id).toBe("A");
  });

  test("one foot of many is chosen as if each were laid out alone", () => {
    const feet = freeFeet(
      catalogue(
        metre("salim", "AAAA"),
        metre("mahzuf", "AAAa"),
        metre("r1", "FIIL"),
        metre("r4", "IIIl"),
        metre("hindi", "HHHh", { group: "hindi" }),
        metre("bare", "FFFF", { variants: [] }),
      ),
      GROUPS,
    );
    expect(feet).toHaveLength(4);
    let seed = 202;
    const pick = (n: number): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return (seed >>> 8) % n;
    };
    const of = <T>(xs: readonly T[]): T => xs[pick(xs.length)] as T;
    const words = ["-==", "--==", "=-==", "==", "-=", "=", "-", "x=", "-=x", "--="];
    // The end of a word may be handed on (`to` 1) or be an open vowel, as in a scan.
    const edge = (from: 0 | 1, to: 0 | 1, openFinal: boolean) => ({
      from,
      to,
      weights: Array.from(of(words)) as Weight[],
      cost: pick(4),
      ...(openFinal && { openFinal }),
    });
    const line = (own: string): FreeInput["lattice"] => {
      const n = 2 + pick(3);
      return Array.from({ length: n }, (_, i) => {
        const last = i === n - 1;
        const plain = Array.from({ length: 1 + pick(2) }, () => edge(0, 0, last && pick(3) === 0));
        if (pick(4)) plain.push({ ...edge(0, 0, false), weights: Array.from(own) as Weight[] });
        if (!last && pick(4) === 0) plain.push(edge(0, 1, false));
        if (i > 0 && pick(3) === 0) plain.push(edge(1, 0, false));
        return plain;
      });
    };
    const score = (inputs: readonly FreeInput[], c: FreeChoice): number[] => {
      const missed = (counts: boolean) =>
        inputs.filter((l, i) => l.lattice && l.counts === counts && !c.lines[i]).length;
      // A foot over a line break costs one more (BROKEN_FOOT).
      const cost = c.lines.reduce((n, l) => n + (l ? l.cost + (l.endsInFoot ? 1 : 0) : 0), 0);
      return [missed(true), missed(false), cost];
    };
    const seen = { none: 0, broken: 0, chosen: new Set<string>() };
    for (let n = 0; n < 1500; n++) {
      const own = of(["-==", "--==", "=-==", "=="]);
      const inputs = Array.from({ length: 3 + pick(7) }, () => ({
        lattice: pick(12) ? line(own) : null,
        counts: pick(5) > 0,
      }));
      let best: { score: number[]; choice: FreeChoice } | undefined;
      for (const f of feet) {
        const alone = chooseFree(inputs, [f], COSTS, Number.NEGATIVE_INFINITY);
        if (!alone) throw new Error("a foot alone is always laid out");
        const s = score(inputs, alone);
        const first = best && s.map((x, i) => x - (best?.score[i] ?? 0)).find((d) => d !== 0);
        if (!best || (first ?? 0) < 0) best = { score: s, choice: alone };
      }
      if (!best) throw new Error("no foot");
      const lead = of([Number.NEGATIVE_INFINITY, -3, 0, 1, 2, 4]);
      const enough =
        best.choice.fits - (best.score[0] ?? 0) >= lead &&
        inputs.filter((l) => l.lattice && l.counts).length >= lead;
      const got = chooseFree(inputs, feet, COSTS, lead);
      expect(got).toEqual(enough ? best.choice : null);
      if (!got) seen.none++;
      else {
        seen.chosen.add(got.foot.foot.id);
        if (got.lines.some((l) => l?.startsInFoot)) seen.broken++;
      }
    }
    expect(seen.none).toBeGreaterThan(100);
    expect(seen.broken).toBeGreaterThan(100);
    expect(seen.chosen.size).toBe(4);
  });

  test("a foot is given up at the line where it can no longer be chosen", () => {
    const feet = freeFeet(catalogue(metre("salim", "AAAA"), metre("r", "IIII")), GROUPS);
    /** How many of the lines the choice looked at. */
    const looked = (lines: readonly string[]): number => {
      const seen = new Set<number>();
      const inputs = lines.map((l, i) => {
        const columns = lattice(l);
        return {
          get lattice() {
            return new Proxy(columns, {
              get(t, k) {
                if (k === "0" || k === Symbol.iterator) seen.add(i);
                return Reflect.get(t, k);
              },
            });
          },
          counts: true,
        };
      });
      chooseFree(inputs, feet, COSTS);
      return seen.size;
    };
    const no = "---";
    // Of ten lines, at least seven must fit: the fourth miss ends it.
    expect(looked([no, W, no, no, no, W, W, W, W, W])).toBe(5);
    expect(looked([no, W, no, no, W, W, W, W, W, W])).toBe(10);
  });
});
