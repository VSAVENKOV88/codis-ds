// P7: the package CSS works under a strict CSP without 'unsafe-inline', in Chromium and WebKit. (a) <link> to
// dist/tokens.css and dist/components.css under "default-src 'none'; style-src 'self'; script-src 'self'";
// (b) both files as one <style> under "default-src 'none'; style-src 'sha256-<hash of that text>'" (the pattern of
// the product's as/pages.mjs). Each: .cd-btn--primary is lime, a [data-cd-theme=light] scope is light (ok label
// green-700), zero securitypolicyviolation events. A control page per policy (an inline style the policy refuses)
// proves the listener — an init script, no bypassCSP — sees a violation.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve } from './lib/catalog.mjs';

const v = verdict('csp-consumer');
const dir = tmp('p7');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = ['tokens.css', 'components.css'].map((f) => readFileSync(join(dir, 'dist', f), 'utf8')).join('\n');
  const body = '<button id="btn" class="cd-btn cd-btn--primary">Share</button><div data-cd-theme="light"><span id="ok" class="cd-label cd-label--ok">Ready</span></div>';
  const page = (head, extra = '') => `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${body}${extra}</body></html>`;
  const CASES = [
    { name: 'a link', csp: "default-src 'none'; style-src 'self'; script-src 'self'",
      html: page('<link rel="stylesheet" href="/dist/tokens.css"><link rel="stylesheet" href="/dist/components.css">'),
      control: page('<link rel="stylesheet" href="/dist/tokens.css">', '<span style="color:red">x</span>') },
    { name: 'b sha256', csp: `default-src 'none'; style-src 'sha256-${createHash('sha256').update(css).digest('base64')}'`,
      html: page(`<style>${css}</style>`), control: page(`<style>${css}</style><style>body{color:red}</style>`) },
  ];
  const pw = await import('playwright');
  for (const c of CASES) {
    const srv = await serve(dir, c.csp, { '/page.html': c.html, '/control.html': c.control });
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
        const cv = await p.evaluate(() => window.__cspv.length);
        v.check(cv > 0, `${engine} ${c.name}: the listener saw no violation on the control page`);
        await p.goto(srv.url + '/page.html', { waitUntil: 'load' });
        const g = await p.evaluate(() => ({ v: window.__cspv, btn: getComputedStyle(document.getElementById('btn')).backgroundColor, ok: getComputedStyle(document.getElementById('ok')).color }));
        v.check(g.v.length === 0, `${engine} ${c.name}: violations ${JSON.stringify(g.v)}`);
        v.check(g.btn === 'rgb(184, 243, 106)', `${engine} ${c.name}: .cd-btn--primary background ${g.btn}`);
        v.check(g.ok === 'rgb(66, 123, 56)', `${engine} ${c.name}: light ok label ${g.ok}`);
        v.info(`${engine} ${c.name}: button ${g.btn}, light ok ${g.ok}, control violations ${cv}`);
        await ctx.close();
      } finally { await browser.close(); }
    }
    await srv.close();
  }
}
v.finish();
