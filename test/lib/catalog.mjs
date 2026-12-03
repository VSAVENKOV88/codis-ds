// The catalog side of the guards: the reference page "mock v2 + delta" (built here from the fixture, independent of
// the package's generator), a static http server with a CSP header for the built package, and the in-page collectors
// of the V3 comparison (tree, attributes, computed styles without custom properties, ::before/::after, geometry).
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { read, delta, expectedTokenDoc, expectedCssRules } from './mock-model.mjs';
import { serializeRules } from './css.mjs';

export const STATE_SELECTOR = '#components .cat-st, #components .cat-mx > button, #components .cat-mx > a';
// The examples section (catalog-src/ex.html: screens assembled from the components) is compared whole, one root per
// example (K5, ds-0b1).
export const EX_IDS = ['ex-a', 'ex-b', 'ex-c'];
// Containers the mock catalog script fills (K2); ct-person is checked against D3.5/D3.6 separately.
export const GEN_IDS = ['tok-total', 'tok-colors', 'ct-dark', 'ct-light', 'ty-app', 'ty-site', 'ty-font', 'sp-space', 'sp-h', 'rad',
  'sh-dark', 'sh-light', 'mo', 'zl', 'ava-persons'];
// Custom properties that components read and the page sets on the element itself or an ancestor (README "Person
// colours", "Themes", "Avatar stack"): inputs of the components, not tokens — never declared in tokens.css, empty on
// :root (K10, ds-0b1; --cd-ava-gap ds-0c).
export const INPUT_PROPS = ['--cd-p', '--cd-pon', '--cd-zoom', '--cd-ava-gap'];
export const CATALOG_CSP = "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'none'; base-uri 'none'";

// Icon placeholders of the mock sources, expanded as mock-v2/build.mjs does.
export const icons = (s) => s.replace(/\{\{i:([\w-]+)(?::([\w-]+))?\}\}/g, (_, n, a) =>
  '<svg class="i' + (a ? (/^\d+$/.test(a) ? ' i-' + a : ' cd-' + a) : '') + '"><use href="#i-' + n + '"/></svg>');

// Mock v2 catalog assembled as mock-v2/build.mjs does (without its sprite, G7), on the token table and components.css
// of mock + delta; its script runs in the browser. applyCatalogDelta then edits the DOM by delta.catalog.
export function mockCatalogHtml() {
  const { comp, base } = expectedCssRules();
  return '<!doctype html>\n<html lang="ru" data-cd-theme="dark">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>mock</title>\n' +
    '<script type="application/json" id="cd-tokens">\n' + JSON.stringify(expectedTokenDoc()) + '\n</script>\n' + read('tokens-gen.part') +
    '<style>\n' + serializeRules(base) + serializeRules(comp) + read('catalog.css') + '</style>\n</head>\n<body>\n' +
    icons(['head', 'comp1', 'comp2', 'comp3', 'comp4', 'ex'].map((p) => read('catalog.' + p + '.html')).join('')) +
    '\n<script>\n' + read('map.js.part') + '\n</script>\n<script>\n' + catalogScript() + '\n</script>\n</body>\n</html>\n';
}

// The mock catalog script with delta.catalog.scriptReplace applied (each replacement must match once).
function catalogScript() {
  let s = read('catalog.js.part');
  for (const r of delta.catalog.scriptReplace || []) {
    if (s.split(r.from).length !== 2) throw new Error(`delta ${r.id}: script text not found once`);
    s = s.replace(r.from, r.to);
  }
  return s;
}

// Runs in the page: delta.catalog applied to the mock DOM (markupPon, renameProps, remove, insert: new states after
// the one element their selector finds).
export function applyCatalogDelta(c) {
  const p = c.markupPon;
  for (const el of document.querySelectorAll('[style*="--p:var(--cd-person-"]')) {
    if (!p.classes.some((k) => el.classList.contains(k))) continue;
    const st = el.getAttribute('style');
    if (/--pon:/.test(st)) continue;
    el.setAttribute('style', st.replace(/--p:var\(--cd-person-(\d+)\)/, (m, n) => p.to.replaceAll('{n}', n)));
  }
  // K10 (ds-0b1): the custom properties of the components carry their --cd-* names in the markup too.
  const ren = Object.entries(c.renameProps?.props || {});
  for (const el of document.querySelectorAll('[style]')) {
    let st = el.getAttribute('style');
    for (const [from, to] of ren) st = st.replace(new RegExp('(?<![\\w-])' + from + '(?![\\w-])', 'g'), to);
    if (st !== el.getAttribute('style')) el.setAttribute('style', st);
  }
  for (const r of c.remove) {
    for (const el of document.querySelectorAll(r.selector)) {
      if (r.textStartsWith && !el.textContent.trim().startsWith(r.textStartsWith)) continue;
      if (r.attribute) { el.removeAttribute(r.attribute); continue; }
      // A removed inline mark or caption takes the white space before it, as an edit of the source would.
      const prev = el.previousSibling;
      if (prev && prev.nodeType === 3) prev.data = prev.data.replace(/\s+$/, '');
      el.remove();
    }
  }
  for (const x of c.insert || []) {
    const at = document.querySelectorAll(x.after);
    if (at.length !== 1) throw new Error(`delta ${x.id}: ${at.length} elements match ${x.after}, expected 1`);
    at[0].insertAdjacentHTML('afterend', x.html);
  }
}

// Runs in the page: pauses every animation at its start, so computed styles do not depend on the moment of reading.
export function freezeAnimations() {
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = 0; }
}

// Runs in the page. For every root (states by selector, or containers by id) the elements of its subtree in
// document order (a state figure without its figcaption); per element: path, tag, attributes without id, own text,
// and hashes of the computed style, ::before and ::after (all properties of the engine except custom properties
// --*), geometry relative to the root — except for <use>, whose box is the drawn icon (its form is not compared,
// D3.9). `detail` (["<root>|<path>"]) returns the full property lists instead.
export function collect(arg) {
  const roots = arg.ids ? arg.ids.map((id) => document.getElementById(id)) : [...document.querySelectorAll(arg.selector)];
  const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36) + ':' + s.length; };
  const props = (cs) => { const o = []; for (let i = 0; i < cs.length; i++) { const n = cs[i]; if (!n.startsWith('--')) o.push(n + ': ' + cs.getPropertyValue(n)); } return o.sort(); };
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return roots.map((root, ri) => {
    if (!root) return null;
    const rr = root.getBoundingClientRect();
    const els = [];
    (function walk(el, path) {
      els.push([el, path]);
      let k = 0;
      for (const c of el.children) { if (el === root && c.tagName === 'FIGCAPTION') continue; walk(c, path + '/' + k++); }
    })(root, '');
    return els.map(([el, path]) => {
      const attrs = [...el.attributes].filter((a) => a.name !== 'id').map((a) => a.name + '="' + a.value + '"').sort().join(' ');
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('');
      const b = el.getBoundingClientRect();
      const geo = el.tagName.toLowerCase() === 'use' ? 'icon' : [b.left - rr.left, b.top - rr.top, b.width, b.height].map(r3).join(',');
      const st = [props(getComputedStyle(el)), props(getComputedStyle(el, '::before')), props(getComputedStyle(el, '::after'))];
      const o = { path, tag: el.tagName.toLowerCase(), attrs, text, geo };
      if (arg.detail && arg.detail.includes(ri + '|' + path)) o.full = st;
      else o.h = st.map((x) => hash(x.join(';')));
      return o;
    });
  });
}

// Compares two results of collect(); returns differences "<label> <path>: what: expected / got" and the keys
// "<root>|<path>" whose computed styles differ (for a detail pass).
export function compareCollected(want, got, label) {
  const diffs = [], styleKeys = [];
  for (let i = 0; i < Math.max(want.length, got.length); i++) {
    const a = want[i], b = got[i], L = label(i);
    if (!a || !b) { diffs.push(`${L}: ${a ? 'missing in the package' : 'not in the mock'}`); continue; }
    if (a.length !== b.length) { diffs.push(`${L}: ${b.length} elements, mock ${a.length}`); continue; }
    for (let k = 0; k < a.length; k++) {
      const x = a[k], y = b[k], at = `${L} ${x.path || '(root)'} <${x.tag}>`;
      if (x.tag !== y.tag) diffs.push(`${at}: tag mock ${x.tag} / package ${y.tag}`);
      if (x.attrs !== y.attrs) diffs.push(`${at}: attributes mock ${x.attrs} / package ${y.attrs}`);
      if (x.text !== y.text) diffs.push(`${at}: text mock ${JSON.stringify(x.text)} / package ${JSON.stringify(y.text)}`);
      if (x.geo !== y.geo) diffs.push(`${at}: geometry mock ${x.geo} / package ${y.geo}`);
      if (x.h && y.h && x.h.join() !== y.h.join()) styleKeys.push(i + '|' + x.path);
    }
  }
  return { diffs, styleKeys };
}

// Property-level differences of the detail pass.
export function styleDiffs(want, got, keys, label) {
  const out = [];
  const find = (res, key) => { const [i, p] = key.split('|'); return res[+i].find((e) => e.path === p); };
  for (const key of keys) {
    const a = find(want, key), b = find(got, key);
    ['', '::before', '::after'].forEach((pe, j) => {
      const ma = new Map(a.full[j].map((s) => s.split(/: (.*)/s).slice(0, 2))), mb = new Map(b.full[j].map((s) => s.split(/: (.*)/s).slice(0, 2)));
      for (const n of new Set([...ma.keys(), ...mb.keys()])) {
        if (ma.get(n) !== mb.get(n)) out.push(`${label(+key.split('|')[0])} ${key.split('|')[1] || '(root)'} <${a.tag}>${pe} ${n}: mock ${ma.get(n)} / package ${mb.get(n)}`);
      }
    });
  }
  return out;
}

// Static file server for a built package directory (dist/, catalog/, plus extra in-memory pages); every response
// carries the given CSP header. Returns { url, close }.
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json' };
export function serve(dir, csp, pages = {}) {
  const server = createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const headers = csp ? { 'Content-Security-Policy': csp } : {};
    if (pages[u] != null) { res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' }); res.end(pages[u]); return; }
    const f = normalize(join(dir, u));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404, headers); res.end(); return; }
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((c) => server.close(c)) })));
}

export { delta };
