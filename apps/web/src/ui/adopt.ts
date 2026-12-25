// SPDX-License-Identifier: GPL-2.0-only
// A library's run-time CSS as a constructed stylesheet, which the site's
// Content-Security-Policy does not refuse, as it refuses a <style> element
// (§10, integrations/csp.ts). Returns what takes it away again.
export function adopt(css: string, doc: Document = document): () => void {
  const view = doc.defaultView;
  if (!view) return () => {};
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(css);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  return () => {
    doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((s) => s !== sheet);
  };
}
