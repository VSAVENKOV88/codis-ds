// Expected token model = mock v2 (test/fixtures/mock-v2) + the agreed delta (delta.json, from ds-0a/delta-M.md).
// Guards compare the package with this model, never with the package's own generator.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tokenScopes } from './css.mjs';
import { resolveIn } from './resolve.mjs';

export const FIX = new URL('../fixtures/mock-v2/', import.meta.url);
const read = (name) => readFileSync(new URL(name, FIX), 'utf8');

// sha256 of the fixture files: the first two are copies of mock-v2/src (analysis §0); tokens-static.html is line
// 670 of mock-v2/index.pub.html (sha256 6291037215c0b1edeeb34313201aa010701707d42354c2fe974873166fd36f79), the baked
// `<style id="cd-tokens-static">` that the owner approved.
export const FIXTURE_SHA256 = {
  'tokens.part': 'f6eda948426ad2558a672183a4e23f7a2b2aacfaf17a40494331648f3aeb98b6', // gitleaks:allow (sha256 of a public fixture)
  'components.css': 'e72b362a8c0344a29119da05e8c31b57601d4cb4d10e4d352b96ca12af4d450d', // gitleaks:allow (sha256 of a public fixture)
  'tokens-static.html': '1fd884af9deac4a3796cadfd405421ebe1f697fa1b1e4a62d57bcf4f3bfa306c', // gitleaks:allow (sha256 of a public fixture)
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
