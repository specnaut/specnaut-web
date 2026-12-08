// The docs page's frame (scripts/docs_page.ts): its contents are read from
// the rendered docs' own headings, so they cannot drift from the text.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { render } from "@deno/gfm";
import { docsBody, headingsOf } from "../scripts/docs_page.ts";

const ARTICLE = render(
  "# Title\n\n## Install\n\n### By hand\n\n### With `brew` & co\n\n## Quickstart\n\ntext\n\n```sh\nrun it\n```",
);

Deno.test("the contents are the docs' own h2 and h3, with the ids GFM gave them", () => {
  assertEquals(headingsOf(ARTICLE), [
    { level: 2, id: "install", text: "Install" },
    { level: 3, id: "by-hand", text: "By hand" },
    { level: 3, id: "with-brew--co", text: "With brew &amp; co" },
    { level: 2, id: "quickstart", text: "Quickstart" },
  ]);
});

Deno.test("each h2 groups its h3; On this page lists the h2 alone", () => {
  const html = docsBody(ARTICLE);
  const nav = html.match(/<nav aria-label="Docs"[\s\S]*?<\/nav>/)?.[0] ?? "";
  assertEquals([...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), [
    "install",
    "by-hand",
    "with-brew--co",
    "quickstart",
  ]);
  const toc = html.match(/<nav aria-label="On this page"[\s\S]*?<\/nav>/)?.[0] ?? "";
  assertEquals([...toc.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), ["install", "quickstart"]);
  assertStringIncludes(toc, 'href="/llms.txt"');
});

Deno.test("the article is wrapped, never rewritten, and carries a live region for copies", () => {
  const html = docsBody(ARTICLE);
  assertStringIncludes(html, ARTICLE);
  assertStringIncludes(html, '<article data-prose class="');
  assertStringIncludes(html, 'id="copy-status"');
  assert(!html.includes("style="), "an inline style");
});

// The `hidden` attribute loses to a `flex` class, so the search field showed before its script
// could run it; it is hidden by class, and docs.js shows it by marking it ready.
Deno.test("the search field is hidden until docs.js marks it ready", async () => {
  const label = docsBody('<h2 id="a">A</h2>').match(/<label data-search[^>]*>/)?.[0] ?? "";
  const attributes = label.replace(/class="[^"]*"/, "");
  assert(!/\shidden[\s>]/.test(attributes), `the hidden attribute fights the class: ${label}`);
  const classes = label.match(/class="([^"]+)"/)?.[1].split(" ") ?? [];
  assert(classes.includes("hidden") && classes.includes("data-[ready]:flex"), label);
  assert(!classes.includes("flex"), label);
  const script = await Deno.readTextFile("docs/site/js/docs.js");
  assert(script.includes('label.dataset.ready = ""'), "docs.js never shows the field");
});
