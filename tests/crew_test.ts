// The robots around each hero are rendered from typed data (scripts/crew.ts,
// scripts/crew_tiers.ts). These tests read the markup that data produces and
// the CSS Tailwind compiles for it.

import { assert, assertEquals, assertStringIncludes, assertThrows } from "@std/assert";
import { bigBot, bot, crewHtml } from "../scripts/crew.ts";
import { CHANGELOG_TIERS, DOCS_TIERS, HOME_TIERS } from "../scripts/crew_tiers.ts";
import { compileCss, sourceContent } from "../scripts/tailwind.ts";

const count = (html: string) => (html.match(/data-bot="/g) ?? []).length;

Deno.test("the home's robots thin out with the width: three, four, six, eight, ten", () => {
  assertEquals(HOME_TIERS.map((tier) => tier.spots.length), [3, 4, 6, 8, 10]);
  assertEquals(HOME_TIERS.map((tier) => tier.show), [
    "sm:hidden",
    "hidden sm:block md:hidden",
    "hidden md:block lg:hidden",
    "hidden lg:block xl:hidden",
    "hidden xl:block",
  ]);
  assertEquals(count(crewHtml(HOME_TIERS)), 31);
});

Deno.test("a page hero shows two robots on a phone, three on a tablet, five on a desktop", () => {
  for (const tiers of [CHANGELOG_TIERS, DOCS_TIERS]) {
    assertEquals(tiers.map((tier) => tier.spots.length), [2, 3, 5]);
  }
});

Deno.test("each robot carries its values as classes, never as an inline style", () => {
  const html = crewHtml([{ show: "sm:hidden", spots: [bot("captain", 13, 12, 76, 0.6, true)] }]);
  assert(!html.includes("style="), "an inline style");
  for (
    const cls of [
      "left-[13%]",
      "top-[12%]",
      "w-[76px]",
      "[transform:translate(-50%,-50%)_translate(calc(var(--mx,0)*10.8px),calc(var(--my,0)*7.2px))]",
      "[--travel:10.8px]",
      "[--tilt:3.8deg]",
      "[scale:-1_1]",
    ]
  ) {
    assertStringIncludes(html, cls);
  }
  assertStringIncludes(html, 'srcset="/assets/crew/captain-320.webp 320w');
  assertStringIncludes(html, 'loading="lazy"');
});

Deno.test("arrivals are staggered within a tier, never across the flattened list", () => {
  const html = crewHtml(HOME_TIERS);
  const delays = [...html.matchAll(/bot-arrive [^"]*\[--delay:(\d+)ms\]/g)].map((m) => +m[1]);
  assertEquals(delays.slice(0, 3), [120, 190, 260]);
  assertEquals(delays.slice(3, 7), [120, 190, 260, 330], "the second tier waits for the first");
});

Deno.test("a far robot is dimmed and a near one is not", () => {
  const far = crewHtml([{ show: "", spots: [bot("tester", 1, 1, 72, 0.25)] }]);
  const near = crewHtml([{ show: "", spots: [bot("tester", 1, 1, 72, 0.6)] }]);
  assertStringIncludes(far, "brightness-[.78]");
  assert(!near.includes("brightness-"), "a near robot is dimmed");
});

Deno.test("an unknown robot or big-robot mode fails the build", () => {
  assertThrows(() => bot("nobody", 0, 0, 1, 1), Error, "no robot named nobody");
  assertThrows(() => bigBot("captain", "sideways"), Error, "no big robot mode sideways");
});

Deno.test("the stylesheet holds every robot's generated classes", async () => {
  const css = await compileCss(await sourceContent());
  for (const rule of ["left: 95%", "top: 95%", "width: 230px", "--travel: 14.8px", "scale: -1 1"]) {
    assertStringIncludes(css, rule);
  }
});
