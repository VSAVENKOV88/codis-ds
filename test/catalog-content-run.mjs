// D3 on the built catalog (Chromium): what delta.catalog.remove takes out of the mock is absent (review sections
// "Было → стало" and "Новое в v2", v1 counters, review marks, transition captions, the split navigation); the
// navigation links every component section; the people table is D3.5/D3.6 — the frame contrast to the dark canvas,
// the nearest other person by ΔE (CIE76) as a number without a label, the contrast of the person's own badge text
// (--cd-person-N-on, D1.5) with a sample badge drawn in that text; the icons note names the icons drawn for the
// catalog (D3.9).
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve, delta } from './lib/catalog.mjs';
import { resolvedTheme } from './lib/mock-model.mjs';
import { contrast, deltaE, hexToRgbString } from './lib/color.mjs';

const v = verdict('catalog-content');
const grade = (r, min = 4.5) => (r >= 7 ? 'AAA' : r >= min ? 'AA' : r >= 3 ? '≥3 (крупное/UI)' : 'ниже 3');
const dark = resolvedTheme('dark');
const hex = (n) => dark.get('--cd-' + n);
const people = [1, 2, 3, 4, 5, 6, 7, 8];
const want = people.map((n) => {
  const c = hex('person-' + n), on = hex(`person-${n}-on`), r1 = contrast(c, hex('canvas')), r2 = contrast(on, c);
  let near = null, nd = Infinity;
  for (const o of people) if (o !== n) { const d = deltaE(c, hex('person-' + o)); if (d < nd) { nd = d; near = o; } }
  return { cells: [`--cd-person-${n} ${c}`, `${r1.toFixed(2)} ${grade(r1, 3)}`, `person-${near} · ΔE ${nd.toFixed(0)}`, `${r2.toFixed(2)} ${grade(r2)}`], color: hexToRgbString(on) };
});
const dir = tmp('d3');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const srv = await serve(dir, null);
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(srv.url + '/catalog/index.html', { waitUntil: 'load' });
    const g = await page.evaluate((c) => ({
      removed: c.remove.map((r) => [r.id + ' ' + r.selector, [...document.querySelectorAll(r.selector)].filter((el) => !r.textStartsWith || el.textContent.trim().startsWith(r.textStartsWith)).length]),
      text: document.body.innerText,
      comps: [...document.querySelectorAll('#components .cat-comp')].map((s) => s.id),
      nav: [...document.querySelectorAll('.cat-nav a')].map((a) => a.getAttribute('href')),
      head: [...document.querySelectorAll('#ct-person tr:first-child th')].map((t) => t.textContent.trim()),
      people: document.getElementById('ct-person')?.textContent || '',
      rows: [...document.querySelectorAll('#ct-person tr')].slice(1).map((tr) => ({ cells: [...tr.cells].map((td) => td.innerText.trim().replace(/\s+/g, ' ')), color: getComputedStyle(tr.querySelector('.cd-label')).color })),
      icons: document.getElementById('icons-note')?.innerText || '',
    }), delta.catalog);
    for (const [what, n] of g.removed) v.check(n === 0, `${what}: ${n} left in the catalog`);
    for (const w of ['Было → стало', 'Новое в v2', 'Сведённые', 'Остальные', 'кандидат', 'генератор строит', 'v1']) v.check(!g.text.includes(w), `catalog text has "${w}"`);
    for (const w of ['близко', 'различим']) v.check(!g.people.includes(w), `people table has the label "${w}"`);
    v.check(g.comps.length === 25, `${g.comps.length} component sections`);
    for (const id of g.comps) v.check(g.nav.includes('#' + id), `navigation has no link to #${id}`);
    v.check(JSON.stringify(g.head) === JSON.stringify(delta.catalog.personTable.header), `people table header ${JSON.stringify(g.head)}`);
    v.check(g.rows.length === 8, `people table has ${g.rows.length} rows`);
    want.forEach((w, i) => {
      const r = g.rows[i] || { cells: [], color: '' };
      v.check(JSON.stringify(r.cells) === JSON.stringify(w.cells), `people row ${i + 1}: ${JSON.stringify(r.cells)}\n    expected ${JSON.stringify(w.cells)}`);
      v.check(r.color === w.color, `people row ${i + 1}: badge text ${r.color}, expected ${w.color}`);
    });
    v.check(/свои: [^;]*\bspark\b[^;]*\bstop\b/.test(g.icons) && /Lucide/.test(g.icons), `icons note: ${JSON.stringify(g.icons)}`);
  } finally { await browser.close(); await srv.close(); }
}
v.finish();
