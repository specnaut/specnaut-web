// The build's refusals: a mistake in a partial or in the theme stops the build with a message
// naming where it is, rather than shipping a page with a hole in it.

import { assertRejects, assertThrows } from "@std/assert";
import { fragment } from "../scripts/fragments.ts";
import { loadTheme } from "../scripts/theme.ts";

Deno.test("a partial that generates an unknown fragment is refused, naming the partial", () => {
  assertThrows(
    () => fragment("no-such-crew 3", "_landing/hero.html"),
    Error,
    "_landing/hero.html: generates no-such-crew, which no fragment renders",
  );
});

Deno.test("a theme file that assigns no tailwind.config is refused, naming the file", async () => {
  const file = new URL("./fixtures/tw_no_config.js", import.meta.url);
  await assertRejects(
    () => loadTheme(file),
    Error,
    `${file.pathname}: assigned no tailwind.config`,
  );
});
