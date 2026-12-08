// The site serves its own fonts: no visitor's browser asks a third party for them, and the
// browser checks render the same type on every run. These tests read the pinned packages.

import { assert, assertEquals, assertMatch, assertStringIncludes } from "@std/assert";
import { facesFrom, fontFaces, FONTS } from "../scripts/fonts.ts";
import { compileCss } from "../scripts/tailwind.ts";

const SHEET = `/* x-latin-ext-500-normal */
@font-face {
  font-family: 'X Variable';
  font-weight: 500;
  src: url(./files/x-latin-ext-500-normal.woff2) format('woff2'), url(./files/x-latin-ext-500-normal.woff) format('woff');
  unicode-range: U+0100-02BA;
}
/* x-cyrillic-500-normal */
@font-face {
  font-family: 'X Variable';
  font-weight: 500;
  src: url(./files/x-cyrillic-500-normal.woff2) format('woff2');
  unicode-range: U+0400-045F;
}`;

Deno.test("a face is served from /fonts/ under the theme's family name, in woff2 alone", () => {
  const { css, files } = facesFrom(SHEET, "X", "/pkg");
  assertStringIncludes(css, "font-family: 'X';");
  assertStringIncludes(css, "src: url(/fonts/x-latin-ext-500-normal.woff2) format('woff2');");
  assert(!css.includes(".woff)"), "the woff fallback is still named");
  assertEquals(files, [{
    name: "x-latin-ext-500-normal.woff2",
    path: "/pkg/files/x-latin-ext-500-normal.woff2",
  }]);
});

Deno.test("only the Latin subsets are served", () => {
  assert(!facesFrom(SHEET, "X", "/pkg").css.includes("cyrillic"));
});

Deno.test("every family the theme names is served, and each file exists in its package", async () => {
  const { css, files } = await fontFaces();
  for (const family of ["Fredoka", "Bricolage Grotesque", "DM Sans", "JetBrains Mono"]) {
    assertStringIncludes(css, `font-family: '${family}';`);
  }
  for (const file of files) assert((await Deno.stat(file.path)).isFile, file.path);
});

Deno.test("each served family's licence is in LICENSES/", async () => {
  for (const font of FONTS) {
    const text = await Deno.readTextFile(`LICENSES/${font.licence}`);
    assertMatch(text, /SIL Open Font License, Version 1\.1/);
  }
});

Deno.test("the stylesheet carries the faces before any rule", async () => {
  const { css: faces } = await fontFaces();
  const css = await compileCss([{ raw: "<p class='font-sans'>", extension: "html" }], faces);
  assert(css.indexOf("@font-face") < css.indexOf('font-family: "DM Sans"'));
});
