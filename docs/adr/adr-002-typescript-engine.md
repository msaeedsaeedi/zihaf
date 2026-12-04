---
id: ADR-002
title: "TypeScript engine (TypeScript 7)"
status: accepted
---

**Context.** Legacy was slow because of SQL lookups and enumeration of reading combinations, not because of its language.

**Decision.** TypeScript with no runtime dependencies; hot paths on typed arrays. From 0.3.0: TypeScript 7, whose compiler is a native Go port of the TypeScript 6 checker.

**Consequences.** One language and toolchain; no WASM bridge. Performance rests on algorithms and data layout, verified by benchmarks.

**Rejected.** Go or Rust compiled to WASM (bundle size, bridge, second toolchain).
