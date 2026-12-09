// Issue #44: a table in rendered Markdown (the docs and every release body) keeps its words whole
// and, wider than its column, scrolls sideways inside its own region, which a keyboard reaches.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { BODY_TABLES, scrollableTables } from "../scripts/prose.ts";
import { changelogHtml } from "../scripts/changelog_page.ts";
import { renderSite } from "../scripts/build-docs.ts";
import { moreOf } from "../docs/site/js/tables.js";

const TABLE = '<table>\n<thead>\n<tr>\n<th>Skill</th>\n<th>Owns "it" &amp; <code>x</code></th>\n' +
  "</tr>\n</thead>\n<tbody><tr><td><code>/task</code></td><td>work</td></tr></tbody>\n</table>";

Deno.test("a table is wrapped in a region the keyboard reaches, named by its header", () => {
  const html = scrollableTables(`<p>a</p>\n${TABLE}\n<p>b</p>`);
  assertStringIncludes(
    html,
    '<div data-table-region role="region" tabindex="0" aria-label="Table: Skill, Owns &quot;it&quot; &amp; x"><table>',
  );
  assertStringIncludes(html, "</table></div>\n<p>b</p>");
});

Deno.test("every table gets its own region, a nested one included, and none is left open", () => {
  const html = scrollableTables(`${TABLE}<table><tr><td>${TABLE}</td></tr></table>`);
  assertEquals(html.match(/<div data-table-region/g)?.length, 3);
  assertEquals(html.match(/<\/table><\/div>/g)?.length, 3);
  assertStringIncludes(html, 'aria-label="Table"><table><tr>', "a table with no header");
});

Deno.test("every table of the docs comes in its region", async () => {
  const site = renderSite({
    markdown: await Deno.readTextFile("docs/llms.md"),
    skill: "",
    version: "9.8.7",
    appUrl: "https://app.example.test",
    today: "2026-01-01",
  }, null);
  const html = site["docs/index.html"];
  const tables = html.match(/<table>/g)?.length ?? 0;
  assert(tables > 0, "the docs hold no table");
  assertEquals(html.match(/<div data-table-region [^>]*><table>/g)?.length, tables);
});

Deno.test("a table in a release body comes in its region", () => {
  const body = "## Changed\n\n| Key | Effect |\n| --- | --- |\n| `hold_at` | holds |\n";
  const html = changelogHtml([{
    tag: "v1.0.0",
    publishedAt: "2026-01-01T00:00:00Z",
    prerelease: false,
    body,
  }]);
  assertStringIncludes(
    html,
    '<div data-table-region role="region" tabindex="0" aria-label="Table: Key, Effect"><table>',
  );
});

// The wrapper's overflow-wrap lets running text break anywhere, so a long URL never widens a
// phone's page; a cell given the same would shrink below its longest word and split it.
Deno.test("a cell keeps its words whole, a header and a code token on one line", () => {
  for (
    const rule of [
      "[&_:is(th,td)]:[overflow-wrap:normal]",
      "[&_th]:whitespace-nowrap",
      "[&_td_code]:whitespace-nowrap",
      "[&_[data-table-region]]:overflow-x-auto",
    ]
  ) assert(BODY_TABLES.split(" ").includes(rule), rule);
  assert(!BODY_TABLES.includes("[&_table]:block"), "a block table loses its table semantics");
});

Deno.test("the region says which way more of the table lies", () => {
  assertEquals(moreOf(0, 300, 300), "");
  assertEquals(moreOf(0, 600, 300), "end");
  assertEquals(moreOf(150, 600, 300), "both");
  assertEquals(moreOf(299.5, 600, 300), "start");
});

// A right-to-left region starts at 0 and scrolls into negative values.
Deno.test("in a right-to-left region, more lies the same way, scrollLeft running negative", () => {
  assertEquals(moreOf(-0, 600, 300), "end");
  assertEquals(moreOf(-150, 600, 300), "both");
  assertEquals(moreOf(-299.5, 600, 300), "start");
  assertEquals(moreOf(-0.5, 300, 300), "");
});
