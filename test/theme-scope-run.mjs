// G3: theme scopes in the browser (Chromium and WebKit). No attribute = dark; [data-cd-theme=light] inside dark and
// [data-cd-theme=dark] inside light take their own theme; the shadow tokens (--cd-ring) inside a nested scope are
// computed from that scope's --cd-border (shadows are redeclared on every [data-cd-theme], CSS Variables §3:
// var() in a custom property is substituted where it is declared). An unknown value (data-cd-theme="sepia") keeps
// the inherited theme.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTo, tmp, verdict } from './lib/util.mjs';
import { resolvedTheme } from './lib/mock-model.mjs';
import { hexToRgbString } from './lib/color.mjs';

const v = verdict('theme-scope');
const out = tmp('g3');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = readFileSync(join(out, 'tokens.css'), 'utf8');
  const html = `<!doctype html><html><head><style>${css}
.p{width:10px;height:10px;background:var(--cd-bg);color:var(--cd-text);box-shadow:var(--cd-ring);outline:1px solid var(--cd-border-strong)}</style></head>
<body><div id="root" class="p"></div>
<div data-cd-theme="light"><div id="light-in-dark" class="p"></div>
  <div data-cd-theme="dark"><div id="dark-in-light" class="p"></div></div>
  <div data-cd-theme="sepia"><div id="unknown-in-light" class="p"></div></div></div>
<div id="self-light" class="p" data-cd-theme="light"></div></body></html>`;
  const CASES = { root: 'dark', 'light-in-dark': 'light', 'dark-in-light': 'dark', 'unknown-in-light': 'light', 'self-light': 'light' };
  const want = {};
  for (const th of ['dark', 'light']) {
    const r = resolvedTheme(th);
    want[th] = { bg: hexToRgbString(r.get('--cd-bg')), text: hexToRgbString(r.get('--cd-text')), border: hexToRgbString(r.get('--cd-border')), strong: hexToRgbString(r.get('--cd-border-strong')) };
  }
  const pw = await import('playwright');
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      for (const [id, th] of Object.entries(CASES)) {
        const got = await page.$eval('#' + id, (el) => { const s = getComputedStyle(el); return { bg: s.backgroundColor, text: s.color, shadow: s.boxShadow, outline: s.outlineColor }; });
        const w = want[th];
        v.check(got.bg === w.bg, `${engine} #${id}: background ${got.bg}, expected ${th} ${w.bg}`);
        v.check(got.text === w.text, `${engine} #${id}: color ${got.text}, expected ${th} ${w.text}`);
        v.check(got.outline === w.strong, `${engine} #${id}: border-strong ${got.outline}, expected ${th} ${w.strong}`);
        v.check(got.shadow.includes(w.border), `${engine} #${id}: ring ${got.shadow}, expected ${th} border ${w.border}`);
      }
      v.info(`${engine}: ${Object.keys(CASES).length} scopes checked`);
    } finally { await browser.close(); }
  }
}
v.finish();
