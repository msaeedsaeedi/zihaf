// SPDX-License-Identifier: GPL-2.0-only
// Deferred work has an owner (CONTRIBUTING.md, "Deferred work"; #109).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readRules, ruleGaps, testNameIds, unownedDeferrals } from "../src/docs/owners.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");

describe("deferrals name an owner", () => {
  test("a deferral with no issue, work package or open question is found", () => {
    const text = [
      "Built so far: A. The improved profile's sources are not built yet.",
      "Hindi metres remain later work (#30). Labels wait for OQ-08; the model comes later in WP-ENG-10.",
      '::: {.notebox title="Planned, not yet built"}',
      "Synonym swaps are not planned; the cache waits for a decision.",
    ].join("\n");
    expect(unownedDeferrals("x.md", text)).toEqual([
      { file: "x.md", what: "The improved profile's sources are not built yet." },
      { file: "x.md", what: "the cache waits for a decision." },
    ]);
  });
  test("sentences split at full stops, colons and semicolons, not inside one", () => {
    expect(unownedDeferrals("x.md", "Owned (#1); comes later.")).toHaveLength(1);
    expect(unownedDeferrals("x.md", "It comes later, see #1 and WP-ENG-2.x")).toEqual([]);
    expect(unownedDeferrals("x.md", "The waitress waits.")).toEqual([]);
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
| Tests | Parity: \`a.test.ts\`; names contain \`R-AAA-002\`. Improved: not built (#109). |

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
  test("a missing cost name or test name is found unless the rule names its issue", () => {
    const gaps = ruleGaps(
      "rules.md",
      readRules(RULES),
      "const c = 'other';",
      new Set(["R-AAA-001"]),
    );
    expect(gaps.map((g) => g.what)).toEqual([
      "R-AAA-001: `lex.derived` is not in the engine and no issue builds it",
      "R-AAA-003: no test name contains `R-AAA-003` and no issue builds it",
    ]);
    expect(
      ruleGaps(
        "rules.md",
        readRules(RULES),
        "/** `lex.derived` */",
        new Set(["R-AAA-001", "R-AAA-003"]),
      ),
    ).toEqual([]);
  });
});

/** Every `.ts` file under `dir`, skipping `node_modules` and `dist`. */
function tsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "dist") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...tsFiles(p));
    else if (e.name.endsWith(".ts")) out.push(p);
  }
  return out;
}

describe("the repository", () => {
  test("every deferral in docs/ names its owner", () => {
    const dirs = ["docs/chapters", "docs/reference", "docs/appendices", "docs/prosody"];
    const found = dirs.flatMap((d) =>
      readdirSync(join(ROOT, d))
        .filter((f) => f.endsWith(".md"))
        .flatMap((f) => unownedDeferrals(`${d}/${f}`, readFileSync(join(ROOT, d, f), "utf8"))),
    );
    expect(found).toEqual([]);
  });
  test("every rule's costs, diagnostics and test names exist, or an issue builds them", () => {
    const engine = tsFiles(join(ROOT, "packages/engine/src"))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const tests = ["packages", "apps"]
      .flatMap((d) => tsFiles(join(ROOT, d)))
      .filter((f) => f.endsWith(".test.ts"))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const rules = readRules(readFileSync(join(ROOT, "docs/prosody/rules.md"), "utf8"));
    expect(rules.length).toBeGreaterThan(50);
    expect(ruleGaps("docs/prosody/rules.md", rules, engine, testNameIds(tests))).toEqual([]);
  });
});
