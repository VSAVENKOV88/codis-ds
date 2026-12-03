# CoDis design system

Design tokens and components of [CoDis](https://codis.cc): one JSON source of tokens, generated `tokens.css` /
`tokens.mjs`, and framework-free `cd-*` CSS components. React wrappers come later.

## Install

```sh
npm install @codis-ds/core
```

The package has no dependencies and no install scripts.

## Use

```html
<link rel="stylesheet" href="node_modules/@codis-ds/core/dist/tokens.css">
<link rel="stylesheet" href="node_modules/@codis-ds/core/dist/components.css">
<!-- only on CoDis pages: global reset and body; not inside a canvas frame -->
<link rel="stylesheet" href="node_modules/@codis-ds/core/dist/base.css">

<button class="cd-btn cd-btn--primary">Share</button>
```

| Export | File | What |
|---|---|---|
| `@codis-ds/core/tokens.css` | `dist/tokens.css` | CSS custom properties `--cd-*` |
| `@codis-ds/core/components.css` | `dist/components.css` | components, only `cd-*` classes |
| `@codis-ds/core/base.css` | `dist/base.css` | reset, `body`, `.i` icon sizes, `.mono` (global selectors) |
| `@codis-ds/core/tokens.mjs` | `dist/tokens.mjs` + `.d.mts` | `tokens.primitives`, `tokens.themes.dark`, `tokens.themes.light` as literal values |
| `@codis-ds/core/tokens.json` | `dist/tokens.json` | the token source (DTCG) |

The CSS files have no `@import` and no `url()`, so they work under `Content-Security-Policy: style-src 'self'`
(linked) or `style-src 'sha256-…'` (inlined in one `<style>`).

An installer that collects every CSS file of the package (the CoDis canvas does) lists `dist/tokens.css`,
`dist/components.css` and `dist/base.css`. Take `base.css` only for a whole CoDis page: inside a canvas frame its
global reset would restyle the user's page.

### Themes

Dark is the default (`:root`). Any element with `data-cd-theme="light"` (or `"dark"`) switches the theme of its
subtree; themes nest. Shadow tokens that use theme colours (`--cd-ring`, `--cd-focus-ring`, `--cd-accent-halo`,
`--cd-select-ring`) are redeclared on every `[data-cd-theme]`, so a nested theme gets its own.

`--cd-select-ring` reads the canvas zoom `--cd-zoom` where the token is declared (on `:root` or the theme element), not
on the selected node; for a canvas selection outline use the `.cd-sel` component, which reads `--cd-zoom` on itself.

The package names only its own custom properties, all `--cd-*`, so the custom properties of a page never reach the
components.

### Person colours

Each of the eight people has a colour `--cd-person-N` and a text colour for that colour `--cd-person-N-on`. Put the
class `cd-person-N` on the badge, avatar or selection element itself; it sets both, so no inline `style=""` is
needed (one is refused by a CSP without `'unsafe-inline'`). The attachment badges of the chat take
`cd-badge-font`, `cd-badge-figma`, `cd-badge-image` or `cd-badge-other`.

```html
<span class="cd-label cd-label--person cd-label--solid cd-person-2">Anna</span>
<span class="cd-ava cd-person-2">AN</span>
<div class="cd-sel cd-sel--person cd-person-2"><span class="cd-sel__tag">Anna</span></div>
```

Another colour goes in the same two properties, `--cd-p` (the colour) and `--cd-pon` (text on it), set on the
element itself. `--cd-pon` is registered as not inherited (`@property`), so an element that sets only `--cd-p` gets
white text, never the text colour of another person set on an ancestor.

### Avatar stack

`cd-ava-group--stack` shows who is on a canvas. The status is a ring around each avatar, not a dot: a 2 px gap in
the colour of the surface under the stack, then a 2 px ring in the person colour; neighbours overlap by their rings.
`.is-editing` adds a soft halo of the same colour (no animation), `.is-away` dims the avatar to .45 and drops the
ring, `cd-ava--more` («+N») has the gap only, and `cd-ava__dot` is not drawn inside the stack. The gap is `--cd-bg`
(the app bar); on another surface set `--cd-ava-gap` on the stack or an ancestor, e.g.
`--cd-ava-gap: var(--cd-surface-raised)`.

```html
<div class="cd-ava-group cd-ava-group--stack" role="group" aria-label="On this canvas">
  <span class="cd-ava cd-ava--24 cd-person-1 is-editing" title="Anna · Editing">A</span>
  <span class="cd-ava cd-ava--24 cd-person-2" title="Max">M</span>
  <span class="cd-ava cd-ava--24 cd-person-5 is-away" title="Jo · Idle">J</span>
</div>
```

### In a canvas frame

A canvas frame loads `tokens.css` and `components.css` over the Tailwind preflight of its template, without
`base.css`. Components do not inherit the font or the text colour of the frame page: each root sets the font and
colour of the system. Indicator and Divider outside another component are the exception for colour: they set only
the font, so a standalone Indicator draws in the text colour of the frame page (`currentColor`), and Divider draws no
text. An icon `svg` inside a component is 14 × 14 px, drawn by `currentColor` with a 2 px stroke, so
a Lucide icon (`lucide-react`, 24 px by default) looks as in the catalog; the catalog sizes `i-9`, `i-11`, `i-12`,
`i-16` work inside components too.

### Catalog

`catalog/index.html` shows every token and every component state. It is built with the package and has no script,
so it opens under `script-src 'none'` and from the file system; it links `../dist/*.css`. Its icons are a resource
of the catalog, not an export of the package: all but three are from Lucide (ISC, see
[THIRD_PARTY.md](THIRD_PARTY.md)); `i-mark` is the CoDis mark, `i-stop` and `i-spark` were drawn for the catalog.

### In JavaScript

```js
import { tokens } from '@codis-ds/core/tokens.mjs';
tokens.themes.dark.bg;   // "#101811"
```

Values are literals for places without CSS variables (e-mail, strict-CSP pages). `select-ring` and `accent-halo`
are computed by CSS in place and keep their `var()` references.

## Tokens source

`tokens/tokens.json` follows the [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/).
Conventions on top of it, under the vendor key `$extensions["cc.codis"]`:

- the CSS name of a token is `--cd-<token key>`; keys are unique in the file;
- every top-level group has `scope`: `root` (`:root`), `theme` (the theme group: `$value` is dark, `modes.light`
  is light) or `themed` (values that use theme tokens, declared on `:root,[data-cd-theme]`);
- `css` holds a CSS value that DTCG types cannot express (`color-mix()`, `calc()`); `$value` then holds the
  nearest DTCG value for other tools;
- type-scale tokens are `dimension` font sizes with `lineHeight` (CSS value `size/line-height`) and, for the
  display scale, `letterSpacing` (extra name `--cd-<key>-ls`).

## Develop

```sh
npm ci
npm run build   # tokens/tokens.json + css/*.css -> dist/; catalog-src/ -> catalog/index.html
npm test        # all guards (test/*-run.mjs); npm test -- --only <name>
```

`dist/` and `catalog/index.html` are not committed; `npm pack` builds them. The secrets guard needs a running Docker
(pinned gitleaks image); the browser guards run Chromium and WebKit from Playwright. The catalog guards compare the
built catalog with the approved mock (`test/fixtures/mock-v2/`) plus the agreed delta (`delta.json`).

## License

MIT, see [LICENSE](LICENSE). Third-party notices: [THIRD_PARTY.md](THIRD_PARTY.md).
