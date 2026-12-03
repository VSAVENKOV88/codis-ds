// K12 (ds-0b1, closure G3): a component in a canvas frame looks as in the catalog. The frame of the CoDis canvas
// loads tokens.css and components.css of the package on top of the compiled Tailwind preflight of its template
// (test/fixtures/frame/, plus html,body,#root{margin:0;padding:0}), without base.css. Three pages of the built
// catalog's markup, in Chromium and WebKit:
// - frame (a): the catalog page with base.css replaced by the preflight, its <html> without data-cd-theme (the frame
//   template has none: the dark theme of :root, owner 2026-12-03 answer 1);
// - frame (b): (a) with every Lucide icon in the markup of lucide-react, as the frame template draws it
//   (<svg width="24" height="24" stroke="currentColor" stroke-width="2" … class="lucide lucide-<name> …">, the other
//   classes of the catalog icon kept); icons that are not from Lucide stay as in the catalog;
// - reference: the catalog page with components.css = mock v2 + delta without the frame contract (delta entries
//   marked "frame"), i.e. the approved look before this cell.
// For every element of the 253 states and of the examples that is a component element (a cd-* class) or inside one:
// font-family, font-size, line-height, font-weight, letter-spacing and color of the frames equal the catalog (color
// not for an Indicator or Divider outside other components, see visible()); for an
// svg also width, height, fill, stroke, stroke-width (its children are the icon's drawing, not compared). The catalog
// equals the reference on every computed property of every element (the frame contract changes nothing on a CoDis
// page).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve, STATE_SELECTOR, EX_IDS, freezeAnimations, collect, compareCollected, styleDiffs } from './lib/catalog.mjs';
import { expectedCssRules } from './lib/mock-model.mjs';
import { serializeRules } from './lib/css.mjs';

const v = verdict('frame-page');
const INHERITED = ['font-family', 'font-size', 'line-height', 'font-weight', 'letter-spacing', 'color'];
const SVG = ['width', 'height', 'fill', 'stroke', 'stroke-width'];
const dir = tmp('k12');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const html = readFileSync(join(dir, 'catalog', 'index.html'), 'utf8');
  const baseLink = '<link rel="stylesheet" href="../dist/base.css">', compLink = '<link rel="stylesheet" href="../dist/components.css">';
  v.check(html.includes(baseLink) && html.includes(compLink), 'catalog links are not as expected');
  mkdirSync(join(dir, 'frame'));
  writeFileSync(join(dir, 'frame', 'preflight.css'), readFileSync(join(ROOT, 'test', 'fixtures', 'frame', 'tailwind-preflight-3.4.19.css')));
  const frameA = html.replace('<html lang="ru" data-cd-theme="dark">', '<html lang="ru">').replace(baseLink, '<link rel="stylesheet" href="../frame/preflight.css"><style>html,body,#root{margin:0;padding:0}</style>');
  const sprite = readFileSync(join(ROOT, 'catalog-src', 'sprite.svg'), 'utf8');
  const symbols = new Map([...sprite.matchAll(/<symbol\b[^>]*\bid="([\w-]+)"[^>]*\bdata-src="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g)].map(([, id, src, inner]) => [id, { src, inner }]));
  let lucide = 0;
  const frameB = frameA.replace(/<svg class="i((?: [\w-]+)*)"><use href="#([\w-]+)"\/><\/svg>/g, (m, rest, id) => {
    const s = symbols.get(id);
    if (!s || !s.src.startsWith('lucide:')) return m;
    lucide++;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      `stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-${s.src.slice(7)}${rest}">${s.inner}</svg>`;
  });
  v.check(lucide > 100, `only ${lucide} icons turned into lucide-react markup`);
  const { comp, errs } = expectedCssRules({ withoutFrame: true });
  for (const e of errs) v.fail(e);
  writeFileSync(join(dir, 'frame', 'components.ref.css'), serializeRules(comp));
  const ref = html.replace(compLink, '<link rel="stylesheet" href="../frame/components.ref.css">');
  for (const [f, t] of [['frame-a.html', frameA], ['frame-b.html', frameB], ['ref.html', ref]]) writeFileSync(join(dir, 'catalog', f), t);
  const srv = await serve(dir, null);
  const pw = await import('playwright');
  // Runs in the page: per root, the component elements (cd-* class or inside one) with the listed properties.
  const visible = ({ selector, ids, props, svgProps }) => {
    const roots = [...document.querySelectorAll(selector)].concat(ids.map((id) => document.getElementById(id)));
    return roots.map((root) => {
      const out = [];
      (function walk(el, path, inside) {
        const comp = inside || [...el.classList].some((c) => c.startsWith('cd-'));
        const svg = el.tagName.toLowerCase() === 'svg';
        if (comp) {
          const cs = getComputedStyle(el);
          // Outside other components an Indicator draws in the colour of its context (currentColor: catalog Indicator,
          // a dot in an accent row) and a Divider draws no colour: their color is the page's, not compared.
          const own = inside || !(el.classList.contains('cd-ind') || el.classList.contains('cd-div')) ? props : props.filter((p) => p !== 'color');
          out.push([path, el.tagName.toLowerCase() + '.' + [...el.classList].join('.'), (svg ? own.concat(svgProps) : own).map((p) => p + ': ' + cs.getPropertyValue(p))]);
        }
        if (svg) return;
        let k = 0;
        for (const c of el.children) { if (el === root && c.tagName === 'FIGCAPTION') continue; walk(c, path + '/' + k++, comp); }
      })(root, '', false);
      return out;
    });
  };
  try {
    for (const engine of ['chromium', 'webkit']) {
      const browser = await pw[engine].launch();
      try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const read = async (f, fn, arg) => {
          const p = await ctx.newPage();
          const errors = [];
          p.on('pageerror', (e) => errors.push(e.message));
          await p.goto(srv.url + '/catalog/' + f, { waitUntil: 'load' });
          await p.evaluate(freezeAnimations);
          const r = await p.evaluate(fn, arg);
          for (const e of errors) v.fail(`${engine} ${f}: ${e}`);
          await p.close();
          return r;
        };
        const arg = { selector: STATE_SELECTOR, ids: EX_IDS, props: INHERITED, svgProps: SVG };
        const cat = await read('index.html', visible, arg);
        for (const f of ['frame-a.html', 'frame-b.html']) {
          const fr = await read(f, visible, arg);
          let n = 0, els = 0;
          const seen = new Map();
          cat.forEach((root, i) => root.forEach(([path, what, want], j) => {
            els++;
            const got = fr[i] && fr[i][j];
            if (!got || got[0] !== path) { v.fail(`${engine} ${f} root ${i + 1}: element ${path} missing`); return; }
            const d = want.filter((x, k) => x !== got[2][k]).map((x) => { const k = want.indexOf(x); return `${x} / frame ${got[2][k].split(': ')[1]}`; });
            if (!d.length) return;
            n++;
            const key = what.replace(/\.lucide[\w.-]*/, '') + ' ' + d.join('; ');
            if (!seen.has(key)) seen.set(key, `${engine} ${f} root ${i + 1} ${path || '(root)'} <${got[1]}>: ${d.join('; ')}`);
          }));
          for (const msg of seen.values()) v.fail(msg);
          v.info(`${engine} ${f}: ${els} component elements, ${n} differ from the catalog`);
        }
        // The frame contract leaves the catalog as approved: every computed property of every element.
        for (const [what, a] of [['states', { selector: STATE_SELECTOR }], ['examples', { ids: EX_IDS }]]) {
          const want = await read('ref.html', collect, a), got = await read('index.html', collect, a);
          const { diffs, styleKeys } = compareCollected(want, got, (i) => `${engine} ${what} ${i + 1}`);
          for (const d of diffs) v.fail('catalog against the reference: ' + d);
          if (styleKeys.length) {
            const detail = styleKeys.slice(0, 20);
            const wd = await read('ref.html', collect, { ...a, detail }), gd = await read('index.html', collect, { ...a, detail });
            for (const d of styleDiffs(wd, gd, detail, (i) => `${engine} ${what} ${i + 1}`)) v.fail('catalog against the reference: ' + d.replace('mock', 'reference').replace('package', 'catalog'));
          }
          v.info(`${engine} ${what}: catalog against the reference, ${diffs.length + styleKeys.length} differences`);
        }
        await ctx.close();
      } finally { await browser.close(); }
    }
  } finally { await srv.close(); }
}
v.finish();
