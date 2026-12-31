// SPDX-License-Identifier: GPL-2.0-only
// The about page (WP-OPS-03) says who, why, what, the limits and how to
// write, and claims nothing the site does not do.
import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { ABOUT, About } from "../src/pages/About.tsx";

const words = ABOUT.flatMap((s) => [...(s.heading ? [s.heading] : []), ...s.paras.flat()]);
const en = words.map((w) => w.en).join("\n");
const ur = words.map((w) => w.ur).join("\n");
const html = renderToString(<About />);

describe("WP-OPS-03 the about page", () => {
  test("has its five parts, in this order", () => {
    expect(ABOUT.map((s) => s.id)).toEqual(["what", "why", "who", "limits", "contact"]);
  });

  test("names its builder, and gives the email before the report form and GitHub", () => {
    expect(en).toContain("Mohammad Saeed Saeedi");
    expect(ur).toContain("محمد سعید سعیدی");
    const email = html.indexOf('href="mailto:zihaf@msaeedsaeedi.com"');
    const issues = html.indexOf('href="https://github.com/msaeedsaeedi/zihaf/issues"');
    expect(email).toBeGreaterThan(-1);
    expect(issues).toBeGreaterThan(email);
  });

  test("says in both languages that it is free, has no warranty and can be wrong", () => {
    expect(en).toContain("free");
    expect(en).toContain("without any warranty");
    expect(en).toContain("can make mistakes");
    expect(ur).toContain("مفت");
    expect(ur).toContain("کوئی ضمانت نہیں");
    expect(ur).toContain("غلطی ہو سکتی ہے");
  });

  test("gives no accuracy figure, and claims no repairs, explanations, API or MCP", () => {
    expect(`${en}${ur}`).not.toMatch(/[%٪]|percent|فیصد/iu);
    expect(en).not.toMatch(
      /accura|repair|correct(s|ed) your|explain|explanation|\bAPI\b|\bMCP\b/iu,
    );
    expect(ur).not.toMatch(/درست کر دیتا|تشریح|وضاحت/u);
  });

  test("names nobody whose work it builds on, so that none seems to endorse it, and links to the credits", () => {
    expect(`${en}${ur}`).not.toMatch(/Asghar|Aruuz|Pritchett|اصغر|عروض ڈاٹ/iu);
    expect(html).toContain('href="/credits/"');
  });
});
