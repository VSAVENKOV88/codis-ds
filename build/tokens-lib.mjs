// Token compiler: tokens/tokens.json (Design Tokens Community Group, Format Module 2025.10) -> CSS custom
// properties, a resolved JS object and its types. No clock, no locale, no file access except readSource, so the
// output is a function of the source only.
//
// Source conventions (vendor extension key "cc.codis", DTCG §5.2.3):
// - CSS name of a token is --cd-<token key>; keys are unique across the whole file (the group is only a folder).
// - Every top-level group declares $extensions["cc.codis"].scope:
//     root   -> :root (theme-independent values; may not refer to the theme group);
//     theme  -> one group; $value is the first mode (dark: :root,[data-cd-theme="dark"]), every other mode
//               (light: [data-cd-theme="light"]) is in the token's $extensions["cc.codis"].modes;
//     themed -> :root,[data-cd-theme] — values that refer to theme tokens are redeclared on every theme scope,
//               because var() inside a custom property is substituted where the property is declared
//               (CSS Custom Properties §3), so a nested theme would otherwise inherit the outer theme's value.
// - A value CSS needs but DTCG types cannot express is written in $extensions["cc.codis"].css (references as
//   {path}); $value then holds the nearest DTCG value for other tools. Such tokens keep their references in the
//   resolved JS object too.
// - dimension tokens may carry $extensions["cc.codis"].lineHeight (CSS value "size/line-height", the font
//   shorthand fragment) and letterSpacing (an extra name --cd-<key>-ls).

import { readFileSync } from 'node:fs';

export const EXT = 'cc.codis';
export const SCOPE_SELECTOR = {
  root: ':root',
  dark: ':root,[data-cd-theme="dark"]',
  light: '[data-cd-theme="light"]',
  themed: ':root,[data-cd-theme]',
};
const THEME_MODES = ['dark', 'light'];

export class TokenError extends Error {}
const fail = (msg) => { throw new TokenError(msg); };

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const ext = (node) => (isObj(node) && isObj(node.$extensions) && isObj(node.$extensions[EXT]) ? node.$extensions[EXT] : {});
const REF = /\{([^{}]+)\}/g;
const NAME = /^[a-z0-9][a-z0-9_-]*$/;

export function fmtNum(n, where) {
  if (typeof n !== 'number' || !Number.isFinite(n)) fail(`${where}: not a number: ${JSON.stringify(n)}`);
  return String(n).replace(/^(-?)0\./, '$1.');
}

// Collects tokens: [{ path, key, group, scope, type, node }]; type is the token's or the nearest group's $type.
function collect(doc) {
  if (!isObj(doc)) fail('tokens.json: the root is not an object');
  const out = [];
  for (const [gk, g] of Object.entries(doc)) {
    if (gk.startsWith('$')) continue;
    if (!isObj(g) || '$value' in g) fail(`${gk}: a top-level entry must be a group`);
    const scope = ext(g).scope;
    if (!['root', 'theme', 'themed'].includes(scope)) fail(`${gk}: group scope ${JSON.stringify(scope)} is not root, theme or themed`);
    (function walk(node, path, type) {
      for (const [k, t] of Object.entries(node)) {
        if (k.startsWith('$')) continue;
        if (!isObj(t)) fail(`${path}.${k}: not a token or group`);
        if (/[{}.]/.test(k)) fail(`${path}.${k}: name contains { } or . (DTCG §5.1.1)`);
        const p = path + '.' + k;
        if ('$value' in t) {
          if (!NAME.test(k)) fail(`${p}: token key ${k} is not a CSS identifier part [a-z0-9_-]`);
          out.push({ path: p, key: k, group: gk, scope, type: t.$type || type, node: t });
        } else walk(t, p, t.$type || type);
      }
    })(g, gk, g.$type);
  }
  return out;
}

const aliasOf = (v) => (typeof v === 'string' && /^\{[^{}]+\}$/.test(v) ? v.slice(1, -1) : null);

export function compile(doc) {
  const list = collect(doc);
  const byPath = new Map(list.map((t) => [t.path, t]));
  const themeGroups = [...new Set(list.filter((t) => t.scope === 'theme').map((t) => t.group))];
  if (themeGroups.length !== 1) fail(`exactly one theme group expected, found ${themeGroups.length}`);
  const modes = ext(doc[themeGroups[0]]).modes;
  if (JSON.stringify(modes) !== JSON.stringify(THEME_MODES)) fail(`${themeGroups[0]}: modes must be ${JSON.stringify(THEME_MODES)}, found ${JSON.stringify(modes)}`);

  // CSS names are global: one key, one CSS name, one place in the file.
  const owner = new Map();
  const claim = (name, path) => {
    if (owner.has(name)) fail(`duplicate CSS name --cd-${name}: ${owner.get(name)} and ${path}`);
    owner.set(name, path);
  };
  for (const t of list) {
    claim(t.key, t.path);
    if (ext(t.node).letterSpacing !== undefined) claim(t.key + '-ls', t.path + ' (letterSpacing)');
  }

  const target = (t, p) => {
    const x = byPath.get(p);
    if (!x) fail(`${t.path}: unknown alias {${p}}`);
    return x;
  };
  // Type of an alias token is the type of the token it refers to (DTCG §5.2.2).
  const typeOf = (t, seen = new Set()) => {
    if (t.type) return t.type;
    const a = aliasOf(t.node.$value);
    if (a == null) fail(`${t.path}: no $type on the token or its groups (DTCG §5.2.2)`);
    if (seen.has(t.path)) fail(`${t.path}: alias cycle`);
    seen.add(t.path);
    return typeOf(target(t, a), seen);
  };

  // References of every value a token contributes to the CSS (all modes, css extension).
  const refsOf = (t) => {
    const out = [];
    const walk = (x) => {
      if (typeof x === 'string') for (const m of x.matchAll(REF)) out.push(m[1]);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (isObj(x)) Object.values(x).forEach(walk);
    };
    walk([t.node.$value, ext(t.node).modes || null, ext(t.node).css || null]);
    return out;
  };
  for (const t of list) for (const r of refsOf(t)) target(t, r);
  const state = new Map();
  const visit = (t, stack) => {
    if (state.get(t.path) === 2) return;
    if (state.get(t.path) === 1) fail(`alias cycle: ${stack.concat(t.path).join(' -> ')}`);
    state.set(t.path, 1);
    for (const r of refsOf(t)) visit(byPath.get(r), stack.concat(t.path));
    state.set(t.path, 2);
  };
  for (const t of list) visit(t, []);
  // A :root value is computed once for the whole page, so it may not depend on a theme token.
  const themeDep = new Map();
  const dependsOnTheme = (t) => {
    if (themeDep.has(t.path)) return themeDep.get(t.path);
    const r = t.scope === 'theme' || refsOf(t).some((p) => dependsOnTheme(byPath.get(p)));
    themeDep.set(t.path, r);
    return r;
  };
  for (const t of list) if (t.scope === 'root' && dependsOnTheme(t)) fail(`${t.path}: a root-scope token refers to the theme (directly or through an alias); put it in a themed group`);

  const cssRef = (t, p) => 'var(--cd-' + target(t, p).key + ')';
  const subRefs = (t, s) => s.replace(REF, (_, p) => cssRef(t, p));

  const toCss = (t, type, v, where) => {
    const a = aliasOf(v);
    if (a != null) return cssRef(t, a);
    switch (type) {
      case 'color': return color(v, where);
      case 'dimension': return dimension(v, where, false);
      case 'duration': {
        if (!isObj(v) || !['ms', 's'].includes(v.unit)) fail(`${where}: duration must be {value, unit: ms|s}`);
        return fmtNum(v.value, where) + v.unit;
      }
      case 'cubicBezier': {
        if (!Array.isArray(v) || v.length !== 4) fail(`${where}: cubicBezier must be an array of four numbers`);
        if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) fail(`${where}: cubicBezier x outside [0, 1]`);
        return 'cubic-bezier(' + v.map((n) => fmtNum(n, where)).join(',') + ')';
      }
      case 'fontFamily': {
        const arr = typeof v === 'string' ? [v] : v;
        if (!Array.isArray(arr) || !arr.length || arr.some((s) => typeof s !== 'string' || !s)) fail(`${where}: fontFamily must be a string or an array of strings`);
        return arr.map((s) => (/^[A-Za-z0-9-]+$/.test(s) ? s : '"' + s.replace(/["\\]/g, '\\$&') + '"')).join(', ');
      }
      case 'fontWeight': {
        if (typeof v === 'number' && v >= 1 && v <= 1000) return fmtNum(v, where);
        if (FONT_WEIGHTS[v]) return String(FONT_WEIGHTS[v]);
        return fail(`${where}: fontWeight must be 1…1000 or a DTCG weight name`);
      }
      case 'number': return fmtNum(v, where);
      case 'shadow': {
        const arr = Array.isArray(v) ? v : [v];
        return arr.map((s, i) => {
          const w = `${where} shadow[${i}]`;
          if (!isObj(s)) fail(`${w}: not a shadow object`);
          for (const k of ['color', 'offsetX', 'offsetY', 'blur', 'spread']) if (!(k in s)) fail(`${w}: ${k} missing`);
          if ('inset' in s && typeof s.inset !== 'boolean') fail(`${w}: inset must be boolean`);
          const sp = dimension(s.spread, w, true);
          return (s.inset ? 'inset ' : '') + [dimension(s.offsetX, w, true), dimension(s.offsetY, w, true), dimension(s.blur, w, true)].join(' ') +
            (sp === '0' ? '' : ' ' + sp) + ' ' + toCss(t, 'color', s.color, w + ' color');
        }).join(', ');
      }
      default: return fail(`${where}: type ${JSON.stringify(type)} is not supported`);
    }
  };

  const scopes = new Map(Object.keys(SCOPE_SELECTOR).map((k) => [k, new Map()]));
  const tokens = [];
  for (const t of list) {
    const type = typeOf(t);
    const e = ext(t.node);
    const value = (v, where) => {
      let css = toCss(t, type, v, where);
      if (type === 'dimension' && e.lineHeight !== undefined) {
        css += '/' + (typeof e.lineHeight === 'number' ? fmtNum(e.lineHeight, where + ' lineHeight') : dimension(e.lineHeight, where + ' lineHeight', false));
      }
      return css;
    };
    let main = value(t.node.$value, t.path);
    const keep = typeof e.css === 'string';
    if (e.css !== undefined) {
      if (!keep) fail(`${t.path}: $extensions["${EXT}"].css must be a string`);
      main = subRefs(t, e.css);
    }
    if ((e.lineHeight !== undefined || e.letterSpacing !== undefined) && type !== 'dimension') fail(`${t.path}: lineHeight/letterSpacing only on dimension tokens`);
    const name = '--cd-' + t.key;
    if (t.scope === 'theme') {
      const m = isObj(e.modes) ? e.modes : {};
      const extra = Object.keys(m).filter((k) => !THEME_MODES.slice(1).includes(k));
      if (extra.length) fail(`${t.path}: unknown theme modes ${extra.join(', ')}`);
      scopes.get('dark').set(name, main);
      for (const mode of THEME_MODES.slice(1)) {
        if (!(mode in m)) fail(`${t.path}: no value for theme mode ${mode} (theme keys must be equal)`);
        scopes.get(mode).set(name, keep ? main : value(m[mode], `${t.path} (${mode})`));
      }
    } else {
      if (e.modes !== undefined) fail(`${t.path}: modes are only allowed in the theme group`);
      scopes.get(t.scope).set(name, main);
      if (e.letterSpacing !== undefined) scopes.get(t.scope).set(name + '-ls', dimension(e.letterSpacing, t.path + ' letterSpacing', false));
    }
    tokens.push({ path: t.path, name: t.key, scope: t.scope, type, keepRefs: keep });
  }
  return { tokens, scopes };
}

const FONT_WEIGHTS = { thin: 100, hairline: 100, 'extra-light': 200, 'ultra-light': 200, light: 300, normal: 400, regular: 400, book: 400,
  medium: 500, 'semi-bold': 600, 'demi-bold': 600, bold: 700, 'extra-bold': 800, 'ultra-bold': 800, black: 900, heavy: 900,
  'extra-black': 950, 'ultra-black': 950 };

// DTCG Color module: { colorSpace: "srgb", components: [r, g, b] in 0…1, alpha?, hex? }. Opaque colours are
// written as #RRGGBB, translucent ones as rgba(r,g,b,a) with 0…255 channels.
function color(v, where) {
  if (!isObj(v) || v.colorSpace !== 'srgb') fail(`${where}: colour must be {colorSpace: "srgb", components, …}`);
  const c = v.components;
  if (!Array.isArray(c) || c.length !== 3 || c.some((x) => typeof x !== 'number' || x < 0 || x > 1)) fail(`${where}: components must be three numbers in [0, 1]`);
  const bytes = c.map((x) => Math.round(x * 255));
  const hex = '#' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  if (v.hex !== undefined && String(v.hex).toUpperCase() !== hex) fail(`${where}: hex ${v.hex} does not match components (${hex})`);
  const a = v.alpha === undefined ? 1 : v.alpha;
  if (typeof a !== 'number' || a < 0 || a > 1) fail(`${where}: alpha must be in [0, 1]`);
  return a === 1 ? hex : `rgba(${bytes.join(',')},${fmtNum(a, where)})`;
}

// DTCG dimension { value, unit: px|rem }. Inside a shadow a zero length is written as 0.
function dimension(v, where, zeroBare) {
  if (!isObj(v) || !['px', 'rem'].includes(v.unit)) fail(`${where}: dimension must be {value, unit: px|rem}`);
  if (zeroBare && v.value === 0) return '0';
  return fmtNum(v.value, where) + v.unit;
}

// --- emitters ------------------------------------------------------------------------------------------------

const HEADER = 'Generated by build/gen.mjs from tokens/tokens.json. Do not edit.';

export function emitCss(model) {
  let s = '/* ' + HEADER + ' */\n';
  for (const [k, sel] of Object.entries(SCOPE_SELECTOR)) {
    const m = model.scopes.get(k);
    if (!m.size) continue;
    s += '\n' + sel + ' {\n' + [...m].map(([n, v]) => `  ${n}: ${v};\n`).join('') + '}\n';
  }
  return s;
}

// Literal values: primitives (root scope) and, per theme, the theme and themed tokens with var(--cd-x)
// substituted. Tokens whose CSS comes from the css extension keep it as written (references included).
export function resolve(model) {
  const keep = new Set(model.tokens.filter((t) => t.keepRefs).map((t) => '--cd-' + t.name));
  const inTheme = (theme) => {
    const all = new Map([...model.scopes.get('root'), ...model.scopes.get(theme), ...model.scopes.get('themed')]);
    const sub = (v) => v.replace(/var\(--cd-([\w-]+)\)/g, (m, n) => (all.has('--cd-' + n) ? sub(all.get('--cd-' + n)) : m));
    const res = {};
    for (const [k, v] of all) res[k.slice(5)] = keep.has(k) ? v : sub(v);
    return res;
  };
  const pick = (r, scopeKeys) => Object.fromEntries(scopeKeys.flatMap((s) => [...model.scopes.get(s).keys()]).map((k) => [k.slice(5), r[k.slice(5)]]));
  const dark = inTheme('dark'), light = inTheme('light');
  return {
    primitives: pick(dark, ['root']),
    themes: { dark: pick(dark, ['dark', 'themed']), light: pick(light, ['light', 'themed']) },
  };
}

export function emitMjs(model) {
  return '// ' + HEADER + '\n' +
    '// Values are literals (for e-mails and strict-CSP pages that cannot use var()); composite values that CSS\n' +
    '// computes in place (select-ring, accent-halo) keep their var() references.\n' +
    'export const tokens = ' + JSON.stringify(resolve(model), null, 2) + ';\n';
}

export function emitDts(model) {
  const r = resolve(model);
  const obj = (o, ind) => '{\n' + Object.keys(o).map((k) => `${ind}  readonly ${JSON.stringify(k)}: string;\n`).join('') + ind + '}';
  return '// ' + HEADER + '\n' +
    'export type CodisPrimitives = ' + obj(r.primitives, '') + ';\n' +
    'export type CodisTheme = ' + obj(r.themes.dark, '') + ';\n' +
    'export interface CodisTokens {\n  readonly primitives: CodisPrimitives;\n  readonly themes: { readonly dark: CodisTheme; readonly light: CodisTheme };\n}\n' +
    'export declare const tokens: CodisTokens;\n';
}

export const emitJson = (doc) => JSON.stringify(doc, null, 2) + '\n';

export const readSource = (file) => JSON.parse(readFileSync(file, 'utf8'));
