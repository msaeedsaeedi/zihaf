# @zihaf/data

The data [`@zihaf/engine`](https://www.npmjs.com/package/@zihaf/engine) reads: the lexicon, the metre catalogue, and the model that guesses the weight of a word the lexicon lacks.

```bash
npm install @zihaf/engine @zihaf/data
```

```js
import { loadArtefacts } from "@zihaf/data";
import { createEngine } from "@zihaf/engine";

const engine = createEngine(await loadArtefacts());
console.log(engine.metre("hazaj-musamman-salim")?.id);
```

`loadArtefacts` reads the files from disk, in Node or Bun, and checks each against its SHA-256. In a browser, serve the files of `@zihaf/data/dist/` yourself: `version.json` names them, and `createEngine` takes the two `.bin` files as `Uint8Array` and the catalogue as parsed JSON.

Use the same version of both packages.

## Sources and licence

GPL-2.0-only. The lexicon is converted from the [Aruuz](https://github.com/sayedzeeshan/Aruuz) database by Sayed Zeeshan Asghar, and the catalogue starts from its metre definitions; both have since been corrected from published sources. See `NOTICE`.

`data/` has the tables the files are built from. The scripts that build them are in the [repository](https://github.com/msaeedsaeedi/zihaf/tree/main/packages/data).
