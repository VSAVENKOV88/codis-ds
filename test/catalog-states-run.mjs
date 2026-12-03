// C2: the built catalog has the 25 component sections of mock v2 (same ids, same order) and 253 states; per section
// the multiset of states (tags and classes of every element of the demo subtree) equals the mock + delta (Chromium).
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { mockCatalogHtml, applyCatalogDelta, serve, delta } from './lib/catalog.mjs';

const v = verdict('catalog-states');
const dir = tmp('c2');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const srv = await serve(dir, null);
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const read = () => page.evaluate(() => [...document.querySelectorAll('#components .cat-comp')].map((s) => ({
      id: s.id,
      states: [...s.querySelectorAll('.cat-st, .cat-mx > button, .cat-mx > a')].map((st) => {
        const sig = (el) => el.tagName.toLowerCase() + '.' + [...el.classList].sort().join('.') + '(' + [...el.children].filter((c) => c.tagName !== 'FIGCAPTION').map(sig).join(',') + ')';
        return sig(st);
      }).sort(),
    })));
    await page.setContent(mockCatalogHtml(), { waitUntil: 'load' });
    await page.evaluate(applyCatalogDelta, delta.catalog);
    const want = await read();
    await page.goto(srv.url + '/catalog/index.html', { waitUntil: 'load' });
    const got = await read();
    v.check(want.length === 25, `mock has ${want.length} sections`);
    v.check(JSON.stringify(got.map((s) => s.id)) === JSON.stringify(want.map((s) => s.id)), `sections ${got.map((s) => s.id).join(',')}\n  expected ${want.map((s) => s.id).join(',')}`);
    const n = got.reduce((a, s) => a + s.states.length, 0);
    v.check(n === 253, `${n} states, expected 253`);
    for (const w of want) {
      const g = got.find((s) => s.id === w.id);
      if (!g) continue;
      v.check(JSON.stringify(g.states) === JSON.stringify(w.states), `${w.id}: states differ (package ${g.states.length}, mock ${w.states.length})\n    first differing: ${g.states.find((s, i) => s !== w.states[i]) || '(missing)'}`);
    }
    v.info(`${got.length} sections, ${n} states`);
  } finally { await browser.close(); await srv.close(); }
}
v.finish();
