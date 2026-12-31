// SPDX-License-Identifier: GPL-2.0-only
// The packages published to npm (WP-OPS-06, FR-DEV-01, ADR-052). What each is
// (its description, keywords, entry point and command) is in its own
// package.json. Everything else in the workspace stays private, and so do the
// workspace's own manifests: only the folders made here can be published.

/** One published package. */
export interface Published {
  /** Its workspace folder. */
  readonly dir: string;
  /** Whether it carries the artefacts and the tables they are built from. */
  readonly data?: true;
}

export const PUBLISHED: readonly Published[] = [
  { dir: "packages/engine" },
  { dir: "packages/data", data: true },
  { dir: "apps/cli" },
];
