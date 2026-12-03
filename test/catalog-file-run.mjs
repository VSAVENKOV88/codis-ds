// K7 (ds-0b1): the catalog of the installed package opens from the file system (a designer opens
// node_modules/@codis-ds/core/catalog/index.html, UC-1 1). The archive of `npm pack` is unpacked as npm installs it; the
// page is opened through file:// in Chromium and WebKit: 25 component sections, 255 states, the package CSS applied
// through its relative ../dist/ links, every var(--cd-*) the page and the package CSS use non-empty on :root (except
// the component inputs INPUT_PROPS), zero console errors.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pack, run, tmp, verdict } from './lib/util.mjs';
import { STATE_SELECTOR, INPUT_PROPS } from './lib/catalog.mjs';

const v = verdict('catalog-file');
let p = null;
try { p = pack(tmp('k7')); } catch (e) { v.fail(e.message); }
if (p) {
  const x = tmp('k7x');
  const t = run('tar', ['-xzf', p.file, '-C', x]);
  if (v.check(t.code === 0, 'tar failed: ' + t.out)) {
    const root = join(x, 'package');
    const html = readFileSync(join(root, 'catalog', 'index.html'), 'utf8');
    const css = ['tokens.css', 'components.css', 'base.css'].map((f) => readFileSync(join(root, 'dist', f), 'utf8')).join('');
    const names = [...new Set((html + css).match(/var\(--cd-[\w-]+/g).map((m) => m.slice(4)))].filter((n) => !INPUT_PROPS.includes(n));
    const url = pathToFileURL(join(root, 'catalog', 'index.html')).href;
    const pw = await import('playwright');
    for (const engine of ['chromium', 'webkit']) {
      const browser = await pw[engine].launch();
      try {
        const page = await browser.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
        await page.goto(url, { waitUntil: 'load' });
        const g = await page.evaluate(([ns, sel]) => ({
          sections: document.querySelectorAll('#components .cat-comp').length,
          states: document.querySelectorAll(sel).length,
          btn: getComputedStyle(document.querySelector('.cd-btn--primary')).backgroundColor,
          sheets: [...document.styleSheets].filter((s) => s.href).map((s) => s.href.replace(/^.*\/package\//, '')),
          empty: ns.filter((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() === ''),
        }), [names, STATE_SELECTOR]);
        v.check(g.sections === 25, `${engine}: ${g.sections} component sections, expected 25`);
        v.check(g.states === 255, `${engine}: ${g.states} states, expected 255`);
        v.check(g.btn === 'rgb(184, 243, 106)', `${engine}: .cd-btn--primary background ${g.btn} — package CSS not applied`);
        v.check(JSON.stringify(g.sheets) === JSON.stringify(['dist/tokens.css', 'dist/base.css', 'dist/components.css']), `${engine}: linked stylesheets ${JSON.stringify(g.sheets)}`);
        v.check(g.empty.length === 0, `${engine}: empty on :root: ${g.empty.join(', ')}`);
        v.check(errors.length === 0, `${engine}: console errors ${JSON.stringify(errors.slice(0, 5))}`);
        v.info(`${engine}: ${url.replace(/^.*\/package\//, 'package/')}: ${g.sections} sections, ${g.states} states, ${names.length} custom properties`);
      } finally { await browser.close(); }
    }
  }
}
v.finish();
