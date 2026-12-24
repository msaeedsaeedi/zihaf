# Size of an island: React and Preact

For ADR-042, which keeps ADR-018's choice. Measured once by hand on 24 December 2026: one button that counts its clicks, hydrated in the page body, bundled by esbuild 0.28.2 (`--bundle --minify`, production mode) and compressed with Node's brotli at its default quality.

| | Raw, bytes | Brotli, bytes |
|---|--:|--:|
| React and React DOM 19.3.1 | 222,843 | 59,388 |
| Preact 11.3.0 | 13,511 | 5,216 |

It shows the cost of the library alone, before any of the site's code. It says nothing about speed.

React:

```js
import {createRoot,hydrateRoot} from "react-dom/client";import {useState,createElement as h} from "react";function A(){const[a,b]=useState(0);return h("button",{onClick:()=>b(a+1)},a)}hydrateRoot(document.body,h(A))
```

Preact:

```js
import {hydrate,h} from "preact";import {useState} from "preact/hooks";function A(){const[a,b]=useState(0);return h("button",{onClick:()=>b(a+1)},a)}hydrate(h(A),document.body)
```
