// SPDX-License-Identifier: GPL-2.0-only
// #166: a deploy keeps the content-hashed files of the version it replaces,
// so an old page or manifest the edge still serves finds them.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashedFiles } from "../integrations/data-artefacts.ts";
import { keepPrevious, warning } from "../scripts/keep-previous.ts";

const SITE = "https://zihaf.test";
const sha = (s: string): string => createHash("sha256").update(s).digest("hex");

let dist = "";
beforeEach(async () => {
  dist = await mkdtemp(join(tmpdir(), "zihaf-keep-"));
  await mkdir(join(dist, "_astro"));
  await mkdir(join(dist, "artefacts"));
  await writeFile(join(dist, "index.html"), "new page");
  await writeFile(join(dist, "_astro", "same.abc.js"), "same");
  await writeFile(join(dist, "artefacts", "lexicon.new.bin"), "new");
});
afterEach(() => rm(dist, { recursive: true }));

/** The live site: its files.json, and its files by path. */
const live =
  (list: unknown, files: Record<string, string>) =>
  async (url: string): Promise<Response> => {
    if (url === `${SITE}/files.json`)
      return list === undefined
        ? new Response("", { status: 404 })
        : new Response(typeof list === "string" ? list : JSON.stringify(list));
    const body = files[url.slice(SITE.length + 1)];
    return body === undefined ? new Response("", { status: 404 }) : new Response(body);
  };

describe("keepPrevious", () => {
  test("adds the live version's files that this build does not have", async () => {
    const old = { "_astro/page.old.js": "old js", "artefacts/lexicon.old.bin": "old lexicon" };
    const list = {
      "_astro/same.abc.js": sha("same"),
      ...Object.fromEntries(Object.entries(old).map(([k, v]) => [k, sha(v)])),
    };
    const r = await keepPrevious(SITE, dist, live(list, old));
    expect(r).toEqual({ kept: Object.keys(old).sort(), problems: [] });
    for (const [path, body] of Object.entries(old))
      expect(await readFile(join(dist, path), "utf8")).toBe(body);
    expect(await readFile(join(dist, "_astro", "same.abc.js"), "utf8")).toBe("same");
  });

  test("a file that is missing or is not what the list says is left out and named", async () => {
    const list = { "_astro/a.js": sha("a"), "_astro/b.js": sha("b"), "_astro/c.js": sha("c") };
    const r = await keepPrevious(
      SITE,
      dist,
      live(list, { "_astro/b.js": "changed", "_astro/c.js": "c" }),
    );
    expect(r.kept).toEqual(["_astro/c.js"]);
    expect(r.problems.length).toBe(2);
    expect((await readdir(join(dist, "_astro"))).sort()).toEqual(["c.js", "same.abc.js"]);
  });

  test("a path outside the two hashed folders is refused, whatever the list says", async () => {
    const bad = [
      "index.html",
      "../evil.js",
      "_astro/../../evil.js",
      "_astro/x/y.js",
      "/etc/x",
      "_astro/..",
    ];
    const list = Object.fromEntries(bad.map((p) => [p, sha("x")]));
    const r = await keepPrevious(
      SITE,
      dist,
      live(list, Object.fromEntries(bad.map((p) => [p, "x"]))),
    );
    expect(r.kept).toEqual([]);
    expect(r.problems.length).toBe(bad.length);
    expect(await readFile(join(dist, "index.html"), "utf8")).toBe("new page");
  });

  test("a site without a list, a broken list or no answer is a problem, not a throw", async () => {
    for (const list of [undefined, "<html>", "[]", "null", '{"_astro/a.js": 1}']) {
      const r = await keepPrevious(SITE, dist, live(list, {}));
      expect(r.kept).toEqual([]);
      expect(r.problems.length).toBe(1);
    }
    const down = (): Promise<Response> => Promise.reject(new TypeError("no route"));
    expect((await keepPrevious(SITE, dist, down)).problems[0]).toContain("no route");
  });

  test("a name from the live site cannot start a workflow command of its own", async () => {
    const r = await keepPrevious(SITE, dist, live({ "_astro/x\r\n::error::100%": sha("x") }, {}));
    expect(r.problems.map(warning)).toEqual([
      "::warning::not kept for the changeover: _astro/x%0D%0A::error::100%25: not a hashed file",
    ]);
  });

  test("the list names this build's hashed files only, so files are kept for one deploy", async () => {
    expect(await hashedFiles(dist)).toEqual({
      "_astro/same.abc.js": sha("same"),
      "artefacts/lexicon.new.bin": sha("new"),
    });
  });
});
