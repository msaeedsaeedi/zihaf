// SPDX-License-Identifier: GPL-2.0-only

/** The script a page runs: the whole writing page, or a page's header. */
export type Entry = "home" | "page";

/** A page of the site as HTML, before the document around it. */
export interface Page {
  /** Its file in the build, and so its path. */
  readonly file: string;
  readonly entry: Entry;
  readonly title: string;
  /** The script that runs before the first paint. */
  readonly before: string;
  readonly body: string;
}
