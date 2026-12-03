// The computed values of the ds-0a1 acceptance (BRIEF «Приёмка» step 3) from a fresh build of dist/tokens.css,
// components.css and base.css, in Chromium and WebKit: --cd-border-strong on :root (D1.2), the primary button,
// cd-label--ok in a light scope (D1.3), the solid person badges 1–8 with --p/--pon (text by D1.5 through
// --lon:var(--pon), D2.2; background of person 8 by D1.4), a person badge without --pon (falls back to white, the
// fallback of `color: var(--lon, var(--cd-white))`), .cd-ava with --pon (coordinator decision 3), the shimmer of
// cd-frame.is-building through --cd-shimmer-highlight (D1.1, D2.1), the dark body from base.css (D2.3), the border of
// .cd-field at rest (--cd-border-strong, D2.4), the tag of a person's selection (text --pon of that person, D2.5) and
// a badge or avatar with only --p inside an element that set another person's --pon: --pon is registered as not
// inherited (D2.6), so it falls back to white instead of taking the other person's text colour.
// The strict-CSP consumer page itself is cell P7 (ds-0a2); this guard pins the values.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTo, tmp, verdict } from './lib/util.mjs';

const v = verdict('consumer-computed');
const WHITE = 'rgb(255, 255, 255)', DARK = 'rgb(20, 32, 23)';
const WANT_TEXT = { 1: WHITE, 2: DARK, 3: DARK, 4: WHITE, 5: DARK, 6: DARK, 7: WHITE, 8: WHITE };
const out = tmp('accv');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = ['tokens.css', 'components.css', 'base.css'].map((f) => readFileSync(join(out, f), 'utf8'));
  const people = [1, 2, 3, 4, 5, 6, 7, 8];
  const pageCss = people.map((n) => `.pp${n}{--p:var(--cd-person-${n});--pon:var(--cd-person-${n}-on)}`).join('\n') + '\n.pp-nopon{--p:var(--cd-person-2)}';
  const html = `<!doctype html><html><head>${css.map((c) => `<style>${c}</style>`).join('')}<style>${pageCss}</style></head><body>
<button id="btn" class="cd-btn cd-btn--primary">Share</button>
<div data-cd-theme="light"><span id="ok" class="cd-label cd-label--ok">Ready</span></div>
${people.map((n) => `<span id="p${n}" class="cd-label cd-label--person cd-label--solid pp${n}">P${n}</span>`).join('')}
<span id="nopon" class="cd-label cd-label--person cd-label--solid pp-nopon">P</span>
${people.map((n) => `<span id="a${n}" class="cd-ava pp${n}">AB</span>`).join('')}
<div class="cd-frame is-building"><div id="img" class="cd-frame__img"></div></div>
<div id="field" class="cd-field"></div>
${people.map((n) => `<div class="cd-sel cd-sel--person pp${n}"><span id="t${n}" class="cd-sel__tag">P${n}</span></div>`).join('')}
<div class="pp2"><span id="inh-badge" class="cd-label cd-label--person cd-label--solid pp-nopon">P</span><span id="inh-ava" class="cd-ava pp-nopon">AB</span>
<div class="cd-sel cd-sel--person pp-nopon"><span id="inh-tag" class="cd-sel__tag">P</span></div></div></body></html>`;
  const pw = await import('playwright');
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      const g = await page.evaluate((ids) => {
        const cs = (s, p) => getComputedStyle(document.querySelector(s), p || null);
        const root = getComputedStyle(document.documentElement);
        const o = {
          strong: root.getPropertyValue('--cd-border-strong').trim(),
          shimmerVar: root.getPropertyValue('--cd-shimmer-highlight').replace(/\s/g, ''),
          btn: cs('#btn').backgroundColor, ok: cs('#ok').color, nopon: cs('#nopon').color,
          shimmer: cs('#img', '::after').backgroundImage, body: cs('body').backgroundColor,
          field: cs('#field').borderTopColor,
          inh: [cs('#inh-badge').color, cs('#inh-ava').color, cs('#inh-tag').color],
          text: {}, bg: {}, ava: {}, tag: {},
        };
        for (const n of ids) { o.text[n] = cs('#p' + n).color; o.bg[n] = cs('#p' + n).backgroundColor; o.ava[n] = cs('#a' + n).color; o.tag[n] = cs('#t' + n).color; }
        return o;
      }, people);
      const eq = (name, got, want) => v.check(got === want, `${engine} ${name}: ${got}, expected ${want}`);
      eq('--cd-border-strong on :root', g.strong, '#617363');
      eq('cd-btn--primary background', g.btn, 'rgb(184, 243, 106)');
      eq('cd-label--ok in light', g.ok, 'rgb(66, 123, 56)');
      for (const n of people) {
        eq(`person ${n} badge text`, g.text[n], WANT_TEXT[n]);
        eq(`person ${n} avatar text`, g.ava[n], WANT_TEXT[n]);
        eq(`person ${n} selection tag text`, g.tag[n], WANT_TEXT[n]);
      }
      eq('person 8 badge background', g.bg[8], 'rgb(192, 38, 211)');
      eq('badge without --pon', g.nopon, WHITE);
      eq('--cd-shimmer-highlight', g.shimmerVar, 'rgba(255,255,255,.55)');
      v.check(g.shimmer.includes('rgba(255, 255, 255, 0.55)'), `${engine} shimmer ::after ${g.shimmer} has no rgba(255, 255, 255, 0.55)`);
      eq('body background (base.css)', g.body, 'rgb(16, 24, 17)');
      eq('cd-field border at rest', g.field, 'rgb(97, 115, 99)');
      ['badge', 'avatar', 'selection tag'].forEach((w, i) => eq(`${w} with only --p inside another person's --pon`, g.inh[i], WHITE));
      v.info(`${engine}: checked`);
    } finally { await browser.close(); }
  }
}
v.finish();
