// The home's bands rendered from data (scripts/bands.ts): what each list
// shows, and that it carries no inline style.

import { assert, assertEquals } from "@std/assert";
import { flightHtml } from "../scripts/bands.ts";

Deno.test("the flight shows the four phases in order, each with its robot", () => {
  const html = flightHtml();
  const steps = [...html.matchAll(/\/task (\w+)/g)].map((m) => m[1]);
  assertEquals(steps, ["plan", "implement", "review", "merge"]);
  assertEquals((html.match(/<img /g) ?? []).length, 4);
  assert(!html.includes("style="), "an inline style");
});
