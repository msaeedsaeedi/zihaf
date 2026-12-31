// SPDX-License-Identifier: GPL-2.0-only
// #166: a deploy keeps the content-hashed files of the version it replaces,
// so an old page or manifest the edge still serves finds them, and first puts
// its own files online under the old pages, so a new page finds them too.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { servedFiles } from "../integrations/data-artefacts.ts";
import { headersFor, parseHeaders } from "../integrations/headers.ts";
import { keepPrevious, warning } from "../scripts/keep-previous.ts";

const SITE = "https://zihaf.test";
/** `public/_headers`, before the build adds its policy. */
const RULES = "/version.json\n  Cache-Control: no-cache\n";
const sha = (s: string): string => createHash("sha256").update(s).digest("hex");

let root = "";
let dist = "";
let stage = "";
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "zihaf-keep-"));
  dist = join(root, "dist");
  stage = join(root, "stage");
  await mkdir(dist);
  await mkdir(join(dist, "assets"));
  await mkdir(join(dist, "artefacts"));
  await writeFile(join(dist, "index.html"), "new page");
  await writeFile(join(dist, "assets", "same.abc.js"), "same");
  await writeFile(join(dist, "artefacts", "lexicon.new.bin"), "new");
});
afterEach(() => rm(root, { recursive: true }));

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
    const old = { "assets/page.old.js": "old js", "artefacts/lexicon.old.bin": "old lexicon" };
    const list = {
      "assets/same.abc.js": sha("same"),
      ...Object.fromEntries(Object.entries(old).map(([k, v]) => [k, sha(v)])),
    };
    const r = await keepPrevious(SITE, dist, stage, RULES, live(list, old));
    expect(r.kept).toEqual(Object.keys(old).sort());
    for (const [path, body] of Object.entries(old))
      expect(await readFile(join(dist, path), "utf8")).toBe(body);
    expect(await readFile(join(dist, "assets", "same.abc.js"), "utf8")).toBe("same");
  });

  test("a file that is missing or is not what the list says is left out and named", async () => {
    const list = { "assets/a.js": sha("a"), "assets/b.js": sha("b"), "assets/c.js": sha("c") };
    const r = await keepPrevious(
      SITE,
      dist,
      stage,
      RULES,
      live(list, { "assets/b.js": "changed", "assets/c.js": "c" }),
    );
    expect(r.kept).toEqual(["assets/c.js"]);
    expect(r.problems.length).toBe(2);
    expect((await readdir(join(dist, "assets"))).sort()).toEqual(["c.js", "same.abc.js"]);
  });

  test("a path that is not a hashed file or a page is refused, whatever the list says", async () => {
    const bad = [
      "_headers",
      "files.json",
      "metres/../../evil.html",
      "artefacts/x/index.html",
      "../evil.js",
      "assets/../../evil.js",
      "assets/x/y.js",
      "/etc/x",
      "assets/..",
    ];
    const list = Object.fromEntries(bad.map((p) => [p, sha("x")]));
    const r = await keepPrevious(
      SITE,
      dist,
      stage,
      RULES,
      live(list, Object.fromEntries(bad.map((p) => [p, "x"]))),
    );
    expect(r.kept).toEqual([]);
    expect(r.problems.length).toBe(bad.length);
    expect(await readFile(join(dist, "index.html"), "utf8")).toBe("new page");
  });

  test("a site without a list, a broken list or no answer is a problem, not a throw", async () => {
    for (const list of [undefined, "<html>", "[]", "null", '{"assets/a.js": 1}']) {
      const r = await keepPrevious(SITE, dist, stage, RULES, live(list, {}));
      expect(r.kept).toEqual([]);
      expect(r.problems.length).toBe(1);
    }
    const down = (): Promise<Response> => Promise.reject(new TypeError("no route"));
    expect((await keepPrevious(SITE, dist, stage, RULES, down)).problems[0]).toContain("no route");
  });

  test("a name from the live site cannot start a workflow command of its own", async () => {
    const r = await keepPrevious(
      SITE,
      dist,
      stage,
      RULES,
      live({ "assets/x\r\n::error::100%": sha("x") }, {}),
    );
    expect(r.problems.map(warning)).toEqual([
      "::warning::not kept for the changeover: assets/x%0D%0A::error::100%25: not a file of the site",
    ]);
  });

  test("the list names every file the site serves, with its SHA-256", async () => {
    await writeFile(join(dist, "_headers"), "not served");
    await writeFile(join(dist, "files.json"), "an earlier list");
    expect(await servedFiles(dist)).toEqual({
      "assets/same.abc.js": sha("same"),
      "artefacts/lexicon.new.bin": sha("new"),
      "index.html": sha("new page"),
    });
  });
});

describe("the changeover version: the old pages with both versions' files", () => {
  const old: Record<string, string> = {
    "assets/page.old.js": "old js",
    "assets/same.abc.js": "same",
    "index.html": "<script>old()</script>",
    "metres/a-b/index.html": "old metre page",
    "sw.js": "old worker",
    "version.json": "old manifest",
  };
  const list = Object.fromEntries(Object.entries(old).map(([k, v]) => [k, sha(v)]));
  const filesIn = async (dir: string): Promise<Record<string, string>> => {
    const names = await readdir(dir, { recursive: true, withFileTypes: true });
    const files = names.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
    return Object.fromEntries(
      await Promise.all(
        files.map(async (f) => [f.slice(dir.length + 1), await readFile(f, "utf8")] as const),
      ),
    );
  };
  const exists = (path: string): Promise<boolean> =>
    readdir(path).then(
      () => true,
      () => false,
    );

  test("has the old pages, every hashed file of both, the headers and the old list", async () => {
    await writeFile(join(dist, "_headers"), "the build's headers");
    const r = await keepPrevious(SITE, dist, stage, RULES, live(list, old));
    expect(r).toEqual({ kept: ["assets/page.old.js"], problems: [], staged: true });
    const { _headers, ...rest } = await filesIn(stage);
    expect(_headers).toStartWith(RULES);
    expect(rest).toEqual({
      ...old,
      "artefacts/lexicon.new.bin": "new",
      "files.json": JSON.stringify(list),
    });
    // The build itself gets the old hashed file, and no old page.
    expect(await filesIn(dist)).toEqual({
      "assets/page.old.js": "old js",
      "assets/same.abc.js": "same",
      "artefacts/lexicon.new.bin": "new",
      "index.html": "new page",
      _headers: "the build's headers",
    });
  });

  test("its policy allows the old pages' inline scripts, not only the new pages'", async () => {
    await writeFile(join(dist, "index.html"), "<script>new()</script>");
    await keepPrevious(SITE, dist, stage, RULES, live(list, old));
    const policy = headersFor(
      parseHeaders(await readFile(join(stage, "_headers"), "utf8")),
      "/",
    ).get("content-security-policy");
    const hash = createHash("sha256").update("old()").digest("base64");
    expect(policy).toContain(`script-src 'self' 'sha256-${hash}'`);
  });

  test("is not made when any old file is missing or changed, and the run says why", async () => {
    for (const path of ["metres/a-b/index.html", "assets/page.old.js"]) {
      for (const body of [undefined, "changed"]) {
        const files = { ...old };
        delete files[path];
        if (body !== undefined) files[path] = body;
        await rm(join(dist, "assets", "page.old.js"), { force: true });
        const r = await keepPrevious(SITE, dist, stage, RULES, live(list, files));
        expect(r.staged).toBe(false);
        expect(r.problems.some((p) => p.startsWith(`${path}: `))).toBe(true);
        expect(await exists(stage)).toBe(false);
      }
    }
  });

  test("is not made from a list without pages, as versions before it wrote, and says so", async () => {
    const hashed = { "assets/page.old.js": sha("old js") };
    const r = await keepPrevious(SITE, dist, stage, RULES, live(hashed, old));
    expect(r.kept).toEqual(["assets/page.old.js"]);
    expect(r.staged).toBe(false);
    expect(r.problems).toEqual(["files.json of the live site lists no home page"]);
    expect(await exists(stage)).toBe(false);
  });

  test("is not needed, and is no problem, when the build has no file under a new name", async () => {
    await rm(join(dist, "artefacts", "lexicon.new.bin"));
    const r = await keepPrevious(SITE, dist, stage, RULES, live(list, old));
    expect(r).toEqual({ kept: ["assets/page.old.js"], problems: [], staged: false });
    expect(await exists(stage)).toBe(false);
  });

  test("is made for a new file with a plain name too, such as a picture, but holds no new page", async () => {
    await rm(join(dist, "artefacts", "lexicon.new.bin"));
    await mkdir(join(dist, "help"));
    await writeFile(join(dist, "help", "index.html"), "new help page");
    await writeFile(join(dist, "help", "shot.webp"), "picture");
    const r = await keepPrevious(SITE, dist, stage, RULES, live(list, old));
    expect(r).toEqual({ kept: ["assets/page.old.js"], problems: [], staged: true });
    const { _headers, ...rest } = await filesIn(stage);
    expect(rest).toEqual({
      ...old,
      "help/shot.webp": "picture",
      "files.json": JSON.stringify(list),
    });
  });

  test("one left from an earlier run is removed, whatever happens next", async () => {
    await mkdir(stage);
    await writeFile(join(stage, "files.json"), "stale");
    await keepPrevious(SITE, dist, stage, RULES, live(undefined, {}));
    expect(await exists(stage)).toBe(false);
  });
});
