// C4: no colour literal in css/components.css and css/base.css — colours come only from tokens (principle 5).
// Literal = hex, a colour function (rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix) or a named colour of
// CSS Color 4 §6.1; the keywords transparent and currentColor are not values of a colour.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, verdict } from './lib/util.mjs';
import { parseRules, parseDecls } from './lib/css.mjs';

const NAMED = 'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'.split(' ');
const FUNCS = /(^|[^\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\s*\(/i;

const v = verdict('css-no-color-literals');
v.check(NAMED.length === 148, `named colour list has ${NAMED.length}, CSS Color 4 §6.1 has 148`);
const named = new Set(NAMED);
let decls = 0;
for (const f of ['components.css', 'base.css']) {
  let src;
  try { src = readFileSync(join(ROOT, 'css', f), 'utf8'); } catch { v.fail(`css/${f} missing`); continue; }
  for (const r of parseRules(src)) {
    if (r.body == null) continue;
    for (const [prop, val] of parseDecls(r.body)) {
      decls++;
      const plain = val.replace(/"[^"]*"|'[^']*'/g, '""');
      const where = `${f} ${r.selector} { ${prop}: ${val} }`;
      v.check(!/#[0-9a-f]{3,8}\b/i.test(plain), 'hex colour: ' + where);
      v.check(!FUNCS.test(plain), 'colour function: ' + where);
      for (const id of plain.match(/-?-?[a-z_][\w-]*/gi) || []) if (!id.startsWith('--') && named.has(id.toLowerCase())) v.fail(`named colour ${id}: ${where}`);
    }
  }
}
v.info(`${decls} declarations scanned`);
v.finish();
