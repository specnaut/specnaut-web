/// <reference lib="dom" />
// The bar's "Pause motion" button (WCAG 2.2.2): the board, the sky and the robots' drift run for
// as long as the page is open, so one switch, reached by keyboard, stops them all, and the
// choice outlives the page. Run after docs:build, with the other browser checks.

import { assert, assertEquals } from "@std/assert";
import type { Page } from "playwright-core";
import { context, launch, serveSite } from "./_browser.ts";

/** What moves on the page now: the animations running, the sky's loop, the board's beat. */
function motion(page: Page) {
  return page.evaluate(() => ({
    animations: document.getAnimations().filter((a) => a.playState === "running").length,
    sky: document.querySelector<HTMLElement>("canvas[data-sky]")?.dataset.running,
    board: document.querySelector<HTMLElement>("[data-board]")?.dataset.running,
    paused: document.documentElement.classList.contains("motion-paused"),
  }));
}

/** Tabs from the top of the page to the element named `name`; fails past `max` presses. */
async function tabTo(page: Page, name: string, max = 12): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    if (label === name) return;
  }
  throw new Error(`"${name}" is not reached by Tab`);
}

const browser = await launch();
const site = await serveSite();

Deno.test("Pause motion stops the board, the sky and the drift, and is remembered", async () => {
  const { ctx, problems } = await context(browser, { width: 1280, scheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${site.origin}/`, { waitUntil: "load" });
  await page.locator("[data-board]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const before = await motion(page);
  assert(
    before.animations > 0 && before.sky === "true" && before.board === "true",
    "nothing moved",
  );

  await page.evaluate(() => scrollTo(0, 0));
  await tabTo(page, "Pause motion");
  await page.keyboard.press("Enter");
  const button = page.locator('button[aria-label="Pause motion"]');
  assertEquals(await button.getAttribute("aria-pressed"), "true");
  await page.locator("[data-board]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  assertEquals(await motion(page), { animations: 0, sky: "false", board: "false", paused: true });

  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(500);
  assertEquals(await button.getAttribute("aria-pressed"), "true", "the choice was forgotten");
  assertEquals((await motion(page)).sky, "false");

  await button.click();
  await page.waitForTimeout(500);
  assertEquals((await motion(page)).sky, "true", "the sky did not resume");
  await ctx.close();
  assertEquals(problems, []);
});

globalThis.addEventListener("unload", () => {
  browser.close();
  site.close();
});
