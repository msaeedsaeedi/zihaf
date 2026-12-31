// SPDX-License-Identifier: GPL-2.0-only
// The dependency-cruiser configuration, built from the rules table so that §5
// is written down once. Paths are the resolved files, relative to the
// repository, so a rule holds however the import is written.
//
// Node imports this file, so it uses erasable syntax only and no Bun API.

import type { IConfiguration, ICruiseOptions, IForbiddenRuleType } from "dependency-cruiser";
import { EXCEPTIONS, INTERNAL, LAYERS, PUBLISHED, TEST_PACKAGES } from "./rules.ts";

const NPM = "(^|/)node_modules/";
const KERNEL = "^packages/engine/src/kernel/";

/** A folder of the table as a pattern: "apps/*" matches every folder one level down. */
function folder(match: string, name = "[^/]+"): string {
  return `^${match.replace("*", name)}/`;
}

/** The test files under a folder pattern. */
function tests(under: string): string[] {
  return [`${under}tests?/`, `${under}.+/tests?/`, `${under}.+[.]test[.][cm]?[jt]sx?$`];
}

const WORKSPACE = LAYERS.map((l) => folder(l.match));

function layerRules(): IForbiddenRuleType[] {
  return LAYERS.flatMap((layer) => {
    const from = folder(layer.match);
    const rules: IForbiddenRuleType[] = [
      {
        name: `rule-${layer.rule}`,
        comment: `${layer.match} may depend on ${layer.may.join(" and ") || "no other package"} (§5 rule ${layer.rule})`,
        severity: "error",
        from: { path: folder(layer.match, "([^/]+)") },
        to: {
          path: WORKSPACE,
          pathNot: [
            folder(layer.match, "$1"),
            ...layer.may.map((dir) => folder(dir)),
            ...EXCEPTIONS.map((e) => `^${e.file.replaceAll(".", "[.]")}$`),
          ],
          // A relative import is the by-name rule's.
          dependencyTypesNot: ["local"],
        },
      },
    ];
    if (layer.npm === "tests") {
      const comment = `${layer.match} uses no npm package; its tests may use ${TEST_PACKAGES.join(", ")} (§5 rule ${layer.rule})`;
      const name = `rule-${layer.rule}-npm`;
      rules.push(
        {
          name,
          comment,
          severity: "error",
          from: { path: from, pathNot: tests(from) },
          to: { path: NPM },
        },
        {
          name,
          comment,
          severity: "error",
          from: { path: tests(from) },
          to: { path: NPM, pathNot: TEST_PACKAGES.map((p) => `${NPM}${p}/`) },
        },
      );
    }
    return rules;
  });
}

function exceptionRules(): IForbiddenRuleType[] {
  return EXCEPTIONS.map((e) => ({
    name: "rule-3-exception",
    comment: `only the tests of ${e.from} may import ${e.specifier} (§5 rule 3)`,
    severity: "error",
    from: { pathNot: [folder(e.to), ...tests(folder(e.from))] },
    to: { path: `^${e.file.replaceAll(".", "[.]")}$`, dependencyTypesNot: ["local"] },
  }));
}

export const FORBIDDEN: readonly IForbiddenRuleType[] = [
  ...layerRules(),
  ...exceptionRules(),
  {
    name: "rule-1-runtime",
    comment: "the engine does no I/O, so it imports no runtime module (§5 rule 1)",
    severity: "error",
    from: { path: folder("packages/engine"), pathNot: tests(folder("packages/engine")) },
    to: { dependencyTypes: ["core"] },
  },
  {
    name: "rule-1-kernel",
    comment: "the shell may use the kernel, never the reverse (§5 rule 1)",
    severity: "error",
    from: { path: KERNEL },
    to: { path: folder("packages/engine"), pathNot: KERNEL },
  },
  {
    name: "rule-5-internal",
    comment: "what is published may not import the engine's internal entry point (§5 rule 5)",
    severity: "error",
    from: {
      path: PUBLISHED.map((p) => `^${p.replaceAll(".", "[.]")}`),
      pathNot: PUBLISHED.flatMap((p) => (p.endsWith("/") ? tests(`^${p}`) : [])),
    },
    to: { path: `^${INTERNAL.replaceAll(".", "[.]")}$` },
  },
  {
    name: "by-name",
    comment: "packages import each other by name, never by relative path (AGENTS.md)",
    severity: "error",
    from: { path: "^((?:packages|apps|tools)/[^/]+|docs|research)/" },
    to: { pathNot: ["^$1/"], dependencyTypes: ["local"] },
  },
  {
    name: "resolvable",
    comment:
      "the import does not resolve: the package is not declared in package.json, not installed, or does not export it",
    severity: "error",
    from: {},
    // A module that a Vite plugin of ours writes is in no package; its types
    // are declared beside it, so the type check covers the name.
    to: { couldNotResolve: true, pathNot: "^virtual:zihaf-" },
  },
];

export const CONFIG: IConfiguration = {
  forbidden: [...FORBIDDEN],
  options: {
    // Type-only imports count as dependencies.
    tsPreCompilationDeps: true,
    // Installed packages, build output, and committed evidence (one folder
    // of it is a throwaway workspace with its own packages). Not "exclude",
    // which would also drop an import that leads into one of these folders.
    doNotFollow: {
      path: "(^|/)(node_modules|dist|build|coverage|[.]ssr|[.]turbo)/|^docs/evidence/",
    },
    // "add" extends the list of Node's own modules; the types ask for
    // "override" too, which would replace it.
    builtInModules: {
      add: ["bun", "bun:test", "bun:sqlite", "bun:ffi", "bun:jsc"],
    } as NonNullable<ICruiseOptions["builtInModules"]>,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
  },
};
