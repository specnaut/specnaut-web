/// <reference lib="dom" />
// The built site in a real browser, at every width tier, with the visitor's
// system preferring light and dark (the site is dark only, so both must render
// the dark site), and once more with reduced motion. Run after docs:build:
// `deno task test:browser`. SCREENSHOT_DIR, when set, keeps a screenshot of
// every page at 375, 768 and 1280 px, from the top down to SHOT_DEPTH.

import { assert, assertEquals } from "@std/assert";
import type { Browser, Page } from "playwright-core";
import axe from "axe-core";
import { context, launch, PAGES, SCHEMES, serveSite, type Setting, WIDTHS } from "./_browser.ts";
import { type Layout, measureLayout } from "./_measure.ts";

const SPACE_900 = "rgb(12, 12, 16)";

/** Robots out on each hero, by width: one arrangement per tier (DESIGN.md, rule 5). */
const BOTS: Record<string, number[]> = {
  "/": [3, 4, 6, 8, 10],
  "/docs/": [2, 2, 3, 3, 5],
  "/changelog/": [2, 2, 3, 3, 5],
};
const SHOTS = Deno.env.get("SCREENSHOT_DIR");
const SHOT_WIDTHS = new Set([375, 768, 1280]);
/** How far down a screenshot reaches: the whole changelog, captured at once, outlasts the timeout. */
const SHOT_DEPTH = 6000;

/** Loads `path` at `setting`; the page's layout once its fonts are in, and every problem met. */
async function visit(browser: Browser, origin: string, path: string, setting: Setting) {
  const { ctx, problems } = await context(browser, setting);
  const page = await ctx.newPage();
  await page.goto(origin + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.evaluate(measureLayout);
  await shoot(page, path, setting);
  return { ctx, page, layout, problems };
}

async function shoot(page: Page, path: string, s: Setting): Promise<void> {
  if (!SHOTS || !SHOT_WIDTHS.has(s.width) || s.reduced) return;
  const slug = path === "/" ? "home" : path.replaceAll("/", "");
  await page.waitForTimeout(1500); // the robots' arrival and the copy's rise
  const height = Math.min(SHOT_DEPTH, await page.evaluate(() => document.body.scrollHeight));
  const clip = { x: 0, y: 0, width: s.width, height };
  await page.screenshot({
    path: `${SHOTS}/${slug}-${s.width}-${s.scheme}.png`,
    fullPage: true,
    clip,
  });
}

/** What holds at every width, in either preference. */
function assertLayout(path: string, layout: Layout, s: Setting, problems: string[]): void {
  assertEquals(problems, [], "a CSP violation, a console error or a missing file");
  assert(layout.overflow <= 0, `scrolls sideways by ${layout.overflow}px`);
  assertEquals(layout.grounds, [SPACE_900, SPACE_900], "the ground is not space-900");
  if (s.width === 375) assertEquals(layout.smallTargets, [], "a target under 44px at 375");
  assert(layout.keepClear > 0, "no copy is marked data-keep-clear: the overlap check is vacuous");
  assertEquals(layout.overlaps, [], "a robot covers the copy");
  const tier = (WIDTHS as readonly number[]).indexOf(s.width);
  assertEquals(layout.bots, BOTS[path][tier], `robots out at ${s.width}px`);
}

const browser = await launch();
const site = await serveSite();

for (const path of PAGES) {
  Deno.test(`${path} renders the dark site at every width, whatever the preference`, async (t) => {
    for (const width of WIDTHS) {
      for (const scheme of SCHEMES) {
        await t.step(`${width}px, prefers ${scheme}`, async () => {
          const setting = { width, scheme };
          const { ctx, layout, problems } = await visit(browser, site.origin, path, setting);
          await ctx.close();
          assertLayout(path, layout, setting, problems);
        });
      }
    }
  });

  Deno.test(`${path} under reduced motion runs no animation`, async () => {
    const setting = { width: 1280, scheme: "dark", reduced: true } as const;
    const { ctx, page, problems } = await visit(browser, site.origin, path, setting);
    await page.waitForTimeout(2000);
    const running = (await page.evaluate(measureLayout)).running;
    await ctx.close();
    assertEquals(problems, []);
    assertEquals(running, [], "an animation runs under reduced motion");
  });

  Deno.test(`${path} passes axe's colour contrast check`, async () => {
    const setting = { width: 1280, scheme: "dark", reduced: true } as const;
    const { ctx, page } = await visit(browser, site.origin, path, setting);
    await page.evaluate(axe.source);
    const violations = await page.evaluate(async () => {
      // deno-lint-ignore no-explicit-any
      const result = await (globalThis as any).axe.run(document, {
        runOnly: ["color-contrast"],
      });
      // deno-lint-ignore no-explicit-any
      return result.violations.flatMap((v: any) => v.nodes.map((n: any) => n.target.join(" ")));
    });
    await ctx.close();
    assertEquals(violations, [], "text under 4.5:1");
  });
}

globalThis.addEventListener("unload", () => {
  browser.close();
  site.close();
});
