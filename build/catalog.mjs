// Catalog page catalog/index.html, built from catalog-src/ and the compiled tokens. The page has no script: the
// token tables, the contrast and people tables, the navigation and the icons note are written here as static HTML,
// so the page works under "script-src 'none'" (a style element made by a script is refused by a CSP with hashes).
// It links ../dist/tokens.css, base.css and components.css (in that order) and carries catalog.css inline.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolve } from './tokens-lib.mjs';

const EXT = 'cc.codis';
const SRC_PARTS = ['head', 'comp1', 'comp2', 'comp3', 'comp4', 'ex'];
// Display groups of the token section, in catalog order; `theme:<mode>` is one mode of the theme group. A group of
// tokens.json missing here fails the build, so no group is left out of the catalog silently.
const ORDER = ['pine', 'lime', 'status', 'person', 'badge', 'shimmer', 'theme:dark', 'theme:light', 'font', 'text', 'display',
  'space', 'h', 'r', 'shadow', 'motion', 'z'];
const THEME_TITLES = { dark: 'Семантика: тёмная оболочка', light: 'Семантика: светлое содержимое страниц (вход, аккаунт, ошибка)' };
// Contrast pairs shown per theme: [foreground, background, threshold of a non-text pair].
const PAIRS = {
  dark: [['text', 'bg'], ['text', 'surface'], ['text-2', 'surface'], ['text-3', 'surface'], ['text-3', 'bg'], ['text', 'field'],
    ['accent', 'surface'], ['text-on-accent', 'accent'], ['err', 'surface'], ['err', 'err-bg'], ['warn', 'warn-bg'],
    ['ok', 'surface-raised'], ['disabled-text', 'disabled-bg'], ['border-strong', 'surface', 3]],
  light: [['text', 'bg'], ['text', 'surface'], ['text-2', 'bg'], ['text-3', 'bg'], ['link', 'surface'], ['text-on-accent', 'accent'],
    ['err', 'surface'], ['err', 'err-bg'], ['warn', 'warn-bg'], ['ok', 'surface'], ['disabled-text', 'disabled-bg'], ['border-strong', 'surface', 3]],
};
// Demo of a motion token: the easing and the three keyframe durations by name; any other duration is a transition
// length, shown as a moving dot.
const MOTION_DEMO = { ease: 'curve', spin: 'spin', pulse: 'pulse', shimmer: 'shimmer' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const raw = (css) => css.replace(/var\(--cd-([\w-]+)\)/g, '{$1}');

// Rows [name, value as written (aliases as {name}), description, extra {ls}] per display group.
function displayGroups(doc, model) {
  const groups = [];
  const seen = new Set();
  for (const id of ORDER) {
    const [gk, mode] = id.split(':');
    const g = doc[gk];
    if (!g) throw new Error(`catalog: group ${gk} is not in tokens.json`);
    seen.add(gk);
    const scope = g.$extensions?.[EXT]?.scope;
    const sk = scope === 'theme' ? mode : scope;
    const m = model.scopes.get(sk);
    const rows = Object.entries(g).filter(([k]) => !k.startsWith('$')).map(([k, t]) => {
      const e = t.$extensions?.[EXT] || {};
      const desc = mode === 'light' ? (e.modeDescriptions?.light ?? '') : (t.$description || '');
      const ls = m.get('--cd-' + k + '-ls');
      return { name: k, value: raw(m.get('--cd-' + k)), desc, ls, type: t.$type || g.$type };
    });
    groups.push({ id: mode || gk, title: mode ? THEME_TITLES[mode] : g.$description, color: g.$type === 'color' || scope === 'theme', theme: mode || null, rows });
  }
  for (const gk of Object.keys(doc)) if (!gk.startsWith('$') && !seen.has(gk)) throw new Error(`catalog: group ${gk} has no place in the catalog order`);
  return groups;
}

// WCAG 2.x relative luminance and contrast; CIE76 ΔE through CIE Lab (D65).
const rgb = (h) => { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255); };
const lum = (c) => { c = c.map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const lab = (h) => {
  const c = rgb(h).map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const x = (c[0] * 0.4124 + c[1] * 0.3576 + c[2] * 0.1805) / 0.95047, y = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, z = (c[0] * 0.0193 + c[1] * 0.1192 + c[2] * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
const dE = (a, b) => { a = lab(a); b = lab(b); return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); };
const grade = (r, min = 4.5) => (r >= 7 ? '<span class="cat-ok">AAA</span>' : r >= min ? '<span class="cat-ok">AA</span>' : r >= 3 ? '<span class="cat-mid">≥3 (крупное/UI)</span>' : '<span class="cat-bad">ниже 3</span>');

function sections(doc, model, src) {
  const lit = resolve(model);
  const groups = displayGroups(doc, model);
  const g = (id) => groups.find((x) => x.id === id);
  const value = (grp, name) => (grp.theme ? lit.themes[grp.theme][name] : lit.primitives[name]);
  const out = {};
  out['tok-total'] = 'Токенов всего: ' + groups.reduce((n, x) => n + x.rows.length, 0) + ' — ' + groups.map((x) => x.id + ' ' + x.rows.length).join(' · ');

  out['tok-colors'] = groups.filter((x) => x.color).map((x) => {
    let h = '<h3 class="cat-h3">' + esc(x.title) + ' <small>' + x.rows.length + ' · --cd-*</small></h3>';
    h += '<div class="cat-sw"' + (x.theme === 'light' ? ' data-cd-theme="light" style="padding:12px;border-radius:12px;background:var(--cd-bg)"' : '') + '>';
    for (const t of x.rows) {
      const shown = t.value.charAt(0) === '{' ? t.value.replace(/[{}]/g, '') + ' · ' + value(x, t.name) : t.value;
      h += '<div class="cat-swc"><div class="c" style="background:var(--cd-' + t.name + ')"></div><div class="t"><div class="n">--cd-' + t.name +
        '</div><div class="v">' + esc(shown) + '</div>' + (t.desc ? '<div class="r">' + esc(t.desc) + '</div>' : '') + '</div></div>';
    }
    return h + '</div>';
  }).join('');

  for (const th of ['dark', 'light']) {
    const T = lit.themes[th];
    out['ct-' + th] = '<tr><th>пара</th><th>образец</th><th>контраст</th><th></th></tr>' + PAIRS[th].map(([fg, bg, min]) => {
      const r = ratio(T[fg], T[bg]);
      return '<tr><td><code>' + fg + ' / ' + bg + '</code></td><td><span class="cat-sample" style="color:var(--cd-' + fg + ');background:var(--cd-' + bg +
        ')">Aa Saved</span></td><td class="mono">' + r.toFixed(2) + '</td><td>' + grade(r, min) + '</td></tr>';
    }).join('');
  }

  // People: a person colour is a token person-N with its badge text person-N-on (D1.5). A colour without its -on
  // token refuses the build: the people table and the avatars draw the pair.
  const prow = g('person').rows;
  const people = prow.filter((t) => !t.name.endsWith('-on'));
  for (const t of people) if (!prow.some((o) => o.name === t.name + '-on')) throw new Error(`catalog: person colour ${t.name} has no ${t.name}-on (badge text)`);
  const canvas = lit.themes.dark.canvas;
  out['ct-person'] = '<tr><th>цвет человека</th><th>рамка на холсте (≥3)</th><th>ближайший другой (ΔE)</th><th>текст бейджа (≥4.5)</th></tr>' +
    people.map((t) => {
      const c = lit.primitives[t.name], on = lit.primitives[t.name + '-on'];
      const r1 = ratio(c, canvas), r2 = ratio(on, c);
      let near = null, nd = Infinity;
      for (const o of people) if (o !== t) { const d = dE(c, lit.primitives[o.name]); if (d < nd) { nd = d; near = o; } }
      return '<tr><td><span class="cd-label cd-label--sm cd-label--person cd-label--solid" style="--cd-p:var(--cd-' + t.name + ');--cd-pon:var(--cd-' + t.name + '-on)">--cd-' +
        t.name + ' ' + t.value + '</span></td><td class="mono">' + r1.toFixed(2) + ' ' + grade(r1, 3) + '</td><td class="mono">' + near.name + ' · ΔE ' +
        nd.toFixed(0) + '</td><td class="mono">' + r2.toFixed(2) + ' ' + grade(r2) + '</td></tr>';
    }).join('');
  out['ava-persons'] = people.map((t, i) => '<span class="cd-ava cd-ava--24" style="--cd-p:var(--cd-' + t.name + ');--cd-pon:var(--cd-' + t.name + '-on)">' +
    String.fromCharCode(65 + i) + '</span>').join('');

  out['ty-app'] = g('text').rows.map((t) => '<div class="cat-type-row"><code><b>--cd-' + t.name + '</b>' + t.value + ' · ' + esc(t.desc) +
    '</code><div><div style="font:var(--cd-w-regular) var(--cd-' + t.name + ') var(--cd-font-sans)">Describe the change — @ to mention a frame</div>' +
    '<div style="font:var(--cd-w-regular) var(--cd-' + t.name + ') var(--cd-font-mono);color:var(--cd-text-2)">HERO · 1440 × 900 · building…</div></div></div>').join('');
  out['ty-site'] = g('display').rows.map((t) => '<div class="cat-type-row"><code><b>--cd-' + t.name + '</b>' + t.value + (t.ls ? ' · ' + t.ls : '') +
    (t.desc ? ' · ' + esc(t.desc) : '') + '</code><div style="font:var(--cd-w-semibold) var(--cd-' + t.name + ') var(--cd-font-sans);' +
    (t.ls ? 'letter-spacing:var(--cd-' + t.name + '-ls);' : '') + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis">From idea to design.</div></div>').join('');
  out['ty-font'] = g('font').rows.map((t) => {
    const s = t.type === 'fontFamily' ? 'font:15px var(--cd-' + t.name + ')' : 'font:15px var(--cd-font-sans);font-weight:var(--cd-' + t.name + ')';
    return '<div class="cat-type-row"><code><b>--cd-' + t.name + '</b>' + esc(t.value).slice(0, 60) + (t.value.length > 60 ? '…' : '') +
      (t.desc ? ' · ' + esc(t.desc) : '') + '</code><div style="' + s + '">CoDis — Share canvas 0123456789</div></div>';
  }).join('');

  out['sp-space'] = '<h3 class="cat-h3" style="margin-top:0">Отступы <small>' + g('space').rows.length + '</small></h3>' +
    g('space').rows.map((t) => '<div class="cat-space"><span>--cd-' + t.name + '</span><i style="width:var(--cd-' + t.name + ')"></i>' + t.value + '</div>').join('');
  out['sp-h'] = '<h3 class="cat-h3" style="margin-top:0">Высоты <small>' + g('h').rows.length + '</small></h3>' +
    g('h').rows.map((t) => '<div class="cat-space" style="height:auto;margin-bottom:6px"><span>--cd-' + t.name + '</span><i style="width:24px;height:var(--cd-' +
      t.name + ');border-radius:2px"></i>' + t.value + ' · ' + esc(t.desc) + '</div>').join('');
  out.rad = g('r').rows.map((t) => '<div><i style="border-radius:var(--cd-' + t.name + ')"></i>--cd-' + t.name + ' · ' + t.value +
    '<br><span style="color:var(--cd-text-3)">' + esc(t.desc) + '</span></div>').join('');
  out['sh-dark'] = out['sh-light'] = g('shadow').rows.map((t) => '<div style="box-shadow:var(--cd-' + t.name + ')">--cd-' + t.name + '<br>' + esc(t.desc) + '</div>').join('');
  out.mo = g('motion').rows.map((t) => {
    const kind = MOTION_DEMO[t.name] || (t.type === 'duration' ? 'dot' : null);
    const demo = {
      dot: '<div class="track"><span class="dot cat-move" data-dur="' + t.name + '" style="transition:transform var(--cd-' + t.name + ') var(--cd-ease)"></span></div>',
      curve: '<div class="track"><svg viewBox="0 0 100 20" preserveAspectRatio="none" style="width:100%;height:20px"><path d="M2 18 C 42 18, 22 2, 98 2" fill="none" stroke="var(--cd-accent)" stroke-width="1.5"/></svg></div>',
      spin: '<div class="track" style="display:flex;align-items:center;padding-left:6px"><i class="cd-ind cd-ind--spin cd-ind--accent"></i></div>',
      pulse: '<div class="track" style="display:flex;align-items:center;padding-left:8px;color:var(--cd-accent)"><i class="cd-ind cd-ind--pulse"></i></div>',
      shimmer: '<div class="track"><span class="cd-ind cd-ind--shimmer" style="height:100%;border-radius:0"></span></div>',
    }[kind];
    if (!demo) throw new Error(`catalog: motion token ${t.name} has no demo`);
    return '<div class="cat-mo"><span>--cd-' + t.name + '</span>' + demo + '<span>' + esc(t.value) + (t.desc ? ' · ' + esc(t.desc) : '') + '</span></div>';
  }).join('');
  out.zl = g('z').rows.map((t) => '<div><span>--cd-' + t.name + '</span><span>' + t.value + ' · ' + esc(t.desc) + '</span></div>').join('');

  out['nav-components'] = [...src.matchAll(/<article class="cat-comp" id="([\w-]+)">\s*<div class="cat-ch"><h3>([^<]*)<\/h3><code>([^<]*)<\/code>/g)]
    .map(([, id, title, code]) => '<a href="#' + id + '">' + title.trim() + ' <span style="color:var(--cd-text-3)">' + code + '</span></a>').join('');
  return out;
}

function iconsNote(sprite) {
  const src = [...sprite.matchAll(/<symbol\b[^>]*\bid="i-([\w-]+)"[^>]*\bdata-src="([^"]+)"/g)];
  const lucide = src.filter(([, , s]) => s.startsWith('lucide:')).length;
  const own = src.filter(([, , s]) => s === 'own').map(([, id]) => id);
  const codis = src.filter(([, , s]) => s === 'codis').map(([, id]) => id);
  return `Иконки каталога: Lucide (ISC, см. THIRD_PARTY.md) — ${lucide}; знак CoDis из кода оболочки: ${codis.join(', ')}; свои: ${own.join(', ')} (нарисованы для каталога).`;
}

// Icon placeholders {{i:name[:size|:cd-class]}} of the catalog sources (same markup as the mock).
const icons = (s) => s.replace(/\{\{i:([\w-]+)(?::([\w-]+))?\}\}/g, (_, n, a) =>
  '<svg class="i' + (a ? (/^\d+$/.test(a) ? ' i-' + a : ' cd-' + a) : '') + '"><use href="#i-' + n + '"/></svg>');

export function buildCatalog(root, doc, model) {
  const read = (f) => readFileSync(join(root, 'catalog-src', f), 'utf8');
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const sprite = read('sprite.svg');
  const body = icons(SRC_PARTS.map((p) => read(p + '.html')).join(''));
  const gen = { ...sections(doc, model, body), 'icons-note': iconsNote(sprite) };
  const used = new Set();
  const filled = body.replace(/\{\{(gen:([\w-]+)|version)\}\}/g, (m, k, id) => {
    if (k === 'version') return version;
    if (!(id in gen)) throw new Error(`catalog: no generator for {{gen:${id}}}`);
    used.add(id);
    return gen[id];
  });
  for (const id of Object.keys(gen)) if (!used.has(id)) throw new Error(`catalog: section ${id} has no place in catalog-src`);
  if (/\{\{/.test(filled)) throw new Error('catalog: unexpanded placeholder ' + /\{\{[^}]*\}\}/.exec(filled)[0]);
  return '<!doctype html>\n<html lang="ru" data-cd-theme="dark">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>CoDis DS — каталог ' + version + '</title>\n' +
    '<link rel="stylesheet" href="../dist/tokens.css">\n<link rel="stylesheet" href="../dist/base.css">\n<link rel="stylesheet" href="../dist/components.css">\n' +
    '<style>\n' + read('catalog.css') + '</style>\n</head>\n<body>\n' + sprite + filled + '\n</body>\n</html>\n';
}
