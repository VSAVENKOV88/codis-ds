// ds-0c (owner 2026-12-03 «делаем а»): Avatar group --stack, presence variant A, from a fresh build of
// dist/tokens.css, components.css and base.css, in Chromium and WebKit, in the dark and the light theme.
// Expected values are read from reference elements of the same page, never from the package's rule text:
// the person colour = the fill of a plain .cd-ava cd-person-N, the gap colour = the background of the app bar
// (.cd-bar--app, the surface the stack stands on), the colour of --cd-ava-gap = the background of .cd-bar--float.
// - every avatar of the stack: shadow 1 = the 2px gap in the gap colour, shadow 2 = the 4px ring in the colour of
//   that person, for all 8 people; no third shadow, opacity 1;
// - .is-editing: the same gap and ring plus a soft halo 0 0 10px 3px of the person colour at 55 % alpha, no
//   animation, drawn under the ring: either a third shadow of the avatar, or the shadow of its ::before at
//   z-index -1 inside the isolated group (alpha of the shadow × opacity of ::before = 0.55; components.css has no
//   colour function, C4); online and away avatars have no such ::before shadow;
// - .is-away: only the gap, opacity .45 (no ring);
// - .cd-ava--more («+N», not a person): only the gap;
// - neighbours: 2px between the boxes (margin-right 4px, margin-left -2px), so the rings overlap, the gap parts them;
// - .cd-ava__dot inside the stack is not drawn (display none); outside the stack the plain group keeps its dot;
// - --cd-ava-gap set on the group replaces the gap colour.
// The built catalog shows the stack in #c-ava twice, in the dark and the light theme, with the three states.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTo, buildPackage, tmp, verdict } from './lib/util.mjs';

const v = verdict('ava-stack');
const people = [1, 2, 3, 4, 5, 6, 7, 8];
const out = tmp('stack');
const b = buildTo(out);

// "rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)", "color(srgb 0.1 0.2 0.3 / 0.5)" -> [r, g, b, a] (0..255, alpha 0..1)
function parseColor(s) {
  let m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/.exec(s);
  if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
  m = /^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\s*\)$/.exec(s);
  if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]];
  return null;
}
// Splits a computed box-shadow into { color, lengths: [x, y, blur, spread], inset }.
function shadows(s) {
  if (!s || s === 'none') return [];
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.map((p) => {
    const color = /(rgba?\([^)]*\)|color\([^)]*\))/.exec(p)?.[1] || '';
    const rest = p.replace(color, '');
    return { color, c: parseColor(color), lengths: (rest.match(/-?[\d.]+px/g) || []).map((x) => parseFloat(x)), inset: /\binset\b/.test(rest) };
  });
}
const same = (a, b2, alpha = 1) => a && b2 && [0, 1, 2].every((i) => Math.abs(a[i] - b2[i]) <= 1) && Math.abs(a[3] - alpha) <= 0.01;
const lens = (sh, want) => sh && sh.lengths.join(' ') === want.join(' ') && !sh.inset;

if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const css = ['tokens.css', 'components.css', 'base.css'].map((f) => readFileSync(join(out, f), 'utf8'));
  const group = (id, cls, extra = '') => `<div class="cd-ava-group cd-ava-group--stack" id="${id}"${extra}>` +
    people.map((n) => `<span class="cd-ava cd-ava--24 cd-person-${n}${cls}">P${n}</span>`).join('') + '</div>';
  const theme = (t) => `<div data-cd-theme="${t}" id="th-${t}">
<div class="cd-bar cd-bar--app" id="bar-${t}">${group(t + '-on', '')}${group(t + '-ed', ' is-editing')}${group(t + '-aw', ' is-away')}
<div class="cd-ava-group cd-ava-group--stack" id="${t}-mix"><span class="cd-ava cd-ava--24 cd-person-1 is-editing">A<i class="cd-ava__dot"></i></span><span class="cd-ava cd-ava--24 cd-person-2">M<i class="cd-ava__dot"></i></span><span class="cd-ava cd-ava--24 cd-person-5 is-away">J</span><span class="cd-ava cd-ava--24 cd-ava--more">+2</span></div>
${group(t + '-gap', '', ' style="--cd-ava-gap:var(--cd-surface-raised)"')}
</div>
<div class="cd-bar cd-bar--float" id="float-${t}"></div>
${people.map((n) => `<span class="cd-ava cd-person-${n}" id="ref-${t}-${n}">R</span>`).join('')}
<div class="cd-ava-group" id="${t}-plain"><span class="cd-ava cd-ava--24 cd-person-1">A<i class="cd-ava__dot"></i></span></div>
</div>`;
  const html = `<!doctype html><html><head>${css.map((c) => `<style>${c}</style>`).join('')}</head><body>${theme('dark')}${theme('light')}</body></html>`;
  const pw = await import('playwright');
  for (const engine of ['chromium', 'webkit']) {
    const browser = await pw[engine].launch();
    try {
      const page = await browser.newPage();
      await page.setContent(html);
      const g = await page.evaluate(() => {
        const cs = (el) => getComputedStyle(el);
        const kids = (id) => [...document.getElementById(id).children].map((el) => {
          const s = cs(el), r = el.getBoundingClientRect();
          const dot = el.querySelector('.cd-ava__dot');
          const pb = getComputedStyle(el, '::before');
          return { pre: { content: pb.content, shadow: pb.boxShadow, opacity: pb.opacity, z: pb.zIndex, w: parseFloat(pb.width), h: parseFloat(pb.height) }, w: r.width, h: r.height, shadow: s.boxShadow, opacity: s.opacity, anim: s.animationName, left: r.left, right: r.right, mr: s.marginRight, ml: s.marginLeft, dot: dot ? cs(dot).display : null };
        });
        const o = { iso: {} };
        for (const t of ['dark', 'light']) {
          o[t] = {
            bar: cs(document.getElementById('bar-' + t)).backgroundColor,
            float: cs(document.getElementById('float-' + t)).backgroundColor,
            ref: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => cs(document.getElementById(`ref-${t}-${n}`)).backgroundColor),
            plainDot: cs(document.querySelector(`#${t}-plain .cd-ava__dot`)).display,
          };
          for (const k of ['on', 'ed', 'aw', 'mix', 'gap']) { o[t][k] = kids(`${t}-${k}`); o.iso[t + k] = cs(document.getElementById(`${t}-${k}`)).isolation; }
        }
        return o;
      });
      for (const t of ['dark', 'light']) {
        const T = g[t], gap = parseColor(T.bar), raised = parseColor(T.float);
        const L = (s) => `${engine} ${t} ${s}`;
        v.check(gap && raised && !same(gap, raised), L(`reference colours bar ${T.bar}, float ${T.float} must differ`));
        const ringOf = (el, n, what, gapC = gap) => {
          const sh = shadows(el.shadow);
          v.check(sh.length >= 2, L(`${what}: box-shadow ${el.shadow}, expected the gap and the ring`));
          v.check(lens(sh[0], [0, 0, 0, 2]) && same(sh[0].c, gapC), L(`${what}: shadow 1 ${sh[0]?.color} ${sh[0]?.lengths}, expected the 2px gap ${gapC}`));
          v.check(lens(sh[1], [0, 0, 0, 4]) && same(sh[1].c, parseColor(T.ref[n - 1])), L(`${what}: shadow 2 ${sh[1]?.color} ${sh[1]?.lengths}, expected the 4px ring ${T.ref[n - 1]} (person ${n})`));
          return sh;
        };
        // The halo of an avatar: [colour, alpha] from its third shadow or from its ::before under it, or null.
        const halo = (el, k) => {
          const own = shadows(el.shadow)[2];
          const pre = el.pre.content !== 'none' && el.pre.content !== 'normal' ? shadows(el.pre.shadow) : [];
          if (own && lens(own, [0, 0, 10, 3])) return { c: own.c, a: own.c[3], n: shadows(el.shadow).length };
          if (pre.length === 1 && lens(pre[0], [0, 0, 10, 3])) {
            const under = el.pre.z === '-1' && g.iso[t + k] === 'isolate' && Math.abs(el.pre.w - el.w) < 0.01 && Math.abs(el.pre.h - el.h) < 0.01;
            return under ? { c: pre[0].c, a: pre[0].c[3] * parseFloat(el.pre.opacity), n: shadows(el.shadow).length + 1 } : { bad: `::before z-index ${el.pre.z}, group isolation ${g.iso[t + k]}, box ${el.pre.w}×${el.pre.h} of ${el.w}×${el.h}` };
          }
          return null;
        };
        people.forEach((n, i) => {
          const on = T.on[i], ed = T.ed[i], aw = T.aw[i];
          const s1 = ringOf(on, n, `online person ${n}`);
          v.check(s1.length === 2 && !halo(on, 'on'), L(`online person ${n}: ${s1.length} shadows ${on.shadow}, ::before ${on.pre.shadow}, expected the gap and the ring, no halo`));
          v.check(on.opacity === '1', L(`online person ${n}: opacity ${on.opacity}, expected 1`));
          const s2 = ringOf(ed, n, `editing person ${n}`);
          const h = halo(ed, 'ed');
          v.check(h && !h.bad && h.n === 3 && same([...h.c.slice(0, 3), h.a], parseColor(T.ref[n - 1]), 0.55), L(`editing person ${n}: halo ${JSON.stringify(h)} (box-shadow ${ed.shadow}, ::before ${ed.pre.shadow} opacity ${ed.pre.opacity}), expected 0 0 10px 3px person ${n} at 0.55 under the ring`));
          v.check(s2.length <= 3, L(`editing person ${n}: ${s2.length} shadows ${ed.shadow}`));
          v.check(ed.opacity === '1' && ed.anim === 'none', L(`editing person ${n}: opacity ${ed.opacity}, animation ${ed.anim}`));
          const s3 = shadows(aw.shadow);
          v.check(s3.length === 1 && !halo(aw, 'aw') && lens(s3[0], [0, 0, 0, 2]) && same(s3[0].c, gap), L(`away person ${n}: box-shadow ${aw.shadow}, expected only the 2px gap ${T.bar}`));
          v.check(Math.abs(parseFloat(aw.opacity) - 0.45) < 0.001, L(`away person ${n}: opacity ${aw.opacity}, expected 0.45`));
          ringOf(T.gap[i], n, `--cd-ava-gap person ${n}`, raised);
        });
        for (const k of ['on', 'ed', 'aw', 'mix']) {
          const row = T[k];
          for (let i = 1; i < row.length; i++) v.check(Math.abs(row[i].left - row[i - 1].right - 2) < 0.01, L(`${k}: avatar ${i + 1} starts ${(row[i].left - row[i - 1].right).toFixed(2)}px after avatar ${i}, expected 2`));
          v.check(row[row.length - 1].mr === '0px', L(`${k}: last avatar margin-right ${row[row.length - 1].mr}, expected 0px`));
        }
        const mix = T.mix;
        v.check(mix[0].dot === 'none' && mix[1].dot === 'none', L(`dot in the stack: display ${mix[0].dot}, ${mix[1].dot}, expected none`));
        v.check(T.plainDot !== 'none', L(`dot in the plain group: display ${T.plainDot}, expected drawn`));
        const more = shadows(mix[3].shadow);
        v.check(more.length === 1 && lens(more[0], [0, 0, 0, 2]) && same(more[0].c, gap), L(`--more in the stack: box-shadow ${mix[3].shadow}, expected only the 2px gap`));
        v.check(mix[3].opacity === '1', L(`--more in the stack: opacity ${mix[3].opacity}`));
      }
      v.info(`${engine}: ${people.length} people × dark/light × online/editing/away/gap checked`);
    } finally { await browser.close(); }
  }

  // The built catalog: #c-ava shows the stack in the dark and the light theme, states editing · online · away.
  const dir = tmp('stackcat');
  const bp = buildPackage(dir);
  if (v.check(bp.code === 0, 'catalog build failed: ' + bp.out.slice(-1500))) {
    const browser = await pw.chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(pathToFileURL(join(dir, 'catalog', 'index.html')).href, { waitUntil: 'load' });
      const c = await page.evaluate(() => [...document.querySelectorAll('#c-ava .cat-st .cd-ava-group--stack')].map((gr) => ({
        theme: gr.closest('[data-cd-theme]')?.getAttribute('data-cd-theme'),
        states: [...gr.children].map((a) => (a.classList.contains('is-editing') ? 'editing' : a.classList.contains('is-away') ? 'away' : 'online')).join(','),
        ring: getComputedStyle(gr.children[1]).boxShadow,
      })));
      v.check(c.length === 2, `catalog: ${c.length} stacks in #c-ava, expected 2`);
      v.check(c.map((x) => x.theme).sort().join() === 'dark,light', `catalog stack themes ${c.map((x) => x.theme).join()}, expected dark and light`);
      for (const x of c) {
        v.check(x.states === 'editing,online,away', `catalog stack (${x.theme}): states ${x.states}, expected editing,online,away`);
        v.check(shadows(x.ring).length === 2, `catalog stack (${x.theme}): online avatar box-shadow ${x.ring}, expected the gap and the ring`);
      }
    } finally { await browser.close(); }
  }
}
v.finish();
