# CoDis design system

Design tokens and components of [CoDis](https://codis.cc): one JSON source of tokens, generated `tokens.css` /
`tokens.mjs`, and framework-free `cd-*` CSS components. React wrappers come later.

## Install

```sh
npm install @codis/ds
```

The package has no dependencies and no install scripts.

## Use

```html
<link rel="stylesheet" href="node_modules/@codis/ds/dist/tokens.css">
<link rel="stylesheet" href="node_modules/@codis/ds/dist/components.css">
<!-- only on CoDis pages: global reset and body; not inside a canvas frame -->
<link rel="stylesheet" href="node_modules/@codis/ds/dist/base.css">

<button class="cd-btn cd-btn--primary">Share</button>
```

| Export | File | What |
|---|---|---|
| `@codis/ds/tokens.css` | `dist/tokens.css` | CSS custom properties `--cd-*` |
| `@codis/ds/components.css` | `dist/components.css` | components, only `cd-*` classes |
| `@codis/ds/base.css` | `dist/base.css` | reset, `body`, `.i` icon sizes, `.mono` (global selectors) |
| `@codis/ds/tokens.mjs` | `dist/tokens.mjs` + `.d.mts` | `tokens.primitives`, `tokens.themes.dark`, `tokens.themes.light` as literal values |
| `@codis/ds/tokens.json` | `dist/tokens.json` | the token source (DTCG) |

The CSS files have no `@import` and no `url()`, so they work under `Content-Security-Policy: style-src 'self'`
(linked) or `style-src 'sha256-…'` (inlined in one `<style>`).

An installer that collects every CSS file of the package (the CoDis canvas does) lists `dist/tokens.css`,
`dist/components.css` and `dist/base.css`. Take `base.css` only for a whole CoDis page: inside a canvas frame its
global reset would restyle the user's page.

### Themes

Dark is the default (`:root`). Any element with `data-cd-theme="light"` (or `"dark"`) switches the theme of its
subtree; themes nest. Shadow tokens that use theme colours (`--cd-ring`, `--cd-focus-ring`, `--cd-accent-halo`,
`--cd-select-ring`) are redeclared on every `[data-cd-theme]`, so a nested theme gets its own.

`--cd-select-ring` reads `--cz` where the token is declared (on `:root` or the theme element), not on the selected
node; for a canvas selection outline use the `.cd-sel` component.

### Person colours

Each of the eight people has a colour `--cd-person-N` and a text colour for that colour `--cd-person-N-on`. Set
both, `--p` and `--pon`, on the badge, avatar or selection element itself, in your own stylesheet (an inline
`style=""` attribute is refused by a CSP without `'unsafe-inline'`):

```css
.person-2 { --p: var(--cd-person-2); --pon: var(--cd-person-2-on); }
```

```html
<span class="cd-label cd-label--person cd-label--solid person-2">Anna</span>
<span class="cd-ava person-2">AN</span>
<div class="cd-sel cd-sel--person person-2"><span class="cd-sel__tag">Anna</span></div>
```

`--pon` is registered as not inherited (`@property`), so an element that sets only `--p` gets white text, never the
text colour of another person set on an ancestor.

### Catalog

`catalog/index.html` shows every token and every component state. It is built with the package and has no script,
so it opens under `script-src 'none'`; it links `../dist/*.css`. Its icons are from Lucide (ISC, see
[THIRD_PARTY.md](THIRD_PARTY.md)); the icons are a resource of the catalog, not an export of the package.

### In JavaScript

```js
import { tokens } from '@codis/ds/tokens.mjs';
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
