/// <reference lib="dom" />
// A release body's <details> folds its internal changes under a <summary>: a control, not a link
// in running text, so it keeps the 44px touch size inside rendered Markdown too.

import { assert } from "@std/assert";
import { context, launch, serveSite } from "./_browser.ts";

Deno.test("a release body's summary is a 44px target at 375", async () => {
  const site = await serveSite();
  const browser = await launch();
  try {
    const { ctx } = await context(browser, { width: 375, scheme: "dark" });
    const page = await ctx.newPage();
    await page.goto(`${site.origin}/changelog/`, { waitUntil: "load" });
    const height = await page.evaluate(() => {
      const prose = document.querySelector("[data-prose]");
      if (!prose) return -1;
      prose.insertAdjacentHTML(
        "beforeend",
        "<details><summary>3 internal changes</summary><p>x</p></details>",
      );
      return Math.round(
        prose.querySelector("summary:last-of-type")!.getBoundingClientRect().height,
      );
    });
    assert(height !== -1, "the changelog has no rendered release body");
    assert(height >= 44, `the summary is ${height}px tall`);
  } finally {
    await browser.close();
    await site.close();
  }
});
