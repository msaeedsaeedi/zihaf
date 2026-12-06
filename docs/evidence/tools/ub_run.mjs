// Usage: node ub_run.mjs ub_engine.js CORPUS.json OUT.jsonl   (corpus: [{id, lines:[...]}])
import fs from 'node:fs'; import { loadUB } from './ub_load.mjs';
const [eng, corpus, out] = process.argv.slice(2);
const S = loadUB(eng); const fd = fs.openSync(out, 'w');
for (const g of JSON.parse(fs.readFileSync(corpus, 'utf8'))) g.lines.forEach((text, li) => {
  const t = performance.now(); let rec = { ghazal: g.id, li, text };
  try { const r = S.scanLine(text);
    rec.status = r.status; rec.fits = r.fits.slice(0, 6).map(f => [String(f.meter.id), +f.c.toFixed(2)]);
    rec.near = (r.near || []).map(n => [String(n.meter.id), n.cost]);
  } catch (e) { rec.error = String(e).slice(0, 200); }
  rec.ms = +(performance.now() - t).toFixed(2); fs.writeSync(fd, JSON.stringify(rec) + '\n');
});
