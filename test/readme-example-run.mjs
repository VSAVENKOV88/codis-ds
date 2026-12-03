// Coordinator decision 3 (README) and analyst.check G6, tester's guard: the person-colour example of README.md works
// as written on a page with a strict CSP. The ```css block of "### Person colours" is the consumer's own stylesheet
// (a file, linked), the ```html block is the body; dist/tokens.css and dist/components.css are linked; the page is
// served with "default-src 'none'; style-src 'self'; script-src 'self'" (no 'unsafe-inline'). In Chromium and WebKit:
// zero securitypolicyviolation events (listener = init script, a control page proves it), the solid badge and the
// avatar take the person's colour as background and its -on colour as text, the selection tag takes the -on colour
// (D2.5). Statically: no html block of README carries an inline style="" attribute, and the installer paragraph
// names dist/tokens.css, dist/components.css and dist/base.css (G6).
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
const css = blocks(sec, 'css')[0], html = blocks(sec, 'html')[0];
if (v.check(css && html, 'README "### Person colours" has no ```css or ```html example')) {
  const n = /--p:\s*var\(--cd-person-(\d)\)/.exec(css)?.[1];
  const dir = tmp('readme');
  const b = buildPackage(dir);
  if (v.check(n && b.code === 0, 'person number not found in the README css, or build failed: ' + b.out.slice(-1500))) {
    const { tokens } = await import(pathToFileURL(join(dir, 'dist', 'tokens.mjs')).href);
    const rgb = (h) => { h = h.replace('#', ''); return `rgb(${[0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(', ')})`; };
    const P = rgb(tokens.primitives['person-' + n]), ON = rgb(tokens.primitives[`person-${n}-on`]);
    v.check(ON !== 'rgb(255, 255, 255)', `README example person-${n} has white text: the check cannot tell --pon from the white fallback`);
    writeFileSync(join(dir, 'own.css'), css);
    const head = '<link rel="stylesheet" href="/dist/tokens.css"><link rel="stylesheet" href="/dist/components.css"><link rel="stylesheet" href="/own.css">';
    const page = `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${html}</body></html>`;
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
          const g = await p.evaluate(() => {
            const cs = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e) : null; };
            const pick = (c) => c && { bg: c.backgroundColor, color: c.color };
            return { v: window.__cspv, badge: pick(cs('.cd-label--solid')), ava: pick(cs('.cd-ava')), tag: pick(cs('.cd-sel--person .cd-sel__tag')) };
          });
          v.check(g.v.length === 0, `${engine}: CSP violations ${JSON.stringify(g.v)}`);
          for (const [k, want] of [['badge', { bg: P, color: ON }], ['ava', { bg: P, color: ON }], ['tag', { bg: P, color: ON }]]) {
            v.check(JSON.stringify(g[k]) === JSON.stringify(want), `${engine} ${k}: ${JSON.stringify(g[k])}, expected ${JSON.stringify(want)}`);
          }
          v.info(`${engine}: person-${n} badge ${JSON.stringify(g.badge)}, ava ${JSON.stringify(g.ava)}, tag ${JSON.stringify(g.tag)}, violations ${g.v.length}`);
          await ctx.close();
        } finally { await browser.close(); }
      }
    } finally { await srv.close(); }
  }
}
v.finish();
