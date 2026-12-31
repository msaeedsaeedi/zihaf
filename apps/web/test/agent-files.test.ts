// SPDX-License-Identifier: GPL-2.0-only
// FR-AGT-01, INT-07 (WP-AGT-01): the files the build writes for agents, checked
// against the catalogue TSVs read cell by cell here, not through the generator.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, readManifest } from "@zihaf/data/version";
import {
  llmsText,
  metresProblems,
  shippedCatalogue,
  writeAgentFiles,
} from "../integrations/agent-files.ts";
import { headersFor, parseHeaders } from "../integrations/headers.ts";
import { shellBuild } from "../integrations/service-worker.ts";
import { catalogueDir } from "../src/metres/catalogue.ts";

const cells = (name: string): string[][] =>
  readFileSync(join(catalogueDir(), name), "utf8")
    .trimEnd()
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t"));
const list = (s = ""): string[] => (s === "" ? [] : s.split("|"));
// Column 18 names the entry that stands in a superseded one's place.
const rows = cells("metres.tsv").filter((c) => c[17] === "");
const superseded = cells("metres.tsv").filter((c) => c[17] !== "");
const schema: unknown = JSON.parse(
  readFileSync(join(import.meta.dir, "../../../packages/engine/schema/metres.schema.json"), "utf8"),
);
const COMMIT = "0123456789abcdef0123456789abcdef01234567";

interface File {
  schema: string;
  source: string;
  contract: number;
  catalogue: { sha256: string };
  notation: Record<string, string>;
  feet: { id: string; pattern: string }[];
  metres: Record<string, unknown>[];
}
let out = "";
let json: File;
let short = "";
let full = "";
beforeAll(async () => {
  out = await mkdtemp(join(tmpdir(), "zihaf-agents-"));
  await writeAgentFiles(out, COMMIT);
  json = JSON.parse(await readFile(join(out, "metres.json"), "utf8")) as File;
  short = await readFile(join(out, "llms.txt"), "utf8");
  full = await readFile(join(out, "llms-full.txt"), "utf8");
});
afterAll(() => rm(out, { recursive: true }));

describe("FR-AGT-01: /metres.json", () => {
  test("has every current metre as the TSV has it, in its order, and nothing more", () => {
    expect(json.metres).toEqual(
      rows.map((c) => ({
        id: c[0],
        group: c[3],
        nameUr: c[4],
        nameEn: c[5],
        aliases: list(c[6]),
        family: c[7],
        zihafat: list(c[8]),
        frequency: c[9],
        feet: list(c[10]),
        caesura: list(c[11]).map(Number),
        pattern: c[12],
        variants: list(c[13]),
      })),
    );
    expect(superseded.length).toBeGreaterThan(0);
  });

  test("each metre's feet, joined, are its pattern", () => {
    const patterns = new Map(json.feet.map((f) => [f.id, f.pattern]));
    for (const m of json.metres) {
      const feet = (m.feet as string[]).map((id) => patterns.get(id));
      expect((m.pattern as string).split(/[/+]/)).toEqual(feet as string[]);
    }
    const used = new Set(json.metres.flatMap((m) => m.feet as string[]));
    expect(json.feet.map((f) => f.id).filter((id) => !used.has(id))).toEqual([]);
  });

  test("its notation names every sign the patterns have", () => {
    const signs = Object.values(json.notation).sort((a, b) => b.length - a.length);
    const left = json.metres.map((m) =>
      signs.reduce((p, s) => p.replaceAll(s, ""), m.pattern as string),
    );
    expect(left.filter((p) => p !== "")).toEqual([]);
  });

  test("names the shipped catalogue, and its schema and source at the built commit", async () => {
    expect(json.contract).toBe(1);
    expect(json.catalogue.sha256).toBe((await readManifest()).catalogue?.sha256 as string);
    expect(json.schema).toContain(`/blob/${COMMIT}/packages/engine/schema/metres.schema.json`);
    expect(json.source).toContain(`/tree/${COMMIT}/`);
    // Anything that is not a commit hash is not written.
    const other = await mkdtemp(join(tmpdir(), "zihaf-agents-"));
    try {
      await writeAgentFiles(other, "x; rm -rf /");
      const text = await readFile(join(other, "metres.json"), "utf8");
      expect((JSON.parse(text) as File).schema).toContain("/blob/main/");
    } finally {
      await rm(other, { recursive: true });
    }
  });

  test("the published schema takes the file and refuses a broken one", () => {
    expect(metresProblems(json, schema)).toEqual([]);
    const [first, ...rest] = json.metres;
    const { pattern: _, ...without } = first ?? {};
    for (const bad of [
      { ...json, contract: 2 },
      { ...json, extra: true },
      { ...json, metres: [] },
      { ...json, metres: [without, ...rest] },
      { ...json, metres: [{ ...first, pattern: "-=x" }, ...rest] },
      { ...json, metres: [{ ...first, frequency: "often" }, ...rest] },
      { ...json, metres: [{ ...first, legacyId: 13 }, ...rest] },
      { ...json, catalogue: { ...json.catalogue, sha256: "ab" } },
    ])
      expect(metresProblems(bad, schema).length).toBeGreaterThan(0);
  });

  test("a build whose file breaks the schema fails and writes nothing", async () => {
    const dir = await mkdtemp(join(tmpdir(), "zihaf-agents-"));
    try {
      const strict = join(dir, "strict.schema.json");
      await writeFile(
        strict,
        JSON.stringify({ type: "object", properties: { contract: { const: 2 } } }),
      );
      const failed = await writeAgentFiles(dir, null, strict).catch((e: unknown) => String(e));
      expect(failed).toContain("breaks its schema");
      expect(await readdir(dir)).toEqual(["strict.schema.json"]);
    } finally {
      await rm(dir, { recursive: true });
    }
  });

  test("a build whose manifest gives the artefact another hash fails", async () => {
    const dist = await mkdtemp(join(tmpdir(), "zihaf-dist-"));
    try {
      const entry = (await readManifest()).catalogue;
      if (!entry) throw new Error("no catalogue");
      await cp(join(DIST, entry.file), join(dist, entry.file));
      const manifest = { catalogue: { ...entry, sha256: "a".repeat(64) } };
      await writeFile(join(dist, "version.json"), JSON.stringify(manifest));
      const failed = await shippedCatalogue(dist).catch((e: unknown) => String(e));
      expect(failed).toContain("by its hash");
    } finally {
      await rm(dist, { recursive: true });
    }
  });

  test("a build whose artefact is of other rows fails", async () => {
    const dir = await mkdtemp(join(tmpdir(), "zihaf-cat-"));
    try {
      await cp(catalogueDir(), dir, { recursive: true });
      expect((await shippedCatalogue(DIST, dir)).metres.length).toBe(
        rows.length + superseded.length,
      );
      const file = join(dir, "metres.tsv");
      const text = await readFile(file, "utf8");
      await writeFile(file, text.replace("\tHazaj musamman salim\t", "\tHazaj other\t"));
      const failed = await shippedCatalogue(DIST, dir).catch((e: unknown) => String(e));
      expect(failed).toContain("build the data again");
    } finally {
      await rm(dir, { recursive: true });
    }
  });
});

describe("FR-AGT-01: /llms.txt and /llms-full.txt", () => {
  test("llms.txt has the shape llmstxt.org gives: a title, a summary, then lists of links", () => {
    const lines = short.split("\n");
    expect(lines[0]).toBe("# Zihaf");
    expect(lines[2]).toMatch(/^> \S/);
    expect(lines.filter((l) => l.startsWith("# ")).length).toBe(1);
    const items = lines.filter((l) => l.startsWith("- "));
    expect(items.length).toBeGreaterThan(5);
    for (const l of items) expect(l).toMatch(/^- \[[^\]]+\]\((?:\/|https:\/\/)[^)]*\): \S/);
  });

  test("its links into the site are files a build has", async () => {
    // Made by the build beside these: the manifest, the pages.
    const pages = ["version.json", "", "credits/", "privacy/", "changelog/", "about/", "help/"];
    const have = new Set([...(await readdir(out)), ...pages]);
    const links = [...short.matchAll(/\]\(\/([^)]*)\)/g)].map((m) => m[1] as string);
    expect(links).toContain("metres.json");
    for (const p of ["credits/", "privacy/", "changelog/", "about/", "help/"])
      expect(links).toContain(p);
    expect(links.filter((l) => !have.has(l))).toEqual([]);
  });

  test("llms-full.txt has every current metre once, with its names and weights", () => {
    expect(full.startsWith(short)).toBe(true);
    const parts = new Map(
      full
        .split(/^### /m)
        .slice(1)
        .map((p) => [/^- ID: `(.*)`$/m.exec(p)?.[1] as string, p]),
    );
    expect([...parts.keys()].sort()).toEqual(rows.map((c) => c[0] as string).sort());
    for (const c of rows) {
      const part = parts.get(c[0] as string) as string;
      expect(part.startsWith(`${c[5]} (${c[4]})\n`)).toBe(true);
      expect(part).toContain(`\n- Weights: \`${c[12]}\`\n`);
      for (const other of [...list(c[6]), ...list(c[8])]) expect(part).toContain(other);
      expect(part.includes("before the caesura")).toBe(list(c[13]).includes("caesura_short"));
      expect(part.includes("at the end of the misra")).toBe(list(c[13]).includes("final_short"));
    }
  });
});

test("INT-07: the files are cached for minutes, sent as UTF-8, and not kept offline", () => {
  const rules = parseHeaders(readFileSync(join(import.meta.dir, "../public/_headers"), "utf8"));
  for (const path of ["/llms.txt", "/llms-full.txt", "/metres.json"])
    expect(headersFor(rules, path).get("cache-control")).toBe("public, max-age=300");
  for (const path of ["/llms.txt", "/llms-full.txt"])
    expect(headersFor(rules, path, { "content-type": "text/plain" }).get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
  const bytes = new Uint8Array();
  const kept = shellBuild(
    ["index.html", "llms.txt", "llms-full.txt", "metres.json"].map((path) => ({ path, bytes })),
  );
  expect(kept.precache).toEqual(["/"]);
});

test("INT-07: llms.txt says how to run the command and use the engine from npm", async () => {
  const text = llmsText();
  expect(text).toContain("npx @zihaf/cli scan poem.txt");
  // The names it gives are the packages' own.
  for (const dir of ["packages/engine", "packages/data", "apps/cli"]) {
    const { name } = (await Bun.file(
      new URL(`../../../${dir}/package.json`, import.meta.url),
    ).json()) as { name: string };
    expect(text).toContain(`https://www.npmjs.com/package/${name})`);
  }
  expect(text).toContain("no public API or MCP server yet");
});
