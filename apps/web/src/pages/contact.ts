// SPDX-License-Identifier: GPL-2.0-only
// Who runs the site and where to write, for the pages that say so.
import type { Words } from "./prose.tsx";

export const REPO = "https://github.com/msaeedsaeedi/zihaf";

const EMAIL = "zihaf@msaeedsaeedi.com";
export const email: Words = { ur: EMAIL, en: EMAIL, href: `mailto:${EMAIL}` };

export const builder: Words = {
  ur: "محمد سعید سعیدی",
  en: "Mohammad Saeed Saeedi",
  href: "https://msaeedsaeedi.com",
};
