// C6: the theme does not depend on the order of the stylesheets: the built catalog with tokens.css linked before and
// after components.css and base.css gives the same computed styles (custom properties included) on every element of
// #components and of the light-theme token sections (Chromium; animations paused at their start). Components declare
// no --cd-* token of their own.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve, freezeAnimations } from './lib/catalog.mjs';

const v = verdict('css-order');
const dir = tmp('c6');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const html = readFileSync(join(dir, 'catalog', 'index.html'), 'utf8');
  const links = html.match(/<link rel="stylesheet" href="\.\.\/dist\/[\w.]+\.css">/g) || [];
  v.check(links.length === 3 && links[0].includes('tokens.css'), 'catalog links: ' + links.join(' '));
  const moved = html.replace(links[0], '').replace(links[2], links[2] + links[0]);
  writeFileSync(join(dir, 'catalog', 'after.html'), moved);
  const srv = await serve(dir, null);
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const snap = async (f) => {
      await page.goto(srv.url + '/catalog/' + f, { waitUntil: 'load' });
      await page.evaluate(freezeAnimations);
      return page.evaluate(() => [...document.querySelectorAll('#components *, [data-cd-theme="light"] *')].map((el) => {
        const cs = getComputedStyle(el); const o = [];
        for (let i = 0; i < cs.length; i++) o.push(cs[i] + ':' + cs.getPropertyValue(cs[i]));
        return o.sort().join(';');
      }));
    };
    const a = await snap('index.html'), z = await snap('after.html');
    v.check(a.length === z.length && a.length > 1000, `elements ${a.length} / ${z.length}`);
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== z[i]) {
      if (n++ < 3) { const x = a[i].split(';'), y = new Set(z[i].split(';')); v.info('differs: ' + x.filter((p) => !y.has(p)).join('; ').slice(0, 300)); }
    }
    v.check(n === 0, `${n} elements differ when tokens.css comes last`);
    v.info(`${a.length} elements compared`);
  } finally { await browser.close(); await srv.close(); }
}
v.finish();
