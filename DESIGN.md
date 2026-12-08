# DESIGN.md — how specnaut-web is wired to the design system

The rules are the shared design system's (`DESIGN-SYSTEM.md` in the Specnaut workspace); the
approved target is the mockups under [`design/mockups/`](design/mockups/). This file records how
this site builds them, and every place it deviates from them, with the reason.

## The theme and the stylesheet

- **One theme source: [`design/mockups/tw.js`](design/mockups/tw.js).** The mockups load it after
  Tailwind's Play CDN; the build evaluates the same file (`scripts/theme.ts`) and hands it to
  Tailwind 3 run in-process (`scripts/tailwind.ts`). Tokens, keyframes and the named surfaces
  (`glass`, `bot-drift`, `rise`…) live there and nowhere else.
- **One stylesheet, compiled: `/site.css`.** `deno task docs:css` writes it into `docs-dist/`;
  nothing in the repository is a stylesheet. Tailwind and postcss are pinned by `npm:` specifiers
  and a frozen lockfile, with no `node_modules`, so no package script runs.
- **Tailwind reads the source tree, never the built pages** (`docs/site/`, `scripts/`, and the
  fragments the build renders from data). A built page holds release notes fetched at build time;
  scanned, a class written in one would become live CSS.
- **Rendered Markdown carries no class.** The docs and every release body come out of the GFM
  sanitizer untouched; their look is descendant variants (`[&_h2]:…`) on the trusted wrapper around
  them, spelled in `scripts/prose.ts`.

## Enforcement (DESIGN-SYSTEM § 7)

| Rule                                                                                                                                | Held by                                                                                               |
| :---------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| No stylesheet beside the theme                                                                                                      | `tests/styling_contract_test.ts`: no CSS file under `docs/site/`                                      |
| No inline style                                                                                                                     | the same test (sources and built pages), and every page's CSP (`style-src` without `'unsafe-inline'`) |
| Every page links the compiled sheet only                                                                                            | the same test                                                                                         |
| Text holds 4.5:1                                                                                                                    | `tests/contrast_test.ts` from the tw.js tokens, and axe in `deno task test:browser`                   |
| No sideways scroll, 44px targets on a phone, robots clear of the copy, robot count per tier, nothing animating under reduced motion | `e2e/site_test.ts` (`deno task test:browser`), at 375, 640, 768, 1024 and 1280 px                     |

## Breakpoints, touch size, type

Tailwind's own `sm` 640, `md` 768, `lg` 1024, `xl` 1280, as the mockups use them. Touch targets are
44px on a phone and may be 32px from `md` (DESIGN-SYSTEM § 5). Type steps at those breakpoints, as
the mockups set it.

## Behaviour without a stylesheet's help

Plain ES modules under `docs/site/js/`, each an enhancement of a page that reads the same without
it: `sky.js` (the canvas of stars and comets), `nav.js` (the bar docking), `parallax.js`, `copy.js`
(the copy buttons, with their live region), `board.js` over the pure, unit-tested `board_model.js`,
and `docs.js` (code copy buttons, the contents' search, the section marker). Under reduced motion no
timer that drives an animation starts.

## Deviations from the mockups

1. **Dark only, whatever the visitor's preference.** The site is dark only (DESIGN-SYSTEM § 1);
   "light and dark" in the issue is read as both system preferences rendering the dark site, which
   the browser checks verify. The theme toggle is retired.
2. **Per-robot values are generated classes, not inline custom properties.** DESIGN-SYSTEM § 7 lets
   a per-instance value travel as an inline `--delay`; this site's CSP allows no inline style, so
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
   A release's kind is the first part of its version that moved; the newest, a major and a minor
   carry a robot.
7. **Five home robot spots are nudged by 1 to 3%** where a figure grazed the real copy, which is
   wider than the mockup's (`scripts/crew_tiers.ts`).
8. **The board's working dot is `cyan-eye` and pulses only with motion allowed** (the mockup's
   `bg-cyan-300 animate-pulse` is a palette class outside the theme, and would pulse under reduced
   motion). The "Log in" button is 44px tall on a phone, 40px from `md`.
9. **`design/mockups/login.html` is not built here**: sign-in is served by the hosted app.
