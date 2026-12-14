/// <reference lib="dom" />
// Issue #44: a table in rendered Markdown keeps its words whole and, wider than its column,
// scrolls sideways inside its own region, which a keyboard reaches and whose hidden side shows.
// Run after docs:build.

import { assert, assertEquals } from "@std/assert";
import { context, launch, serveSite, WIDTHS } from "./_browser.ts";

/** What breaks inside the docs' tables: words split, code tokens and header labels wrapped. */
function tableBreaks() {
  /** The lines a range is set on: line boxes whose centres lie apart. */
  const lines = (range: Range) => {
    const centres = [...range.getClientRects()].filter((r) => r.width > 0)
      .map((r) => (r.top + r.bottom) / 2).sort((a, b) => a - b);
    return centres.filter((c, i) => i === 0 || c - centres[i - 1] > 6).length;
  };
  const of = (node: Node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return range;
  };
  const split: string[] = [], wrapped: string[] = [];
  for (const cell of document.querySelectorAll("[data-prose] :is(th, td)")) {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of node.textContent?.matchAll(/\S+/g) ?? []) {
        const range = document.createRange();
        range.setStart(node, word.index!);
        range.setEnd(node, word.index! + word[0].length);
        // A compound may break after its hyphen, as running text does; never elsewhere.
        if (lines(range) > word[0].split("-").length) split.push(word[0]);
      }
    }
    const whole = [...cell.querySelectorAll("code"), ...(cell.tagName === "TH" ? [cell] : [])];
    for (const el of whole) if (lines(of(el)) > 1) wrapped.push(el.textContent ?? "");
  }
  const regions = [...document.querySelectorAll<HTMLElement>("[data-table-region]")];
  const tables = document.querySelectorAll("[data-prose] table").length;
  return {
    split,
    wrapped,
    tables,
    regions: regions.length,
    overflow: document.documentElement.scrollWidth - innerWidth,
    scrolling: regions.filter((r) => r.scrollWidth > r.clientWidth + 1).length,
  };
}

/** The attributes that make a region a named stop in the tab order. */
const regionState = (r: Element) => ({
  tabindex: r.getAttribute("tabindex"),
  role: r.getAttribute("role"),
  label: r.getAttribute("aria-label"),
});

const browser = await launch();
const site = await serveSite();

Deno.test("no docs table splits a word, a code token or a header, and none widens the page", async () => {
  let scrolled = 0;
  for (const width of WIDTHS) {
    const { ctx, problems } = await context(browser, { width, scheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${site.origin}/docs/`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(tableBreaks);
    await ctx.close();
    assertEquals(problems, []);
    assert(found.tables > 0, "the docs hold no table");
    assertEquals(found.regions, found.tables, `${width}: a table outside its region`);
    assertEquals(found.split, [], `${width}: a word split inside a cell`);
    assertEquals(found.wrapped, [], `${width}: a code token or a header label wrapped`);
    assert(found.overflow <= 0, `${width}: the page scrolls sideways by ${found.overflow}px`);
    scrolled += found.scrolling;
  }
  assert(scrolled > 0, "no table is wider than its column at any width: the scroll goes unchecked");
});

Deno.test("at 375, a wide table scrolls by keyboard, and its edge shows where more lies", async () => {
  const { ctx, problems } = await context(browser, { width: 375, scheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${site.origin}/docs/`, { waitUntil: "load" });
  const region = page.locator("[data-table-region]").first();
  const state = () =>
    region.evaluate((r: HTMLElement) => ({
      more: r.dataset.more ?? "",
      mask: getComputedStyle(r).maskImage,
      left: r.scrollLeft,
      named: r.getAttribute("role") === "region" && !!r.getAttribute("aria-label"),
      tabbable: r.tabIndex === 0,
    }));
  const start = await state();
  assert(start.named && start.tabbable, "the region is not a named, tabbable region");
  assertEquals(start.more, "end");
  assert(start.mask.includes("gradient"), `no fade at the hidden edge: ${start.mask}`);
  await region.focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
  // Keyboard scrolling is animated, and the scroll event that marks the edge lands a frame after
  // the position: wait for the region to reach its end AND to say so.
  await page.waitForFunction(
    () => {
      const r = document.querySelector<HTMLElement>("[data-table-region]")!;
      return r.scrollLeft + r.clientWidth >= r.scrollWidth - 1 && r.dataset.more === "start";
    },
    undefined,
    { timeout: 3000 },
  );
  const end = await state();
  assert(end.left > 0, "the arrow keys do not scroll the focused region");
  assertEquals(end.more, "start");
  // A table that fits is no stop for the keyboard: the script takes its region out of the tab
  // order, and gives it back the moment it overflows.
  const fits = await page.locator("[data-table-region]:not([data-more])").first().elementHandle();
  assert(fits, "no table fits its column at 375");
  assertEquals(await fits.evaluate(regionState), { tabindex: null, role: null, label: null });
  await page.setViewportSize({ width: 200, height: 860 });
  await page.waitForFunction(() =>
    document.querySelectorAll("[data-table-region]:not([data-more])").length === 0
  );
  assertEquals((await fits.evaluate(regionState)).tabindex, "0");
  await ctx.close();
  assertEquals(problems, []);
});

Deno.test("at 375, a long unbroken URL in running text still keeps the page from scrolling", async () => {
  const { ctx } = await context(browser, { width: 375, scheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${site.origin}/docs/`, { waitUntil: "load" });
  const overflow = await page.evaluate(() => {
    const p = document.createElement("p");
    p.textContent = `https://example.test/${"a-very-long-path-segment/".repeat(12)}`;
    document.querySelector("[data-prose]")!.append(p);
    return document.documentElement.scrollWidth - innerWidth;
  });
  await ctx.close();
  assert(overflow <= 0, `the page scrolls sideways by ${overflow}px`);
});

globalThis.addEventListener("unload", () => {
  browser.close();
  site.close();
});
