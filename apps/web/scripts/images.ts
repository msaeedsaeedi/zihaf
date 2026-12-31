// SPDX-License-Identifier: GPL-2.0-only
// Draws the picture shown under a shared link and the site's icons
// (WP-OPS-03) into public/, with the site's own fonts and colours:
// `bun run --cwd apps/web images`. Needs Chrome (CHROME= to choose one). Not
// run in CI: run it again when the name, the fonts or the colours change.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "@zihaf/data/cdp";
import { ICON, SHARE_IMAGE, TOUCH_ICON } from "../integrations/search.ts";
import { FOOT, SHER } from "../src/pages/help-example.ts";

const ROOT = join(import.meta.dir, "..");
const PUBLIC = join(ROOT, "public");

const font = async (family: string, file: string): Promise<string> => {
  const data = (await readFile(join(ROOT, "src", "fonts", file))).toString("base64");
  return `@font-face { font-family: ${family}; font-weight: 400 700; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
};
const HEAD = `<!doctype html><html lang="ur" dir="rtl"><meta charset="utf-8"><style>
${await font("Nastaliq", "NotoNastaliqUrdu-wght.woff2")}
${await font("Hanken", "HankenGrotesk-latin-wght.woff2")}
${await readFile(join(ROOT, "src", "styles", "tokens.css"), "utf8")}
* { box-sizing: border-box; margin: 0; }
body { width: 100vw; height: 100vh; overflow: hidden; font-family: Nastaliq; color: var(--ink); }
`;

const share = `${HEAD}
body { background: var(--page); display: grid; grid-template-rows: auto 1fr auto; padding: 24px 72px 28px; }
.name { display: flex; justify-content: space-between; align-items: center; }
.name b { font-size: 68px; line-height: 2; font-weight: 600; color: var(--act); }
.name span { font: 600 44px Hanken; color: var(--soft); }
.verse { align-self: center; text-align: center; }
.verse p { font-size: 58px; line-height: 2.5; white-space: nowrap; }
.feet { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-top: 26px; }
.feet i { font-style: normal; font-size: 32px; line-height: 2.5; border-radius: 14px; padding-bottom: 8px; }
.say { display: flex; justify-content: space-between; align-items: center; color: var(--soft); }
.say span { font-size: 28px; line-height: 2.2; }
.say span:last-child { font: 400 27px Hanken; }
</style>
<div class="name"><b>زحاف</b><span dir="ltr">Zihaf</span></div>
<div class="verse"><p>${SHER[0]}</p><div class="feet">${["a", "b", "c", "d"]
  .map((f) => `<i style="background: var(--foot-${f})">${FOOT.ur}</i>`)
  .join("")}</div></div>
<div class="say"><span>اردو شعر کا وزن دیکھیں</span><span dir="ltr">See the metre of Urdu verse</span></div>`;

/** The first letter of the name: a whole word cannot be read at a tab's size. */
const icon = (round: boolean): string => `${HEAD}
body { background: var(--act); display: grid; place-items: center; ${round ? "border-radius: 22vw;" : ""} }
svg { width: 100vw; height: 100vh; }
text { font: 700 86px Nastaliq; fill: var(--on-act); }
</style><svg viewBox="0 0 100 100"><text id="t" x="0" y="0">ز</text></svg>
<script>document.fonts.load("700 86px Nastaliq", "ز").then(() => {
  // Centred by its ink: the font's own box leaves room for tall words.
  const c = document.createElement("canvas").getContext("2d");
  c.font = "700 86px Nastaliq";
  c.direction = "ltr";
  const m = c.measureText("ز");
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const t = document.getElementById("t");
  t.setAttribute("direction", "ltr");
  t.setAttribute("x", 50 - w / 2 + m.actualBoundingBoxLeft);
  t.setAttribute("y", 50 - h / 2 + m.actualBoundingBoxAscent);
});</script>`;

const cdp = await launch();
try {
  const draw = async (html: string, file: string, width: number, height: number) => {
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const attached = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const session = attached["sessionId"] as string;
    const send = (method: string, params: Record<string, unknown> = {}) =>
      cdp.send(method, params, session);
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    const { frameTree } = (await send("Page.getFrameTree")) as {
      frameTree: { frame: { id: string } };
    };
    await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
    await send("Runtime.evaluate", {
      expression: "document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 200)))",
      awaitPromise: true,
    });
    const { data } = (await send("Page.captureScreenshot", { format: "png" })) as { data: string };
    await writeFile(join(PUBLIC, file), Buffer.from(data, "base64"));
    await cdp.send("Target.closeTarget", { targetId });
  };
  await draw(share, SHARE_IMAGE.file, SHARE_IMAGE.width, SHARE_IMAGE.height);
  await draw(icon(true), ICON.file, ICON.size, ICON.size);
  // iOS rounds the corners itself, and fills clear ones with black.
  await draw(icon(false), TOUCH_ICON.file, TOUCH_ICON.size, TOUCH_ICON.size);
  console.log(`${SHARE_IMAGE.file}, ${ICON.file} and ${TOUCH_ICON.file} in public/`);
} finally {
  await cdp.close();
}
