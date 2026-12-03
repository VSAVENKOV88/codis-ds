// K12 (ds-0b1, эталон п.6), сторож тестера: корни компонентов не наследуют шрифт и цвет страницы кадра. frame-page
// сравнивает кадр на preflight Tailwind, где у страницы weight, style и letter-spacing те же, что у body из base.css;
// здесь та же страница кадра (preflight, tokens.css, components.css, без base.css, <html> без data-cd-theme) несёт
// свой шрифт и цвет на body — курсив, 700, 21px/40px, засечки, красный, разрядка 3px — как кадр, где ИИ задал шрифт
// страницы. Для каждого элемента компонентов (класс cd-* или внутри него) 255 состояний и раздела примеров
// font-family, font-size, line-height, font-weight, font-style и color равны каталогу; оба движка.
// Indicator и Divider вне других компонентов рисуют цветом окружения (currentColor, frame-page visible()) и не несут
// текста: их color и font-style не сравниваются. letter-spacing не сравнивается: шрифт корня задан сокращением font,
// которое разрядку не сбрасывает, и разрядка страницы доходит до всех компонентов — открытый вопрос координатору
// (test.md ds-0b1), не клетка K12.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, buildPackage, tmp, verdict } from './lib/util.mjs';
import { serve, STATE_SELECTOR, EX_IDS, freezeAnimations } from './lib/catalog.mjs';

const v = verdict('frame-own-page-font');
const PROPS = ['font-family', 'font-size', 'line-height', 'font-weight', 'font-style', 'color'];
const PAGE = 'body{font:italic 700 21px/40px Georgia,serif;color:rgb(255,0,0);letter-spacing:3px}';
const dir = tmp('k12own');
const b = buildPackage(dir);
if (v.check(b.code === 0, 'build failed: ' + b.out.slice(-1500))) {
  const html = readFileSync(join(dir, 'catalog', 'index.html'), 'utf8');
  const baseLink = '<link rel="stylesheet" href="../dist/base.css">';
  v.check(html.includes(baseLink) && html.includes('<html lang="ru" data-cd-theme="dark">'), 'catalog head is not as expected');
  mkdirSync(join(dir, 'frame'));
  writeFileSync(join(dir, 'frame', 'preflight.css'), readFileSync(join(ROOT, 'test', 'fixtures', 'frame', 'tailwind-preflight-3.4.19.css')));
  writeFileSync(join(dir, 'frame', 'page.css'), 'html,body,#root{margin:0;padding:0}\n' + PAGE);
  const frame = html.replace('<html lang="ru" data-cd-theme="dark">', '<html lang="ru">')
    .replace(baseLink, '<link rel="stylesheet" href="../frame/preflight.css"><link rel="stylesheet" href="../frame/page.css">');
  writeFileSync(join(dir, 'catalog', 'frame-own.html'), frame);
  const srv = await serve(dir, null);
  const pw = await import('playwright');
  const visible = ({ selector, ids, props }) => {
    const roots = [...document.querySelectorAll(selector)].concat(ids.map((id) => document.getElementById(id)));
    return roots.map((root) => {
      const out = [];
      (function walk(el, path, inside) {
        const comp = inside || [...el.classList].some((c) => c.startsWith('cd-'));
        if (comp) {
          const cs = getComputedStyle(el);
          const own = inside || !(el.classList.contains('cd-ind') || el.classList.contains('cd-div')) ? props : props.filter((p) => p !== 'color' && p !== 'font-style');
          out.push([path, el.tagName.toLowerCase() + '.' + [...el.classList].join('.'), own.map((p) => p + ': ' + cs.getPropertyValue(p))]);
        }
        if (el.tagName.toLowerCase() === 'svg') return;
        let k = 0;
        for (const c of el.children) { if (el === root && c.tagName === 'FIGCAPTION') continue; walk(c, path + '/' + k++, comp); }
      })(root, '', false);
      return out;
    });
  };
  try {
    for (const engine of ['chromium', 'webkit']) {
      const browser = await pw[engine].launch();
      try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const read = async (f) => {
          const p = await ctx.newPage();
          const errors = [];
          p.on('pageerror', (e) => errors.push(e.message));
          await p.goto(srv.url + '/catalog/' + f, { waitUntil: 'load' });
          await p.evaluate(freezeAnimations);
          const body = await p.evaluate(() => { const c = getComputedStyle(document.body); return [c.fontStyle, c.fontWeight, c.color].join(' '); });
          const r = await p.evaluate(visible, { selector: STATE_SELECTOR, ids: EX_IDS, props: PROPS });
          for (const e of errors) v.fail(`${engine} ${f}: ${e}`);
          await p.close();
          return { body, r };
        };
        const cat = await read('index.html'), fr = await read('frame-own.html');
        v.check(fr.body === 'italic 700 rgb(255, 0, 0)', `${engine}: the page font is not applied to body (${fr.body}) — the check cannot tell`);
        let n = 0, els = 0;
        const seen = new Map();
        cat.r.forEach((root, i) => root.forEach(([path, what, want], j) => {
          els++;
          const got = fr.r[i] && fr.r[i][j];
          if (!got || got[0] !== path) { v.fail(`${engine} root ${i + 1}: element ${path} missing`); return; }
          const d = want.map((x, k) => [x, got[2][k]]).filter(([x, y]) => x !== y).map(([x, y]) => `${x} / page ${y.split(': ')[1]}`);
          if (!d.length) return;
          n++;
          const key = what + ' ' + d.join('; ');
          if (!seen.has(key)) seen.set(key, `${engine} root ${i + 1} ${path || '(root)'} <${got[1]}>: ${d.join('; ')}`);
        }));
        for (const msg of seen.values()) v.fail(msg);
        v.info(`${engine}: ${els} component elements, ${n} take the font or colour of the page`);
        await ctx.close();
      } finally { await browser.close(); }
    }
  } finally { await srv.close(); }
}
v.finish();
