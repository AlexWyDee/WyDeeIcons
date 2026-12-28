# WyDee Icons

A React icon library with over 1,000 icons. Every icon comes in three shapes (sharp, soft, round), and most come in three fills (outline, solid, tonal).

## Usage

Pick a shape by choosing the import path, then use it across your app:

```tsx
import { Home, Search } from 'wydee-icons/round'; // or /sharp, /soft

<Home />
<Home fill="solid" />
<Home fill="tonal" secondaryColor="#7aa7ff" />
<Search size={32} aria-label="Search" />
```

Icons take the surrounding text color. Requires React 17 or later. The package is ESM only.

| Prop | Default | Notes |
|---|---|---|
| `fill` | `'outline'` | `'outline'`, `'solid'` or `'tonal'`. Outline-only icons reject the others in TypeScript. |
| `size` | `24` | Height, as a number or CSS length. Wide icons keep their proportions. |
| `secondaryColor` | icon color | Color of the lighter layers in tonal icons. |
| `secondaryOpacity` | as drawn | Becomes `1` when `secondaryColor` is set. |
| `title` | none | Accessible name. Icons without a `title` or `aria-label` are hidden from screen readers. |

Other props, including `ref`, go to the `<svg>`.

## How it works

- `icons/<name>/` holds one cleaned SVG per variant plus `meta.json`. Figma is the source; don't edit these by hand.
- `npm run sync` updates `icons/` from the Figma library and lists anything that needs fixing there. `npm run sync -- --check` only reports.
- `npm run build` checks the set is complete, generates the components and compiles them to `dist/`.
- `npm test` builds, then runs the tests and type checks.
- `npm run site` runs the website in `site/`: a home page and a searchable library of every icon. `npm run site:build` builds it to `site/dist/`.

## Syncing from Figma

1. In Figma, open **Settings → Security → Personal access tokens** and create a token with the **File content: read** scope.
2. Create a file named `.env` in this folder containing `FIGMA_TOKEN=` followed by the token. Git ignores this file; never commit or share it.
3. Run `npm run sync`, check the changes with `git diff`, then run `npm test`.

Every icon is a component set whose variants are labelled `Fill=Outline|Solid|Tonal, Style=Sharp|Soft|Round`. The set's description becomes its search tags, and the heading of the frame it sits in becomes its category. An icon with a problem is skipped and keeps its previous version.

## Site

Every push to `main` tests the library and publishes the site to https://alexwydee.github.io/WyDeeIcons/.

The home page's large icon grids are drawn by `npm run grids`, from the list in `scripts/hero-grids.mjs`. Run it again if any of those icons change.

Every page asks for a passcode, set in `site/gate.html`, and each browser remembers it once entered. It keeps casual visitors out but is not real security: this repo, including the passcode, is public.

The switch on every page flips between today's site and the paid version being prepared. Both live in the same pages: `site/versions.html` holds the switch, and `site/free-icons.json` lists the icons that would be free. Marking an icon as Pro only changes what the Library shows; its artwork still reaches the browser.

## License

All rights reserved. See [LICENSE](LICENSE).
