// The home's bands rendered from data (scripts/bands.ts): what each list
// shows, and that it carries no inline style.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { type Agent, AGENTS, flightHtml, rosterHtml } from "../scripts/bands.ts";
import { CREW } from "../scripts/crew.ts";

Deno.test("the flight shows the four phases in order, each with its robot", () => {
  const html = flightHtml();
  const steps = [...html.matchAll(/\/task (\w+)/g)].map((m) => m[1]);
  assertEquals(steps, ["plan", "implement", "review", "merge"]);
  assertEquals((html.match(/<img /g) ?? []).length, 4);
  assert(!html.includes("style="), "an inline style");
});

const agent = (i: number): Agent => ({ who: CREW[i % CREW.length], name: `Agent ${i}`, role: "x" });

// The crew section must not depend on a fixed agent count: one, nine (today's), thirteen.
for (const size of [1, 9, 13]) {
  Deno.test(`the crew section renders ${size} agent(s), each once, with the same grid`, () => {
    const agents = size === 9 ? AGENTS : Array.from({ length: size }, (_, i) => agent(i));
    const html = rosterHtml(agents);
    assertEquals((html.match(/<li /g) ?? []).length, size);
    for (const a of agents) assertEquals(html.split(`>${a.name}<`).length - 1, 1, a.name);
    assertStringIncludes(html, "grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3");
    assert(!html.includes("style="), "an inline style");
  });
}

Deno.test("the crew section's copy names no agent count", async () => {
  const partial = await Deno.readTextFile(
    new URL("../docs/site/_landing/crew.html", import.meta.url),
  );
  const counts =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+agents?\b/i;
  assert(!counts.test(partial), "the crew's copy names a count");
});
