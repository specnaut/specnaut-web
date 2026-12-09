# DESIGN.md — how specnaut-web looks, and how it is held to it

The approved target is the mockups under [`design/mockups/`](design/mockups/). This file states the
rules the site keeps, how the build wires them, what enforces each one, and every place the site
deviates from the mockups, with the reason.

## The rules

1. **Dark only.** Every page is the dark site on the `space-900` ground, whatever the visitor's
   system prefers.
2. **The plate.** A page heading may set one or two of its words on a tilted peach label; no other
   emphasis competes with it.
3. **Contrast.** Text holds at least 4.5:1 against the surface it sits on, glass included.
4. **Responsive.** Tailwind's own breakpoints: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Nothing
   scrolls sideways at 375px. A touch target is 44px on a phone and may be 32px from `md`; a link
   inside running text is exempt. Type steps at the breakpoints.
5. **The crew.** Each hero shows one arrangement of robots per width tier, fewer the narrower the
   screen, and no robot covers the copy it floats around.
6. **Motion.** Everything that moves stops under the system's reduced-motion setting and under the
   page's own "Pause motion" switch; a stopped page reads the same.
7. **Styling.** Tailwind only, from the one theme. No hand-written stylesheet and no inline style; a
   value that differs per element (a robot's delay, its spot) is a class generated from typed data.
8. **Nothing from a third party at load.** The fonts, the stylesheet and the scripts are served by
   the site itself.

## The theme and the stylesheet

- **One theme source: [`design/mockups/tw.js`](design/mockups/tw.js).** The mockups load it after
  Tailwind's Play CDN; the build evaluates the same file (`scripts/theme.ts`) and hands it to
  Tailwind 3 run in-process (`scripts/tailwind.ts`). Tokens, keyframes and the named surfaces
  (`glass`, `bot-drift`, `rise`…) live there and nowhere else.
- **One stylesheet, compiled: `/site.css`.** `deno task docs:css` writes it into `docs-dist/`;
  nothing in the repository is a stylesheet. Tailwind and postcss are pinned by `npm:` specifiers
  and a frozen lockfile, with no `node_modules`, so no package script runs.
- **The fonts are the site's own** (`scripts/fonts.ts`): the four families the theme names, from
  Fontsource packages pinned in `deno.json`, Latin subsets in woff2. Their `@font-face` rules head
  `/site.css` and the files are served from `/fonts/`; each family's OFL licence is in
  [`LICENSES/`](LICENSES/).
- **The first screen paints in its own faces.** The faces a first screen sets (`FIRST_PAINT` in
  `scripts/fonts.ts`) are preloaded by the shared head and `font-display: block`: their text appears
  once they are in, never in a fallback first. Every other face swaps, so text below the fold never
  waits. Each family is followed in the theme by `<family> fallback`, a local Arial or Courier New
  face the build shapes on the family's own files (`scripts/font_metrics.ts`): sized to its width,
  given its line box, so a face arriving late moves no block up or down. The host's ten-minute cache
  needs no change: a returning visitor's fonts revalidate beside the stylesheet.
- **Tailwind reads the source tree, never the built pages** (`docs/site/`, `scripts/`, and the
  fragments the build renders from data). A built page holds release notes fetched at build time;
  scanned, a class written in one would become live CSS.
- **Rendered Markdown is styled from outside.** The docs and every release body come out of the GFM
  sanitizer, which keeps only its own short list of classes (a heading's `anchor`, an alert's
  `markdown-alert-*`); their look is descendant variants (`[&_h2]:…`) on the trusted wrapper around
  them, spelled in `scripts/prose.ts`. A table keeps its words whole, its header labels and code
  tokens on one line, and scrolls sideways inside a focusable region the build puts around it
  (`scrollableTables`), never the page; the region's edge fades where more of it lies.

## Enforcement

| Rule                                  | Held by                                                                                                  |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------- |
| 1. Dark only                          | `tests/page_template_test.ts`, and `e2e/site_test.ts` with the system preferring light and dark          |
| 3. Contrast                           | `tests/contrast_test.ts` from the tw.js tokens, and axe in `deno task test:browser`                      |
| 4. No sideways scroll, touch size     | `e2e/site_test.ts` (`deno task test:browser`), at 375, 640, 768, 1024 and 1280 px                        |
| 5. Robots per tier, clear of the copy | the same: the copy is marked `data-keep-clear`, and a page with none marked fails                        |
| 6. Motion stops when asked            | the same under reduced motion, and `e2e/motion_test.ts` for the switch                                   |
| 7. No stylesheet beside the theme     | `tests/styling_contract_test.ts`: no CSS file under `docs/site/`                                         |
| 7. No inline style                    | the same test (sources and built pages), and every page's CSP (`style-src 'self'`)                       |
| 8. Nothing from a third party         | the same test (the CSP's `style-src` and `font-src`), `tests/fonts_test.ts`, and the browser checks' log |
| The first screen in its own faces     | `tests/fonts_test.ts`, `tests/font_metrics_test.ts`, and `e2e/fonts_test.ts` at every width tier         |

## Behaviour without a stylesheet's help

Plain ES modules under `docs/site/js/`, each an enhancement of a page that reads the same without
it: `motion.js` (whether anything may move, and the bar's "Pause motion" switch, remembered across
visits), `sky.js` (the canvas of stars and comets), `nav.js` (the bar docking), `parallax.js`,
`copy.js` (the copy buttons, with their live region), `tables.js` (which edge of a wide table's
region fades; a table that fits leaves the tab order), `board.js` over the pure, unit-tested
`board_model.js`, and `docs.js` (code copy buttons, the contents' search, the section marker). With
motion off no timer or frame loop that drives an animation runs.

## Deviations from the mockups

1. **Dark only, whatever the visitor's preference** (rule 1). "Light and dark" in the issue is read
   as both system preferences rendering the dark site, which the browser checks verify. The theme
   toggle is retired.
2. **Per-robot values are generated classes, not inline custom properties.** The mockups pass a
   robot's delay as an inline `--delay`; this site's CSP allows no inline style, so
   `scripts/crew.ts` writes each value as an arbitrary class (`[--delay:190ms]`, `left-[13%]`) from
   typed data, and Tailwind compiles them.
3. **The docs stay one page.** The mockup's previous/next links belong to a multi-page manual;
   `/docs/` is one page (its Markdown twin is `/llms.txt`), so they are left out. Its contents are
   the page's own headings.
4. **The install command stays on the home.** The closing band carries it under the prompt, with its
   copy button, for a visitor with no agent at hand.
5. **The footer carries every page's links.** The bar hides them on a phone, as drawn; without them
   a phone reader would have no way to the changelog.
6. **Release notes are the releases' own.** The mockup groups invented notes as Added, Changed,
   Fixed; the site renders each release body as published, its headings in the mockup's group style.
   A release's kind is the first part of its version that moved since the highest stable release
   below it; the latest stable release, a major and a minor carry a robot.
7. **Six robot spots are nudged by 1 to 4%** where a figure grazed the real copy, which is wider
   than the mockup's (`scripts/crew_tiers.ts`).
8. **The board's working dot is `cyan-eye` and pulses only with motion allowed** (the mockup's
   `bg-cyan-300 animate-pulse` is a palette class outside the theme, and would pulse under reduced
   motion). The "Log in" button is 44px tall on a phone, 40px from `md`.
9. **The bar carries a "Pause motion" switch** the mockups do not draw (rule 6): the board, the sky
   and the drift otherwise run for as long as the page is open.
10. **The fonts are self-hosted** (rule 8); the mockups load them from Google Fonts.
11. **Indigo text on glass is `indigo-soft`** (rule 3). Glass rides over the fixed sky, so its text
    passes the glow's brightest stop, where the mockups' `indigo-brand` falls to 3.95:1; the glass
    bands' eyebrows and the links in rendered Markdown take `indigo-soft` (4.89:1 there).
12. **`design/mockups/login.html` is not built here**: sign-in is served by the hosted app.
