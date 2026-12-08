/// <reference lib="dom" />
// The harness aborts every request that leaves the local server. A release body's image is the
// body's own, so its abort is no fault; a page asset fetched from elsewhere is one.

import { assert, assertEquals } from "@std/assert";
import { context, launch, remoteIsFault } from "./_browser.ts";

Deno.test("a release body's image is no fault; any other remote request is", () => {
  assertEquals(remoteIsFault("https://user-images.githubusercontent.com/1/a.png", "image"), false);
  assertEquals(remoteIsFault("https://github.com/o/r/assets/1/v.mp4", "media"), false);
  assertEquals(remoteIsFault("https://fonts.gstatic.com/s/x.woff2", "font"), true);
  assertEquals(remoteIsFault("https://cdn.example.test/a.png", "image"), true);
  assertEquals(remoteIsFault("https://github.com/o/r/x.js", "script"), true);
});

Deno.test("a body's githubusercontent image is aborted, and the check still passes", async () => {
  const browser = await launch();
  const { ctx, problems } = await context(browser, { width: 375, scheme: "dark" });
  const page = await ctx.newPage();
  const requested: string[] = [];
  page.on("request", (req) => requested.push(req.url()));
  await page.setContent(
    '<div data-prose><img src="https://raw.githubusercontent.com/o/r/main/shot.png" alt="x"></div>',
    { waitUntil: "load" },
  );
  const loaded = await page.evaluate(() => document.querySelector("img")!.naturalWidth);
  await ctx.close();
  await browser.close();
  assert(requested.some((url) => url.includes("raw.githubusercontent.com")), "never requested");
  assertEquals(loaded, 0, "the image loaded: the request was not aborted");
  assertEquals(problems, []);
});
