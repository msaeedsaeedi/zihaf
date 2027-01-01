# @zihaf/engine

Urdu taqti' (metrical scansion). Give it a misra or a poem; it finds the metres the words can be read in, and shows the weight of each word.

It has no dependencies and does no input or output of its own. It needs a lexicon and a metre catalogue, which are in [`@zihaf/data`](https://www.npmjs.com/package/@zihaf/data).

```bash
npm install @zihaf/engine @zihaf/data
```

```js
import { createEngine } from "@zihaf/engine";
import { loadArtefacts } from "@zihaf/data";

const engine = createEngine(await loadArtefacts());
const result = engine.scanLine("ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے");

console.log(result.level); // "fits"
for (const match of result.matches) console.log(match.metreId, match.cost);
```

- `scanLine` and `scanPoem` find the metre; `islah` says what keeps a misra out of one; `metres` lists the catalogue.
- The first match has the lowest cost. Several metres may fit, and a result may be wrong: it is a tool for a reader, not an authority.
- The engine never throws on text. It throws on a damaged lexicon or catalogue, and on a configuration value it does not know.

A new major version may break the API or the format of a result. A new minor version may change results, as words, rules and metres are corrected, so pin the exact version if you need the same results each time. The [interface reference](https://github.com/msaeedsaeedi/zihaf/blob/main/docs/reference/c-interface-reference.md) describes every option and field.

## Licence

GPL-2.0-only. Zihaf is an independent rebuild of [Aruuz](https://github.com/sayedzeeshan/Aruuz) by Sayed Zeeshan Asghar; its rules are derived from that engine. See `NOTICE`, and `LICENSE` for what the licence asks of a program that includes this package.
