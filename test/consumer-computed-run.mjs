// The computed values of the ds-0a1 acceptance (BRIEF «Приёмка» step 3) from a fresh build of dist/tokens.css,
// components.css and base.css, in Chromium and WebKit: --cd-border-strong on :root (D1.2), the primary button,
// cd-label--ok in a light scope (D1.3), the solid person badges 1–8 with --cd-p/--cd-pon (text by D1.5 through
// --lon:var(--cd-pon), D2.2; background of person 8 by D1.4), a person badge without --cd-pon (falls back to white,
// the fallback of `color: var(--lon, var(--cd-white))`), .cd-ava with --cd-pon (coordinator decision 3), the shimmer
// of cd-frame.is-building through --cd-shimmer-highlight (D1.1, D2.1), the dark body from base.css (D2.3), the border
// of .cd-field at rest (--cd-border-strong, D2.4), the tag of a person's selection (text --cd-pon of that person,
// D2.5) and a badge or avatar with only --cd-p inside an element that set another person's --cd-pon: --cd-pon is
// registered as not inherited (D2.6), so it falls back to white instead of taking the other person's text colour.
// ds-0b1:
// - K3: .cd-select, --mono and --chip at rest have the border --cd-border-strong in the dark and the light theme,
//   --name stays transparent; K4: a real hover (the pointer over the element) of .cd-select and .cd-field changes
//   nothing (owner 2026-12-03, answer 3);
// - K10: a page that uses the names --p, --pon and --cz for itself (on body, inherited) changes no component: the
//   person badge, the avatar, the dot, the selection outline and its tag keep their values, and the page's own --pon
//   still inherits (the package registers only its own --cd-pon);
// - K11: the classes cd-person-N and cd-badge-* set the person (badge) colour without any custom property of the page.
// The strict-CSP consumer page itself is cell P7 (ds-0a2) and K11 (csp-consumer); this guard pins the values.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTo, tmp, verdict } from './lib/util.mjs';

const v = verdict('consumer-computed');
const WHITE = 'rgb(255, 255, 255)', DARK = 'rgb(20, 32, 23)';
const WANT_TEXT = { 1: WHITE, 2: DARK, 3: DARK, 4: WHITE, 5: DARK, 6: DARK, 7: WHITE, 8: WHITE };
const out = tmp('accv');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = ['tokens.css', 'components.css', 'base.css'].map((f) => readFileSync(join(out, f), 'utf8'));
  const people = [1, 2, 3, 4, 5, 6, 7, 8];
  const pageCss = people.map((n) => `.pp${n}{--cd-p:var(--cd-person-${n});--cd-pon:var(--cd-person-${n}-on)}`).join('\n') + '\n.pp-nopon{--cd-p:var(--cd-person-2)}' +
    '\n#own{--p:rgb(255, 0, 0);--pon:rgb(0, 0, 255);--cz:4}';
  const { tokens } = await import(pathToFileURL(join(out, 'tokens.mjs')).href);
  const rgb = (h) => { h = h.replace('#', ''); return `rgb(${[0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)).join(', ')})`; };
  const BADGES = ['font', 'figma', 'image', 'other'];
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
<div class="cd-sel cd-sel--person pp-nopon"><span id="inh-tag" class="cd-sel__tag">P</span></div></div>
<div class="cd-select" id="sel">Regular</div><div class="cd-select cd-select--mono" id="sel-mono">x</div>
<div class="cd-select cd-select--chip" id="sel-chip">Inter</div><div class="cd-select cd-select--name" id="sel-name">Name</div>
<div data-cd-theme="light"><div class="cd-select" id="lsel">Regular</div><div class="cd-select cd-select--mono" id="lsel-mono">x</div>
<div class="cd-select cd-select--chip" id="lsel-chip">Inter</div><div class="cd-select cd-select--name" id="lsel-name">Name</div></div>
<div class="cd-select" id="hsel">Regular</div><div class="cd-select cd-select--chip" id="hsel-chip">Inter</div><div class="cd-field" id="hfield"></div>
${people.map((n) => `<span id="c${n}" class="cd-label cd-label--person cd-label--solid cd-person-${n}">P${n}</span>`).join('')}
${BADGES.map((k) => `<span id="b-${k}" class="cd-label cd-label--person cd-badge-${k}">${k}</span>`).join('')}
<div id="own"><span id="own-badge" class="cd-label cd-label--person cd-label--solid cd-person-2">P</span><span id="own-ava" class="cd-ava">AB</span>
<i id="own-dot" class="cd-ind cd-ind--dot"></i><div class="cd-frame"><div class="cd-frame__box"><span id="own-sel" class="cd-sel cd-sel--select"><span id="own-tag" class="cd-sel__tag">Button</span></span></div></div>
<div><span id="own-inherit"></span></div></div>
<i id="ref-dot" class="cd-ind cd-ind--dot"></i><span id="ref-ava" class="cd-ava">AB</span>
<div class="cd-frame"><div class="cd-frame__box"><span id="ref-sel" class="cd-sel cd-sel--select"><span id="ref-tag" class="cd-sel__tag">Button</span></span></div></div></body></html>`;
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
      // K4: the pointer over the element, read after its transitions end.
      const rest = await page.evaluate(() => ['#hsel', '#hsel-chip', '#hfield'].map((s) => getComputedStyle(document.querySelector(s)).borderTopColor));
      const hover = [];
      for (const s of ['#hsel', '#hsel-chip', '#hfield']) {
        await page.hover(s);
        hover.push(await page.evaluate(async (q) => {
          const el = document.querySelector(q);
          await Promise.all(el.getAnimations().map((a) => a.finished));
          return { matches: el.matches(':hover'), border: getComputedStyle(el).borderTopColor, shadow: getComputedStyle(el).boxShadow };
        }, s));
      }
      await page.mouse.move(0, 0);
      const k = await page.evaluate(([ids, badges]) => {
        const cs = (s, p) => getComputedStyle(document.querySelector(s), p || null);
        const o = { sel: {}, cls: {}, badge: {} };
        for (const s of ['sel', 'sel-mono', 'sel-chip', 'sel-name', 'lsel', 'lsel-mono', 'lsel-chip', 'lsel-name']) o.sel[s] = cs('#' + s).borderTopColor;
        o.strongLight = getComputedStyle(document.querySelector('[data-cd-theme="light"]')).getPropertyValue('--cd-border-strong').trim();
        for (const n of ids) o.cls[n] = { bg: cs('#c' + n).backgroundColor, color: cs('#c' + n).color };
        for (const b of badges) o.badge[b] = { color: cs('#b-' + b).color, border: cs('#b-' + b).borderTopColor };
        for (const x of ['badge', 'ava', 'dot', 'sel', 'tag']) {
          const a = cs('#own-' + x), r = x === 'badge' ? null : cs('#ref-' + x);
          o['own-' + x] = { bg: a.backgroundColor, color: a.color, shadow: a.boxShadow, ref: r && { bg: r.backgroundColor, color: r.color, shadow: r.boxShadow } };
        }
        o.ownInherit = cs('#own-inherit').getPropertyValue('--pon').trim();
        return o;
      }, [people, BADGES]);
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
      // K3
      for (const s of ['sel', 'sel-mono', 'sel-chip']) eq(`.cd-select ${s} border at rest (dark)`, k.sel[s], 'rgb(97, 115, 99)');
      for (const s of ['lsel', 'lsel-mono', 'lsel-chip']) eq(`.cd-select ${s} border at rest (light)`, k.sel[s], rgb(k.strongLight));
      eq('.cd-select--name border (dark)', k.sel['sel-name'], 'rgba(0, 0, 0, 0)');
      eq('.cd-select--name border (light)', k.sel['lsel-name'], 'rgba(0, 0, 0, 0)');
      // K4
      ['.cd-select', '.cd-select--chip', '.cd-field'].forEach((n, i) => {
        v.check(hover[i].matches, `${engine} ${n}: the pointer is not over the element`);
        eq(`${n} border on hover = at rest`, hover[i].border, rest[i]);
      });
      // K11
      for (const n of people) {
        eq(`cd-person-${n} badge background`, k.cls[n].bg, rgb(tokens.primitives['person-' + n]));
        eq(`cd-person-${n} badge text`, k.cls[n].color, rgb(tokens.primitives[`person-${n}-on`]));
      }
      for (const b of BADGES) {
        eq(`cd-badge-${b} text`, k.badge[b].color, rgb(tokens.primitives['badge-' + b]));
        eq(`cd-badge-${b} border`, k.badge[b].border, rgb(tokens.primitives['badge-' + b]));
      }
      // K10
      eq('person badge under a page --p/--pon: background', k['own-badge'].bg, rgb(tokens.primitives['person-2']));
      eq('person badge under a page --p/--pon: text', k['own-badge'].color, rgb(tokens.primitives['person-2-on']));
      for (const x of ['ava', 'dot', 'sel', 'tag']) eq(`${x} under a page --p/--pon/--cz`, JSON.stringify({ bg: k['own-' + x].bg, color: k['own-' + x].color, shadow: k['own-' + x].shadow }), JSON.stringify(k['own-' + x].ref));
      eq("the page's own --pon inherits", k.ownInherit, 'rgb(0, 0, 255)');
      v.info(`${engine}: checked`);
    } finally { await browser.close(); }
  }
}
v.finish();
