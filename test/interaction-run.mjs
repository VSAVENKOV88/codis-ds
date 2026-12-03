// K13 (ds-0b1, closure G1): the states of the catalog drawn by the classes .is-hover / .is-focus are what a real
// pointer and a real keyboard give.
// - Statically, on css/components.css: every selector with an interaction class .is-hover / .is-active / .is-focus /
//   .is-kbd / .is-ph stands in one selector list with the same selector where that class is the pseudo-class of the
//   same compound (:hover, :active, :focus-visible or :focus-within, :focus-visible, ::placeholder; a
//   :not(:disabled) next to it is allowed). Not interaction classes: .cd-row.is-focus is "focus from the canvas"
//   (catalog Row, «состояния: … фокус с холста (.is-focus) · клавиатура (:focus-visible)»), a state of data.
// - In Chromium and WebKit, on a page with the built tokens.css, base.css and components.css (transitions off, so the
//   values are read at their end): the pointer over a Switch off and on gives the computed style (element and
//   ::after) of the same Switch with .is-hover; the pointer over a disabled Switch (off, on) changes nothing; the
//   pointer over the bar handle of Selection gives the background of .is-hover; Tab onto a Switch gives the outline of
//   .is-focus (WebKit: Option+Tab, as in Safari), a mouse click gives none.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildTo, tmp, verdict } from './lib/util.mjs';
import { parseRules, splitSelectors } from './lib/css.mjs';

const v = verdict('interaction');
const PSEUDO = { hover: [':hover'], active: [':active'], focus: [':focus-visible', ':focus-within'], kbd: [':focus-visible'], ph: ['::placeholder'] };
const DATA_STATES = new Set(['.cd-row.is-focus']);
let n = 0;
for (const r of parseRules(readFileSync(join(ROOT, 'css', 'components.css'), 'utf8'))) {
  if (r.body == null || r.selector.startsWith('@') || r.at.length) continue;
  const list = splitSelectors(r.selector).map((s) => s.trim());
  const norm = new Set(list.map((s) => s.replaceAll(':not(:disabled)', '')));
  for (const s of list) {
    for (const m of s.matchAll(/\.is-(hover|active|focus|kbd|ph)(?![\w-])/g)) {
      if (DATA_STATES.has(s)) continue;
      n++;
      const ok = PSEUDO[m[1]].some((p) => norm.has((s.slice(0, m.index) + p + s.slice(m.index + m[0].length)).replaceAll(':not(:disabled)', '')));
      v.check(ok, `components.css: ${s} has no ${PSEUDO[m[1]].join(' / ')} in its selector list: ${r.selector}`);
    }
  }
}
v.info(`${n} interaction selectors checked`);

const out = tmp('k13');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = ['tokens.css', 'base.css', 'components.css'].map((f) => readFileSync(join(out, f), 'utf8')).join('\n');
  const sw = (id, cls, checked, dis = '') => `<button id="${id}" class="cd-switch${cls}" role="switch" aria-checked="${checked}"${dis}></button>`;
  const html = `<!doctype html><html data-cd-theme="dark"><head><style>${css}</style><style>*,*::before,*::after{transition:none!important}
.row{display:flex;gap:24px;padding:24px}.box{position:relative;width:240px;height:120px}</style></head><body>
<div class="row"><button id="first">first</button>${sw('off', '', 'false')}${sw('off-h', ' is-hover', 'false')}${sw('on', '', 'true')}${sw('on-h', ' is-hover', 'true')}
${sw('on-f', ' is-focus', 'true')}${sw('off-f', ' is-focus', 'false')}${sw('dis-off', '', 'false', ' disabled')}${sw('dis-on', '', 'true', ' disabled')}</div>
<div class="row"><div class="box"><span class="cd-sel cd-sel--select"><i id="bar" class="cd-sel__handle cd-sel__handle--bar" style="left:70px;top:60px"></i>
<i id="bar-h" class="cd-sel__handle cd-sel__handle--bar is-hover" style="left:150px;top:60px"></i></span></div></div></body></html>`;
  const pw = await import('playwright');
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      const style = (id) => page.evaluate((q) => {
        const props = (cs) => { const o = []; for (let i = 0; i < cs.length; i++) if (!cs[i].startsWith('--')) o.push(cs[i] + ': ' + cs.getPropertyValue(cs[i])); return o; };
        const el = document.getElementById(q);
        return { hover: el.matches(':hover'), el: props(getComputedStyle(el)), after: props(getComputedStyle(el, '::after')) };
      }, id);
      const diff = (a, b) => a.filter((x, i) => x !== b[i]).slice(0, 4).join('; ');
      const same = (what, a, b) => {
        v.check(a.el.join() === b.el.join(), `${engine} ${what}: ${diff(a.el, b.el)}`);
        v.check(a.after.join() === b.after.join(), `${engine} ${what} ::after: ${diff(a.after, b.after)}`);
      };
      for (const [id, ref] of [['off', 'off-h'], ['on', 'on-h']]) {
        const want = await style(ref);
        await page.hover('#' + id);
        const got = await style(id);
        v.check(got.hover, `${engine} #${id}: the pointer is not over the switch`);
        same(`Switch ${id} under the pointer = .is-hover`, got, want);
      }
      for (const id of ['dis-off', 'dis-on']) {
        await page.mouse.move(0, 0);
        const want = await style(id);
        await page.hover('#' + id, { force: true });
        const got = await style(id);
        v.check(got.hover, `${engine} #${id}: the pointer is not over the switch`);
        same(`disabled Switch ${id} under the pointer = at rest`, got, want);
      }
      await page.mouse.move(0, 0);
      const bg = (id) => page.evaluate((q) => getComputedStyle(document.getElementById(q)).backgroundColor, id);
      const barRest = await bg('bar'), barWant = await bg('bar-h');
      v.check(barRest !== barWant, `${engine}: bar handle at rest and .is-hover are the same (${barRest}) — the check cannot tell`);
      await page.hover('#bar');
      v.check(await bg('bar') === barWant, `${engine}: bar handle under the pointer ${await bg('bar')}, .is-hover ${barWant}`);
      await page.mouse.move(0, 0);
      const ring = (id) => page.evaluate((q) => { const c = getComputedStyle(document.getElementById(q)); return [c.outlineStyle, c.outlineWidth, c.outlineColor, c.outlineOffset].join(' '); }, id);
      const focusWant = await ring('off-f');
      v.check(!/^none/.test(focusWant), `${engine}: .is-focus has no outline (${focusWant})`);
      await page.focus('#first');
      // WebKit moves the focus to buttons with Option+Tab (Safari: Tab alone visits fields and links only).
      await page.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
      v.check(focused === 'off', `${engine}: Tab from #first focused ${focused}, expected #off`);
      v.check(await ring('off') === focusWant, `${engine}: Switch focused by Tab: outline ${await ring('off')}, .is-focus ${focusWant}`);
      await page.evaluate(() => document.activeElement.blur());
      await page.click('#on');
      await page.mouse.move(0, 0);
      const clicked = await page.evaluate(() => ({ id: document.activeElement && document.activeElement.id, fv: document.getElementById('on').matches(':focus-visible') }));
      v.check(!clicked.fv && /^none/.test(await ring('on')), `${engine}: Switch clicked by the mouse: :focus-visible ${clicked.fv}, outline ${await ring('on')}`);
      v.info(`${engine}: hover, disabled hover, bar hover, Tab focus (${focused}), click (focus ${clicked.id || 'none'}) checked`);
    } finally { await browser.close(); }
  }
}
v.finish();
