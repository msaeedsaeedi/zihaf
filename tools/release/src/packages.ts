// SPDX-License-Identifier: GPL-2.0-only
// The packages published to npm (WP-OPS-06, FR-DEV-01). Everything else in
// the workspace stays private, and so do the workspace's own manifests: only
// the folders made here can be published.

/** One published package. */
export interface Published {
  readonly name: string;
  /** Its workspace folder. */
  readonly dir: string;
  readonly description: string;
  readonly keywords: readonly string[];
  /** The source file the package's own name resolves to; none for a command. */
  readonly entry?: string;
  /** Source files compiled besides the entry, with what they import. */
  readonly files?: readonly string[];
  readonly bin?: Readonly<Record<string, string>>;
  /** Whether it carries the artefacts and the tables they are built from. */
  readonly data?: true;
}

export const PUBLISHED: readonly Published[] = [
  {
    name: "@zihaf/engine",
    dir: "packages/engine",
    description: "Urdu taqti' (metrical scansion): finds the metre of a misra or a poem.",
    keywords: ["urdu", "poetry", "prosody", "scansion", "taqti", "aruz", "behr"],
    entry: "public.ts",
  },
  {
    name: "@zihaf/data",
    dir: "packages/data",
    description: "The lexicon, metre catalogue and unknown-word model that @zihaf/engine reads.",
    keywords: ["urdu", "lexicon", "poetry", "prosody", "metre"],
    entry: "artefacts.ts",
    data: true,
  },
  {
    name: "@zihaf/cli",
    dir: "apps/cli",
    description: "The zihaf command: Urdu taqti' (metrical scansion) in the terminal.",
    keywords: ["urdu", "poetry", "prosody", "scansion", "taqti", "cli"],
    files: ["main.ts"],
    bin: { zihaf: "main.ts" },
  },
];
