/// <reference lib="dom" />
// Issue #43: the first screen paints in its own faces, never in a fallback first. The faces it
// sets are preloaded and block (scripts/fonts.ts, FIRST_PAINT); every other face swaps, and a
// face arriving late moves nothing, its fallback being shaped like it. Run after docs:build.

import { assert, assertEquals } from "@std/assert";
import type { Browser } from "playwright-core";
import { launch, PAGES, serveSite, WIDTHS } from "./_browser.ts";
import { FIRST_PAINT } from "../scripts/fonts.ts";

/** One first-screen face: the woff2 file it is served from, and how it is displayed. */
interface Face {
  file: string;
  display: string;
}

/**
 * The faces the text inside the first screen is set in, as the browser matches them against the
 * stylesheet's own @font-face rules: the family each text's font stack names first among them,
 * its weight matched as CSS matches it, the Latin face (the one holding A) of that weight.
 */
function firstScreenFaces(): Record<string, Face> {
  const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
    .filter((rule): rule is CSSFontFaceRule => rule instanceof CSSFontFaceRule)
    .map((rule) => {
      const style = rule.style;
      const [low, high = low] = style.getPropertyValue("font-weight").split(" ").map(Number);
      const range = style.getPropertyValue("unicode-range");
      return {
        family: style.getPropertyValue("font-family").replace(/["']/g, ""),
        low,
        high,
        latin: /U\+0+-0*FF\b/i.test(range),
        file: style.getPropertyValue("src").match(/\/fonts\/([^"')]+)/)?.[1] ?? "",
        display: style.getPropertyValue("font-display"),
      };
    }).filter((rule) => rule.file && rule.latin);
  // CSS's weight matching: the weight itself, then lighter or heavier as the spec orders them.
  const distance = (w: number, r: { low: number; high: number }) => {
    if (w >= r.low && w <= r.high) return 0;
    const near = w < r.low ? r.low : r.high, heavier = near > w;
    if (w > 500) return heavier ? near - w : 1000 + w - near;
    if (w < 400) return heavier ? 1000 + near - w : w - near;
    return near <= 500 && heavier ? near - w : heavier ? 2000 + near - w : 1000 + w - near;
  };
  const faces: Record<string, Face> = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const shown = [...range.getClientRects()].some((r) =>
      r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
    );
    const style = getComputedStyle(node.parentElement);
    if (!shown || style.visibility === "hidden") continue;
    const stack = style.fontFamily.split(",").map((name) => name.trim().replace(/["']/g, ""));
    const family = stack.find((name) => rules.some((rule) => rule.family === name));
    const weight = Number(style.fontWeight);
    const face = rules.filter((rule) => rule.family === family)
      .sort((a, b) => distance(weight, a) - distance(weight, b))[0];
    if (face) faces[face.file] = { file: face.file, display: face.display };
  }
  return faces;
}

/** One block the first screen holds whole: where it starts, and how tall it is, in px. */
interface Block {
  name: string;
  y: number;
  height: number;
}

/** The blocks the first screen holds whole. */
function firstScreenBoxes(): Block[] {
  return [...document.querySelectorAll("header a, main h1, main p, main a, main button, main li")]
    .map((el) => [el, el.getBoundingClientRect()] as const)
    .filter(([, r]) => r.height > 0 && r.bottom <= innerHeight)
    .map(([el, r]) => ({
      name: `${el.tagName} "${el.textContent?.trim().slice(0, 24)}"`,
      y: r.y,
      height: r.height,
    }));
}

/**
 * Each block of `before` that stands more than 1 px off its place in `after`, or is missing
 * there: sub-pixel rounding of a line box is no move a reader sees.
 */
function moved(before: Block[], after: Block[]): string[] {
  const off = (a: number, b: number) => Math.abs(a - b) > 1;
  const blocks = Math.max(before.length, after.length);
  return Array.from({ length: blocks }, (_, i) => [before[i], after[i]] as const)
    .filter(([b, a]) => !b || !a || b.name !== a.name || off(b.y, a.y) || off(b.height, a.height))
    .map(([b, a]) =>
      `${(b ?? a).name}: y ${b?.y.toFixed(1)} → ${a?.y.toFixed(1)}, ` +
      `height ${b?.height.toFixed(1)} → ${a?.height.toFixed(1)}`
    );
}

/** `path` at `width`, its fonts served, or every one refused: the page in its fallbacks only. */
async function load(browser: Browser, url: string, width: number, fonts = true) {
  const ctx = await browser.newContext({
    viewport: { width, height: 860 },
    reducedMotion: "reduce",
  });
  if (!fonts) await ctx.route(/\/fonts\//, (route) => route.abort());
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}

const browser = await launch();
const site = await serveSite();

Deno.test("the first screens set exactly the preloaded faces, and each of them blocks", async () => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    for (const width of WIDTHS) {
      const { ctx, page } = await load(browser, site.origin + path, width);
      const faces = Object.values(await page.evaluate(firstScreenFaces));
      await ctx.close();
      for (const face of faces) {
        seen.add(face.file);
        assert(FIRST_PAINT.includes(face.file), `${path} at ${width}: ${face.file} not preloaded`);
        assertEquals(face.display, "block", `${path} at ${width}: ${face.file}`);
      }
    }
  }
  // A preloaded face no first screen sets competes with them for nothing visible.
  assertEquals([...seen].sort(), [...FIRST_PAINT].sort(), "a preloaded face no first screen sets");
});

Deno.test("the first screen's blocks stand where they stand without the fonts", async () => {
  for (const path of PAGES) {
    for (const width of WIDTHS) {
      const shaped = await load(browser, site.origin + path, width);
      const final = await shaped.page.evaluate(firstScreenBoxes);
      await shaped.ctx.close();
      const fallback = await load(browser, site.origin + path, width, false);
      const before = await fallback.page.evaluate(firstScreenBoxes);
      await fallback.ctx.close();
      assert(final.length > 0, `${path} at ${width}: nothing on the first screen`);
      assertEquals(
        moved(before, final),
        [],
        `${path} at ${width}: a block moves when the fonts arrive`,
      );
    }
  }
});

globalThis.addEventListener("unload", () => {
  browser.close();
  site.close();
});
