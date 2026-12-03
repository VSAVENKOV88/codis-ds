// T1: the set of tokens and their scopes in tokens/tokens.json equals mock v2 + delta (196 rows, 169 CSS names;
// scopes :root / dark / light / shadow scope); nothing extra, nothing lost. Also pins the fixture hashes.
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { expectedRows, expectedScopes, fixtureHashErrors } from './lib/mock-model.mjs';

const v = verdict('tokens-set');
for (const e of fixtureHashErrors()) v.fail(e);
const { compile, readSource } = await import('../build/tokens-lib.mjs');
const model = compile(readSource(join(ROOT, 'tokens', 'tokens.json')));
const rows = expectedRows();
const exp = expectedScopes();
v.check(rows.length === 196, `expected model has ${rows.length} rows, delta-M.md says 196`);
// A row is one value: a theme token has one per theme (dark $value + light mode), as in the mock table.
const gotRows = model.tokens.reduce((a, t) => a + (t.scope === 'theme' ? 2 : 1), 0);
v.check(gotRows === rows.length, `tokens.json has ${gotRows} token values (${model.tokens.length} tokens), expected ${rows.length}`);
const names = (sc) => new Set([...sc.values()].flatMap((m) => [...m.keys()]));
const expNames = names(exp), gotNames = names(model.scopes);
v.check(expNames.size === 169, `expected model has ${expNames.size} CSS names, delta-M.md says 169`);
v.check(gotNames.size === expNames.size, `CSS names: ${gotNames.size}, expected ${expNames.size}`);
for (const [scope, m] of exp) {
  const got = model.scopes.get(scope) || new Map();
  for (const k of m.keys()) v.check(got.has(k), `${scope}: missing ${k}`);
  for (const k of got.keys()) v.check(m.has(k), `${scope}: extra ${k}`);
}
for (const s of model.scopes.keys()) v.check(exp.has(s), `unexpected scope ${s}`);
v.info(`tokens ${model.tokens.length}, values ${gotRows}, CSS names ${gotNames.size}, scopes ${[...model.scopes.keys()].join(' ')}`);
v.finish();
