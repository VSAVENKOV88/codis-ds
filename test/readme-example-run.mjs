// Coordinator decision 3 (README) and analyst.check G6, tester's guard: the person-colour example of README.md works
// as written on a page with a strict CSP. K10/K11 (ds-0b1): the example uses the package classes cd-person-N (no
// custom property, no own stylesheet); a ```css block in the section, if any, is the consumer's own stylesheet (a
// file, linked). The ```html block is the body; dist/tokens.css and dist/components.css are linked; the page is
// served with "default-src 'none'; style-src 'self'; script-src 'self'" (no 'unsafe-inline'). In Chromium and WebKit:
// zero securitypolicyviolation events (listener = init script, a control page proves it), the solid badge and the
// avatar take the person's colour as background and its -on colour as text, the selection tag takes the -on colour
// (D2.5). The example is written for one person; the guard repeats it for each of the eight (the number replaced),
// so both kinds of text colour (white and dark -on) are met and a rule that falls back to either is caught. Statically: no html block of README carries an inline style="" attribute, the section names
// no custom property outside --cd-* (K10), and the installer paragraph names dist/tokens.css, dist/components.css and
// dist/base.css (G6).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve } from './lib/catalog.mjs';

const v = verdict('readme-example');
const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const blocks = (s, lang) => [...s.matchAll(new RegExp('```' + lang + '\\n([\\s\\S]*?)```', 'g'))].map((m) => m[1]);
for (const h of blocks(readme, 'html')) v.check(!/\sstyle\s*=/i.test(h), `README html example has an inline style attribute: ${h.trim().slice(0, 120)}`);
const inst = readme.split(/\n\s*\n/).find((p) => /installer/i.test(p) && /\.css/.test(p)) || '';
for (const f of ['dist/tokens.css', 'dist/components.css', 'dist/base.css']) v.check(inst.includes(f), `README installer paragraph does not name ${f}: ${JSON.stringify(inst.slice(0, 200))}`);
const sec = readme.split(/\n### /).find((s) => s.startsWith('Person colours')) || '';
const css = blocks(sec, 'css')[0] || '', html = blocks(sec, 'html')[0];
v.check(!/(?<![\w-])--(?!cd-)[\w-]+\s*:/.test(sec), 'README "### Person colours" sets a custom property outside --cd-*');
if (v.check(html, 'README "### Person colours" has no ```html example')) {
  const n = /\bcd-person-(\d)\b/.exec(html)?.[1];
  const dir = tmp('readme');
  const b = buildPackage(dir);
  if (v.check(n && b.code === 0, 'no cd-person-N class in the README html, or build failed: ' + b.out.slice(-1500))) {
    const { tokens } = await import(pathToFileURL(join(dir, 'dist', 'tokens.mjs')).href);
    const rgb = (h) => { h = h.replace('#', ''); return `rgb(${[0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(', ')})`; };
    const people = [1, 2, 3, 4, 5, 6, 7, 8];
    const swap = (s, k) => s.replaceAll(`person-${n}`, `person-${k}`);
    const want = Object.fromEntries(people.map((k) => [k, { bg: rgb(tokens.primitives['person-' + k]), color: rgb(tokens.primitives[`person-${k}-on`]) }]));
    v.check(new Set(people.map((k) => want[k].color)).size > 1, 'all -on colours are equal: the check cannot tell --pon from a fallback');
    writeFileSync(join(dir, 'own.css'), people.map((k) => swap(css, k)).join('\n'));
    const head = '<link rel="stylesheet" href="/dist/tokens.css"><link rel="stylesheet" href="/dist/components.css"><link rel="stylesheet" href="/own.css">';
    const page = `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${people.map((k) => `<div id="x${k}">${swap(html, k)}</div>`).join('')}</body></html>`;
    const control = `<!doctype html><html><head><meta charset="utf-8">${head}</head><body><span style="color:red">x</span></body></html>`;
    const srv = await serve(dir, "default-src 'none'; style-src 'self'; script-src 'self'", { '/page.html': page, '/control.html': control });
    const pw = await import('playwright');
    try {
      for (const engine of ['chromium', 'webkit']) {
        const browser = await pw[engine].launch();
        try {
          const ctx = await browser.newContext();
          await ctx.addInitScript(() => {
            window.__cspv = [];
            document.addEventListener('securitypolicyviolation', (e) => window.__cspv.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline')));
          });
          const p = await ctx.newPage();
          await p.goto(srv.url + '/control.html', { waitUntil: 'load' });
          v.check((await p.evaluate(() => window.__cspv.length)) > 0, `${engine}: the listener saw no violation on the control page`);
          await p.goto(srv.url + '/page.html', { waitUntil: 'load' });
          const g = await p.evaluate((ks) => {
            const pick = (sel) => { const e = document.querySelector(sel); if (!e) return null; const c = getComputedStyle(e); return { bg: c.backgroundColor, color: c.color }; };
            return { v: window.__cspv, people: Object.fromEntries(ks.map((k) => [k, { badge: pick(`#x${k} .cd-label--solid`), ava: pick(`#x${k} .cd-ava`), tag: pick(`#x${k} .cd-sel--person .cd-sel__tag`) }])) };
          }, people);
          v.check(g.v.length === 0, `${engine}: CSP violations ${JSON.stringify(g.v)}`);
          for (const k of people) for (const el of ['badge', 'ava', 'tag']) {
            v.check(JSON.stringify(g.people[k][el]) === JSON.stringify(want[k]), `${engine} person-${k} ${el}: ${JSON.stringify(g.people[k][el])}, expected ${JSON.stringify(want[k])}`);
          }
          v.info(`${engine}: README example for persons 1–8, ${people.length * 3} elements checked, violations ${g.v.length}`);
          await ctx.close();
        } finally { await browser.close(); }
      }
    } finally { await srv.close(); }
  }
}
v.finish();
