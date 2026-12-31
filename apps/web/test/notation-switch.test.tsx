// SPDX-License-Identifier: GPL-2.0-only
// The way weights are written, chosen from the tools' menu itself (#142).
import { afterEach, describe, expect, test } from "bun:test";
import { Menu } from "@base-ui/react/menu";
import { renderToStaticMarkup } from "react-dom/server";
import { notation, setNotation } from "../src/prefs.ts";
import { NotationItems } from "../src/taqti/Tools.tsx";

afterEach(() => setNotation("digits"));

describe("#142: 2 1 or = - from the menu", () => {
  test("both ways are there as a choice of one, named", () => {
    const html = renderToStaticMarkup(
      <Menu.Root open>
        <NotationItems />
      </Menu.Root>,
    );
    expect(html.match(/role="menuitemradio"/g)).toHaveLength(2);
    expect(html).toContain("2 1");
    expect(html).toContain("= -");
    // The page is built with digits, whatever the reader chose.
    expect(html.match(/aria-checked="true"[^>]*>|<[^>]*aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain("وزن کی علامت");
  });
  test("the choice is one for the whole page", () => {
    setNotation("marks");
    expect(notation.value).toBe("marks");
  });
});
