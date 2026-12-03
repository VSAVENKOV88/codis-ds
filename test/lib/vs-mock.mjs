// C7/C8 (V3) and K2 for one engine: the built catalog against mock v2 + delta (test/lib/catalog.mjs), in the normal
// mode and with prefers-reduced-motion: reduce. States: the 253 demo subtrees of #components (figure without its
// figcaption, .cat-mx > *); token sections: the containers the mock script fills, built statically by the package;
// examples: the three screens of the examples section (K5, ds-0b1).
// Equal: tags, attributes (except id), own text, every computed property except custom properties, ::before and
// ::after, geometry relative to the root. Animations are paused at their start in both pages before reading.
import { buildPackage, tmp, verdict } from './util.mjs';
import { STATE_SELECTOR, GEN_IDS, EX_IDS, mockCatalogHtml, applyCatalogDelta, freezeAnimations, collect, compareCollected, styleDiffs, serve, delta } from './catalog.mjs';

export async function vsMock(engine) {
  const v = verdict('catalog-vs-mock-' + engine);
  const dir = tmp('vs-' + engine);
  const b = buildPackage(dir);
  if (!v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) return v.finish();
  const srv = await serve(dir, null);
  const pw = await import('playwright');
  const browser = await pw[engine].launch();
  try {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
      const mock = await ctx.newPage(), pkg = await ctx.newPage();
      const errors = [];
      mock.on('pageerror', (e) => errors.push('mock: ' + e.message));
      pkg.on('pageerror', (e) => errors.push('package: ' + e.message));
      await mock.setContent(mockCatalogHtml(), { waitUntil: 'load' });
      await mock.evaluate(applyCatalogDelta, delta.catalog);
      await pkg.goto(srv.url + '/catalog/index.html', { waitUntil: 'load' });
      for (const p of [mock, pkg]) await p.evaluate(freezeAnimations);
      for (const e of errors) v.fail(e);
      const mode = `${engine} ${reducedMotion}`;
      for (const [what, arg] of [['state', { selector: STATE_SELECTOR }], ['section', { ids: GEN_IDS }], ['example', { ids: EX_IDS }]]) {
        const want = await mock.evaluate(collect, arg), got = await pkg.evaluate(collect, arg);
        const label = (i) => `${mode} ${what} ${arg.ids ? '#' + arg.ids[i] : i + 1}`;
        if (what === 'state') v.check(want.length === 253 && got.length === 253, `${mode}: states mock ${want.length}, package ${got.length}, expected 253`);
        const { diffs, styleKeys } = compareCollected(want, got, label);
        for (const d of diffs) v.fail(d);
        if (styleKeys.length) {
          const detail = styleKeys.slice(0, 40);
          const wd = await mock.evaluate(collect, { ...arg, detail }), gd = await pkg.evaluate(collect, { ...arg, detail });
          for (const d of styleDiffs(wd, gd, detail, label)) v.fail(d);
          if (styleKeys.length > detail.length) v.fail(`${mode} ${what}: ${styleKeys.length - detail.length} more elements with style differences`);
        }
        v.info(`${mode} ${what}s: ${got.length} roots, ${got.reduce((n, r) => n + (r ? r.length : 0), 0)} elements, ${diffs.length + styleKeys.length} differences`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
  v.finish();
}
