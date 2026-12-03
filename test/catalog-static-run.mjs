// K1: catalog/index.html is static — no <script>, no on* attributes, no javascript: URLs — and, served with the
// catalog CSP (analysis §2.7: script-src 'none', inline style allowed) by a local server, renders in Chromium and
// WebKit with zero securitypolicyviolation events, no console errors, the package CSS applied and every
// var(--cd-*) the page uses non-empty on :root (except the component inputs INPUT_PROPS, set on the element). The listener is an init script of the page (no bypassCSP); a
// control page under the same CSP with an inline script proves that the listener sees a violation. K9 (ds-0b1): on
// both pages the violations are read after the load settles (network idle and a pause), since a refused subresource
// (an external image) reports its violation after the load event.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve, CATALOG_CSP, INPUT_PROPS } from './lib/catalog.mjs';

const v = verdict('catalog-static');
const dir = tmp('k1');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const html = readFileSync(join(dir, 'catalog', 'index.html'), 'utf8');
  v.check(!/<script\b/i.test(html), 'catalog has a <script> element');
  v.check(!/<[^>]*\son[a-z]+\s*=/i.test(html), 'catalog has an on* attribute');
  v.check(!/javascript:/i.test(html), 'catalog has a javascript: URL');
  const names = [...new Set([...html, ...['tokens.css', 'components.css', 'base.css'].map((f) => readFileSync(join(dir, 'dist', f), 'utf8'))].join('').match(/var\(--cd-[\w-]+/g).map((m) => m.slice(4)))].filter((n) => !INPUT_PROPS.includes(n));
  const control = '<!doctype html><html><head></head><body><script>document.title="ran"</script></body></html>';
  const srv = await serve(dir, CATALOG_CSP, { '/control.html': control });
  const pw = await import('playwright');
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      const ctx = await browser.newContext();
      await ctx.addInitScript(() => {
        window.__cspv = [];
        document.addEventListener('securitypolicyviolation', (e) => window.__cspv.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline')));
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(250); };
      await page.goto(srv.url + '/control.html', { waitUntil: 'load' });
      await settle();
      const cv = await page.evaluate(() => window.__cspv.length);
      v.check(cv > 0, `${engine}: the listener saw no violation on the control page (inline script under script-src 'none')`);
      errors.length = 0;
      await page.goto(srv.url + '/catalog/index.html', { waitUntil: 'load' });
      await settle();
      const g = await page.evaluate((ns) => ({
        v: window.__cspv,
        btn: getComputedStyle(document.querySelector('.cd-btn--primary')).backgroundColor,
        empty: ns.filter((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() === ''),
      }), names);
      v.check(g.v.length === 0, `${engine}: CSP violations ${JSON.stringify(g.v)}`);
      v.check(errors.length === 0, `${engine}: console errors ${JSON.stringify(errors.slice(0, 5))}`);
      v.check(g.btn === 'rgb(184, 243, 106)', `${engine}: .cd-btn--primary background ${g.btn} — package CSS not applied`);
      v.check(g.empty.length === 0, `${engine}: empty on :root: ${g.empty.join(', ')}`);
      v.info(`${engine}: ${names.length} custom properties used, control violations ${cv}`);
      await ctx.close();
    } finally { await browser.close(); }
  }
  await srv.close();
}
v.finish();
