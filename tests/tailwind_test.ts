// The site's stylesheet is compiled by Tailwind from design/mockups/tw.js and
// nothing else (DESIGN.md, rule 7). These tests compile real content and
// read the CSS that comes out.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { compileCss, CONTENT_ROOTS, sourceContent } from "../scripts/tailwind.ts";
import { changelogHtml } from "../scripts/changelog_page.ts";

const html = (raw: string) => [{ raw, extension: "html" }];

Deno.test("the components' animations get their keyframes, and reduced motion stops them", async () => {
  const css = await compileCss(html('<p class="bot-drift bot-arrive rise peek ping-once">'));
  for (const name of ["drift", "arrive", "rise", "peek", "ping-once"]) {
    assertStringIncludes(css, `@keyframes ${name}`);
  }
  const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assertStringIncludes(reduced, "animation: none");
});

Deno.test("a per-instance value compiles as an arbitrary class, never an inline style", async () => {
  const css = await compileCss(html('<i class="[--delay:190ms] left-[13%] [scale:-1_1]">'));
  assertStringIncludes(css, "--delay: 190ms");
  assertStringIncludes(css, "left: 13%");
  assertStringIncludes(css, "scale: -1 1");
});

Deno.test("Tailwind reads the source tree, never the build output", () => {
  assertEquals(CONTENT_ROOTS, ["docs/site", "scripts"]);
  assert(!CONTENT_ROOTS.some((root) => root.startsWith("docs-dist")));
});

// A class in a release body would become live CSS if the body were scanned; the sanitizer
// drops it first. That the compile never reads rendered notes is held by the test above.
Deno.test("a class written in a release body never reaches the page", () => {
  const body = '- <span class="bg-[url(https://evil.example/x)]">styled</span> note';
  const page = changelogHtml([{
    tag: "v1.0.0",
    publishedAt: "2026-01-01T00:00:00Z",
    prerelease: false,
    body,
  }]);
  assert(!page.includes("evil.example"), "the body's class reached the page");
});

// gfm's sanitizer keeps a short allowlist of classes in a body: a link's `anchor`, an alert's
// `markdown-alert-*`. A compiled selector reaching one by class alone would style a release
// body's markup: the permalink rule is scoped to a heading's own child, and nothing targets an
// alert.
Deno.test("no compiled selector reaches a body's allowlisted class on its own", async () => {
  const css = await compileCss(await sourceContent());
  const bare = (name: string) => new RegExp(`(^|[\\s+~,(])\\.${name}\\b`, "m");
  const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
  const loose = selectors.filter((s) => bare("anchor").test(s) || bare("markdown-alert").test(s));
  assertEquals(loose, []);
});
