// G5: dist/tokens.mjs imports in Node with no side effect (no output, no new globals); its values equal the
// resolved values of the expected tokens (mock v2 + delta) — primitives, and per theme the semantic and shadow
// tokens, resolved to literals except the composites select-ring and accent-halo, which keep their references.
// dist/tokens.d.mts passes `tsc --noEmit` (typescript 5.9.3, the frame's tsc) for a consumer importing
// '@codis-ds/core/tokens.mjs' through the package exports, with moduleResolution nodenext and bundler.
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildTo, run, tmp, verdict } from './lib/util.mjs';
import { expectedScopes, resolvedTheme } from './lib/mock-model.mjs';

const v = verdict('tokens-mjs');
const KEEP = new Set(['--cd-select-ring', '--cd-accent-halo']);
const out = tmp('g5');
const b = buildTo(out);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const probe = `const before = new Set(Object.getOwnPropertyNames(globalThis));
const m = await import(${JSON.stringify(join(out, 'tokens.mjs'))});
const added = Object.getOwnPropertyNames(globalThis).filter((k) => !before.has(k));
process.stdout.write(JSON.stringify({ keys: Object.keys(m), added, tokens: m.tokens }));`;
  const r = run(process.execPath, ['--input-type=module', '-e', probe]);
  let res = null;
  try { res = JSON.parse(r.stdout); } catch { v.fail('import failed or printed output: ' + r.out.slice(0, 1500)); }
  if (res) {
    v.check(JSON.stringify(res.keys) === '["tokens"]', `exports ${res.keys}, expected only tokens`);
    v.check(res.added.length === 0, 'import added globals: ' + res.added.join(','));
    const sc = expectedScopes();
    const strip = (m) => Object.fromEntries([...m].map(([k, x]) => [k.slice(5), x]));
    const dark = resolvedTheme('dark', KEEP), light = resolvedTheme('light', KEEP);
    const pick = (r, names) => strip(new Map([...names].map((k) => [k, r.get(k)])));
    const want = {
      primitives: pick(dark, sc.get('root').keys()),
      themes: {
        dark: pick(dark, [...sc.get('dark').keys(), ...sc.get('themed').keys()]),
        light: pick(light, [...sc.get('light').keys(), ...sc.get('themed').keys()]),
      },
    };
    for (const part of ['primitives', 'themes.dark', 'themes.light']) {
      const g = part.split('.').reduce((o, k) => o && o[k], res.tokens) || {};
      const w = part.split('.').reduce((o, k) => o[k], want);
      for (const k of Object.keys(w)) v.check(g[k] === w[k], `${part}.${k}: ${JSON.stringify(g[k])}, expected ${JSON.stringify(w[k])}`);
      for (const k of Object.keys(g)) v.check(k in w, `${part}: extra ${k}`);
    }
    v.check(res.tokens.themes.dark['select-ring'].includes('var(--cd-select)') && res.tokens.themes.dark['accent-halo'].includes('var(--cd-accent)'),
      'composites must keep their references');
  }
  // tsc on a consumer through the package exports (types condition of ./tokens.mjs).
  const tsc = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
  const ver = run(process.execPath, [tsc, '--version']);
  v.check(/Version 5\.9\.3\b/.test(ver.out), 'typescript 5.9.3 expected in node_modules: ' + ver.out.trim());
  const proj = tmp('g5tsc');
  const pkgDir = join(proj, 'node_modules', '@codis-ds', 'core');
  mkdirSync(pkgDir, { recursive: true });
  cpSync(join(ROOT, 'package.json'), join(pkgDir, 'package.json'));
  cpSync(out, join(pkgDir, 'dist'), { recursive: true });
  writeFileSync(join(proj, 'package.json'), '{"type":"module"}');
  writeFileSync(join(proj, 'consumer.mts'), `import { tokens } from '@codis-ds/core/tokens.mjs';
const bg: string = tokens.themes.dark.bg;
const ok: string = tokens.themes.light.ok;
const pine: string = tokens.primitives['pine-950'];
// @ts-expect-error unknown token names are type errors
const nope: string = tokens.themes.dark['no-such-token'];
export { bg, ok, pine, nope };
`);
  for (const mr of [['nodenext', 'nodenext'], ['esnext', 'bundler']]) {
    const t = run(process.execPath, [tsc, '--noEmit', '--strict', '--module', mr[0], '--moduleResolution', mr[1], '--target', 'es2022', join(proj, 'consumer.mts')], { cwd: proj });
    v.check(t.code === 0, `tsc --moduleResolution ${mr[1]}: exit ${t.code}\n${t.out.slice(0, 1500)}`);
  }
}
v.finish();
