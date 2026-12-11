// SPDX-License-Identifier: GPL-2.0-only
// Deferred work has an owner (CONTRIBUTING.md, "Deferred work"; #109).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readRules, ruleGaps, testNameIds, unownedDeferrals } from "../src/docs/owners.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const found = (text: string): string[] => unownedDeferrals("x.md", text).map((f) => f.what);

describe("deferrals name an owner", () => {
  test("a deferral with no issue, work package, open question or ADR is found", () => {
    const text = [
      "Built so far: A. The improved profile's sources are not built yet.",
      "Hindi metres remain later work (#30). Labels wait for OQ-08; the model comes later in WP-ENG-10.",
      "Code Mode is deferred (ADR-023).",
      '::: {.notebox title="Planned, not yet built"}',
      "Synonym swaps are not planned; the cache waits for a decision.",
    ].join("\n");
    expect(found(text)).toEqual([
      "The improved profile's sources are not built yet.",
      "the cache waits for a decision.",
    ]);
  });
  test("other wordings of putting work off are found", () => {
    for (const s of [
      "The model is not built.",
      "Izafat is not implemented yet.",
      "That part is not done.",
      "This is deferred.",
      "More is still to come.",
      "It ships in a later release.",
    ])
      expect(found(s)).toEqual([s]);
  });
  test("a sentence wrapped over lines is one sentence, with its owner", () => {
    expect(found("The lookup is not built\nyet, see #3.")).toEqual([]);
    expect(found("The lookup is not built\nyet.\n\nSee #3.")).toEqual([
      "The lookup is not built yet.",
    ]);
  });
  test("a colon does not split a sentence; table cells and list items stand alone", () => {
    expect(found("The lookup is not built yet: see #30.")).toEqual([]);
    expect(found("| A | not built yet | #30 |")).toEqual(["not built yet"]);
    expect(found("- Owned (#1)\n- comes later")).toEqual(["- comes later"]);
    expect(found("Owned (#1); comes later.")).toEqual(["comes later."]);
  });
  test("headings, code blocks, front matter and ordinary uses are not deferrals", () => {
    expect(found("## Not built yet\n\n```\nnot built yet\n```")).toEqual([]);
    expect(found('---\ntitle: "Code Mode deferred"\n---\n\nText.')).toEqual([]);
    expect(found('---\ntitle: "x"\n---\n\nThis is deferred.')).toEqual(["This is deferred."]);
    expect(found("The second reading is later in the list. The waitress waits.")).toEqual([]);
  });
});

const RULES = `
#### R-AAA-001 One

| Field | Content |
|---|---|
| Cost | Improved: \`lex.derived\`. |
| Tests | \`a.test.ts\`; names contain \`R-AAA-001\`. |

#### R-AAA-002 Two

| Field | Content |
|---|---|
| Cost | \`lex.model\`. |
| Tests | Parity: \`a.test.ts\`; names contain \`R-AAA-002\`. Improved: \`lex.model\` is not built (#109). |

#### R-AAA-003 Three

| Field | Content |
|---|---|
| Cost | None. |
| Tests | WP-ENG-03; names contain \`R-AAA-003\`. |
`;

describe("rules promise only what is built or owned", () => {
  test("readRules reads each entry's fields", () => {
    const rules = readRules(RULES);
    expect(rules.map((r) => r.id)).toEqual(["R-AAA-001", "R-AAA-002", "R-AAA-003"]);
    expect(rules[1]?.fields.get("Cost")).toBe("`lex.model`.");
  });
  test("testNameIds reads IDs from test and describe names only, across lines", () => {
    const src = `describe("R-AAA-001: x", () => {});\ntest(\n  "WP-ENG-12 and R-AAA-009",\n  () => {},\n);\n// R-AAA-003 in a comment\nconst s = "R-AAA-004";\ntest.skip('R-AAA-005', () => {});`;
    expect([...testNameIds(src)].sort()).toEqual([
      "R-AAA-001",
      "R-AAA-005",
      "R-AAA-009",
      "WP-ENG-12",
    ]);
  });
  test("a missing cost name or test name is found unless an issue owns the cost", () => {
    const gaps = ruleGaps(
      "rules.md",
      readRules(RULES),
      "const c = 'other';",
      new Set(["R-AAA-001", "R-AAA-002"]),
    );
    expect(gaps.map((g) => g.what)).toEqual([
      "R-AAA-001: `lex.derived` is not in the engine and no issue builds it",
      "R-AAA-003: no test name contains `R-AAA-003`",
    ]);
    expect(
      ruleGaps(
        "rules.md",
        readRules(RULES),
        "/** `lex.derived` */",
        new Set(["R-AAA-001", "R-AAA-002", "R-AAA-003"]),
      ),
    ).toEqual([]);
  });
  test("an issue owns only the cost names its sentence names, and never a promised test", () => {
    const text = RULES.replace(
      "Improved: `lex.model` is not built (#109).",
      "Improved: not built (#109).",
    )
      .replace("| Cost | None. |", "| Cost | `lex.other`. |")
      .replace("WP-ENG-03; names", "`lex.model` is not built (#1); names");
    expect(ruleGaps("rules.md", readRules(text), "", new Set()).map((g) => g.what)).toEqual([
      "R-AAA-001: `lex.derived` is not in the engine and no issue builds it",
      "R-AAA-001: no test name contains `R-AAA-001`",
      "R-AAA-002: `lex.model` is not in the engine and no issue builds it",
      "R-AAA-002: no test name contains `R-AAA-002`",
      "R-AAA-003: `lex.other` is not in the engine and no issue builds it",
      "R-AAA-003: no test name contains `R-AAA-003`",
    ]);
  });
});

/** Every file ending in `ext` under `dir`, skipping `node_modules`, `dist` and `build`. */
function files(dir: string, ext: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "build"].includes(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p, ext));
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

describe("the repository", () => {
  test("every deferral in docs/ names its owner", () => {
    // The changelog in docs/index.md records past states, not plans.
    const docs = files(join(ROOT, "docs"), ".md").filter((f) => !f.endsWith("docs/index.md"));
    expect(docs.length).toBeGreaterThan(40);
    const all = docs.flatMap((f) =>
      unownedDeferrals(f.slice(ROOT.length + 1), readFileSync(f, "utf8")),
    );
    expect(all).toEqual([]);
  });
  test("every rule's costs, diagnostics and test names exist, or an issue builds the costs", () => {
    const engine = files(join(ROOT, "packages/engine/src"), ".ts")
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const tests = ["packages", "apps"]
      .flatMap((d) => files(join(ROOT, d), ".ts"))
      .filter((f) => f.endsWith(".test.ts"))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const rules = readRules(readFileSync(join(ROOT, "docs/prosody/rules.md"), "utf8"));
    expect(rules.length).toBeGreaterThan(50);
    expect(ruleGaps("docs/prosody/rules.md", rules, engine, testNameIds(tests))).toEqual([]);
  });
});
