// Load urdubahr.com's scansion engine into an isolated vm context, for a one-off comparison.
// ub_engine.js is NOT in this repository: the site states no licence, so its code is never committed.
// To recreate it, save the page and copy two pieces of its first inline <script> into a local file:
// the `var HYP_COSTS = ...` line, and the block that starts with the comment
// "Urdu scansion engine — rules from Pritchett & Khaliq" and ends at its closing `})(this);`.
// The engine needs no DOM and makes no network requests.
import fs from 'node:fs'; import vm from 'node:vm';
export function loadUB(path) {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path, 'utf8'), ctx, { filename: 'ub_engine.js' });
  if (!ctx.Scan) throw new Error('Scan not exported');
  return ctx.Scan;
}
