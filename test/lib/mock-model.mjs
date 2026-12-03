// Expected token model = mock v2 (test/fixtures/mock-v2) + the agreed delta (delta.json, from ds-0a/delta-M.md).
// Guards compare the package with this model, never with the package's own generator.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tokenScopes, parseRules } from './css.mjs';
import { resolveIn } from './resolve.mjs';

export const FIX = new URL('../fixtures/mock-v2/', import.meta.url);
export const read = (name) => readFileSync(new URL(name, FIX), 'utf8');

// sha256 of the fixture files: the first two are copies of mock-v2/src (analysis §0); tokens-static.html is line
// 670 of mock-v2/index.pub.html (sha256 6291037215c0b1edeeb34313201aa010701707d42354c2fe974873166fd36f79), the baked
// `<style id="cd-tokens-static">` that the owner approved.
export const FIXTURE_SHA256 = {
  'tokens.part': 'f6eda948426ad2558a672183a4e23f7a2b2aacfaf17a40494331648f3aeb98b6', // gitleaks:allow (sha256 of a public fixture)
  'components.css': 'e72b362a8c0344a29119da05e8c31b57601d4cb4d10e4d352b96ca12af4d450d', // gitleaks:allow (sha256 of a public fixture)
  'tokens-static.html': '1fd884af9deac4a3796cadfd405421ebe1f697fa1b1e4a62d57bcf4f3bfa306c', // gitleaks:allow (sha256 of a public fixture)
  // Copies of mock-v2/src (the catalog of the mock; its sprite.part is not taken: G7, owner's variant A).
  'catalog.head.html': '2cbf7de78f77f8289ab2c03044ec7465d583371a8dd91ab55fa2f399da6dc14d', // gitleaks:allow (sha256 of a public fixture)
  'catalog.comp1.html': 'cc54f925065274b24c82774ea7b9559810492d801b06621641229a63ee51ac16', // gitleaks:allow (sha256 of a public fixture)
  'catalog.comp2.html': 'd4292eb5d66dcfa42733e2523322822acc36b9f14ea3c8a98ae14525906023ab', // gitleaks:allow (sha256 of a public fixture)
  'catalog.comp3.html': 'e32212c594c6f93f32478b71c016bce2a020403d535089b37bf2a3c330c84cb7', // gitleaks:allow (sha256 of a public fixture)
  'catalog.comp4.html': '966f383eda46ffffca046bdebf371cee1d6a8dc1d5a3c1ae6f3253902a781b40', // gitleaks:allow (sha256 of a public fixture)
  'catalog.ex.html': '0c739288734504d04876087028186dc87bdd0b670edc0cd91c6680aa7651228d', // gitleaks:allow (sha256 of a public fixture)
  'catalog.css': 'fd18ec168fdaa902bf9c43605f6defe9a76f6ccb1ed841aa4983a576d9cdbfc3', // gitleaks:allow (sha256 of a public fixture)
  'catalog.js.part': 'f87c4b9fec05996e2e87b12dc51cc9032d49323a096bacbfe754c0d89b8413c9', // gitleaks:allow (sha256 of a public fixture)
  'map.js.part': '1ae83b25cc1071aa0eefb2dcaeb84e2eac2afa7ab9664a364f330a334bcff0bc', // gitleaks:allow (sha256 of a public fixture)
  'tokens-gen.part': 'd2e2d9284a306a8340841b5f860660aebd8aaedb0e051953004e6aa7b3c1c80e', // gitleaks:allow (sha256 of a public fixture)
};
export function fixtureHashErrors() {
  const errs = [];
  for (const [f, want] of Object.entries(FIXTURE_SHA256)) {
    const got = createHash('sha256').update(readFileSync(new URL(f, FIX))).digest('hex');
    if (got !== want) errs.push(`fixture ${f}: sha256 ${got}, expected ${want}`);
  }
  return errs;
}

export const SCOPE_SELECTOR = {
  root: ':root',
  dark: ':root,[data-cd-theme="dark"]',
  light: '[data-cd-theme="light"]',
  themed: ':root,[data-cd-theme]',
};

export const delta = JSON.parse(read('delta.json'));

const toCss = (v) => String(v).replace(/\{([\w-]+)\}/g, 'var(--cd-$1)');

// Rows of the mock token table (one row = one token; `ls` extras are part of their row) with the delta applied.
export function expectedRows() {
  const src = read('tokens.part');
  const json = src.slice(src.indexOf('>') + 1, src.lastIndexOf('</script>'));
  const T = JSON.parse(json);
  const rows = [];
  for (const g of T.groups) {
    const scope = g.kind === 'theme' ? g.id : g.kind === 'shadow' ? 'themed' : 'root';
    if (g.kind === 'theme' && SCOPE_SELECTOR[g.id] !== g.selector) throw new Error('mock theme selector changed: ' + g.selector);
    for (const t of g.tokens) rows.push({ name: t[0], scope, value: t[1], extra: t[4] || null });
  }
  for (const c of delta.tokens.change) {
    const r = rows.find((x) => x.name === c.name && x.scope === c.scope);
    if (!r || r.value !== c.from) throw new Error(`delta ${c.id}: ${c.scope} ${c.name} is not ${c.from} in the mock`);
    r.value = c.to;
  }
  for (const a of delta.tokens.add) {
    if (rows.some((x) => x.name === a.name && x.scope === a.scope)) throw new Error(`delta ${a.id}: ${a.name} exists`);
    rows.push({ name: a.name, scope: a.scope, value: a.value, extra: null });
  }
  return rows;
}

// Map<scopeKey, Map<'--cd-name', cssValue>> from the rows, by the rules of the mock generator (tokens-gen.part).
export function expectedScopes() {
  const out = new Map(Object.keys(SCOPE_SELECTOR).map((k) => [k, new Map()]));
  for (const r of expectedRows()) {
    const m = out.get(r.scope);
    m.set('--cd-' + r.name, toCss(r.value));
    if (r.extra) for (const k of Object.keys(r.extra)) m.set('--cd-' + r.name + '-' + k, r.extra[k]);
  }
  return out;
}

// The approved baked CSS (tokens-static.html) with the delta applied: Map<selector, Map<name, value>>.
export function expectedStaticScopes() {
  const html = read('tokens-static.html');
  const css = html.replace(/^<style id="cd-tokens-static">/, '').replace(/<\/style>\s*$/, '');
  const { scopes, dups } = tokenScopes(css);
  if (dups.length) throw new Error('mock baked css has duplicates: ' + dups.join(', '));
  for (const c of delta.tokens.change) {
    const m = scopes.get(SCOPE_SELECTOR[c.scope]);
    const k = '--cd-' + c.name;
    if (m.get(k) !== toCss(c.from)) throw new Error(`delta ${c.id}: baked ${k} is ${m.get(k)}`);
    m.set(k, toCss(c.to));
  }
  for (const a of delta.tokens.add) scopes.get(SCOPE_SELECTOR[a.scope]).set('--cd-' + a.name, toCss(a.value));
  return scopes;
}

// Literal value of every name as seen inside one theme of the expected model (see resolveIn).
export const resolvedTheme = (theme, keep) => resolveIn(expectedScopes(), theme, keep);

// Expected css/components.css and css/base.css as rule lists: the mock components.css with delta.css applied — a
// selector replaced (selectorReplace, exact selector text), declarations replaced inside the rule body (replace),
// rules added before or after a rule of the mock (add), the global rules moved in order to base.css, and the custom properties
// renamed in every body and @property prelude (rename, whole names only). `withoutFrame` leaves out the entries
// marked "frame" (the frame contract, K12 ds-0b1): the approved look before it.
export const renameProps = (text) => {
  let out = text;
  for (const [from, to] of Object.entries(delta.css.rename?.props || {})) out = out.replace(new RegExp('(?<![\\w-])' + from + '(?![\\w-])', 'g'), to);
  return out;
};
export function expectedCssRules({ withoutFrame = false } = {}) {
  const mock = parseRules(read('components.css'));
  const move = new Set(delta.css.moveToBase);
  const take = (x) => !(withoutFrame && x.frame);
  const adds = (delta.css.add || []).filter(take), reps = delta.css.replace.filter(take), sels = (delta.css.selectorReplace || []).filter(take);
  const errs = [], comp = [], base = [], used = new Set();
  const ren = (r) => ({ ...r, selector: r.selector.startsWith('@property') ? renameProps(r.selector) : r.selector, body: r.body == null ? r.body : renameProps(r.body) });
  for (const r of mock) {
    for (const a of adds) {
      if (a.before && r.at.length === 0 && r.selector === a.before.replace(/\{$/, '')) { comp.push(...parseRules(a.rule).map(ren)); used.add(a.id); }
    }
    let body = r.body, selector = r.selector;
    for (const x of reps) {
      if (r.at.length === 0 && r.selector === x.selector) {
        if (!body.includes(x.from)) errs.push(`delta ${x.id}: "${x.from}" not in mock ${x.selector}`);
        body = body.replace(x.from, x.to);
        used.add(x.id);
      }
    }
    for (const x of sels) if (r.at.length === 0 && r.selector === x.from) { selector = x.to; used.add(x.id); }
    const rr = ren({ ...r, selector, body });
    if (r.at.length === 0 && move.has(r.selector)) base.push(rr); else comp.push(rr);
    for (const a of adds) {
      if (a.after && r.at.length === 0 && r.selector === a.after) { comp.push(...parseRules(a.rule).map(ren)); used.add(a.id); }
    }
  }
  for (const x of [...reps, ...adds, ...sels]) if (!used.has(x.id)) errs.push(`delta ${x.id}: its rule is not in the mock`);
  if (base.length !== move.size) errs.push(`mock has ${base.length} of ${move.size} rules to move`);
  return { comp, base, errs };
}

// The mock token table (tokens.part JSON, mock form) with delta.tokens applied: changed values and descriptions,
// added tokens in their group (a new group goes after the one it names). The mock catalog script reads this form.
export function expectedTokenDoc() {
  const src = read('tokens.part');
  const T = JSON.parse(src.slice(src.indexOf('>') + 1, src.lastIndexOf('</script>')));
  const gid = (scope, name) => scope === 'dark' || scope === 'light' ? scope : T.groups.find((g) => g.tokens.some((t) => t[0] === name))?.id;
  for (const c of delta.tokens.change) {
    const g = T.groups.find((x) => x.id === gid(c.scope, c.name));
    const t = g.tokens.find((x) => x[0] === c.name);
    t[1] = c.to; t[2] = c.description;
  }
  for (const n of delta.tokens.newGroups || []) {
    const i = T.groups.findIndex((g) => g.id === n.after);
    T.groups.splice(i + 1, 0, { id: n.group, title: n.title, kind: n.kind, tokens: [] });
  }
  for (const a of delta.tokens.add) T.groups.find((g) => g.id === a.group).tokens.push([a.name, a.value, a.description]);
  return T;
}
