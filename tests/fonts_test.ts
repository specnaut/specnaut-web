// The site serves its own fonts: no visitor's browser asks a third party for them, and the
// browser checks render the same type on every run. These tests read the pinned packages.

import { assert, assertEquals, assertMatch, assertStringIncludes, assertThrows } from "@std/assert";
import { facesFrom, FIRST_PAINT, fontFaces, FONTS, preloadLinks } from "../scripts/fonts.ts";
import { compileCss } from "../scripts/tailwind.ts";
import { loadTheme } from "../scripts/theme.ts";
import { builtPages } from "./_built_pages.ts";

const SHEET = `/* x-latin-500-normal */
@font-face {
  font-family: 'X Variable';
  font-display: swap;
  font-weight: 500;
  src: url(./files/x-latin-500-normal.woff2) format('woff2'), url(./files/x-latin-500-normal.woff) format('woff');
  unicode-range: U+0000-00FF;
}
/* x-latin-ext-500-normal */
@font-face {
  font-family: 'X Variable';
  font-display: swap;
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
  assertEquals(files.map((file) => file.name), [
    "x-latin-500-normal.woff2",
    "x-latin-ext-500-normal.woff2",
  ]);
  assertEquals(files[1].path, "/pkg/files/x-latin-ext-500-normal.woff2");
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

// Issue #43: the first screen's text paints in its own faces, never in a fallback first.
Deno.test("a face the first screen sets blocks until it is in; every other face swaps", () => {
  const { css } = facesFrom(SHEET, "X", "/pkg", ["x-latin-500-normal.woff2"]);
  const [latin, ext] = css.split("\n@font-face").map((face) =>
    face.match(/font-display: (\w+)/)?.[1]
  );
  assertEquals([latin, ext], ["block", "swap"]);
});

Deno.test("a first-screen face is fetched with the page: preloaded, as a font, with CORS", () => {
  const links = preloadLinks().split("\n");
  assertEquals(links.length, FIRST_PAINT.length);
  for (const [i, file] of FIRST_PAINT.entries()) {
    assertEquals(
      links[i].trim(),
      `<link rel="preload" href="/fonts/${file}" as="font" type="font/woff2" crossorigin />`,
    );
  }
});

// A face that blocks without being preloaded is found only once the stylesheet is parsed, and
// its text stays blank meanwhile; a preloaded face that swaps still flashes the fallback.
Deno.test("a face blocks if and only if it is preloaded, and only Latin faces are", async () => {
  const { css, files } = await fontFaces();
  const blocking = [...css.matchAll(/@font-face \{[^}]*\}/g)].map(([face]) => face)
    .filter((face) => face.includes("font-display: block"))
    .map((face) => face.match(/url\(\/fonts\/([^)]+)\)/)?.[1]);
  assertEquals(blocking.sort(), [...FIRST_PAINT].sort());
  const served = files.map((file) => file.name);
  for (const file of FIRST_PAINT) {
    assert(served.includes(file), `${file} is not served`);
    assertMatch(file, /-latin-(?!ext)/);
  }
});

Deno.test("every page sharing the head preloads the first screen's faces, and no other", async () => {
  const pages = Object.entries(await builtPages());
  assert(pages.length >= 3, "the home, the docs and the changelog");
  for (const [path, html] of pages) {
    const preloaded = [...html.matchAll(/<link rel="preload" href="\/fonts\/([^"]+)"/g)]
      .map((m) => m[1]);
    assertEquals(preloaded, FIRST_PAINT, path);
    assert(html.indexOf('rel="preload"') > html.indexOf("Content-Security-Policy"), path);
  }
});

Deno.test("every family falls back to a face shaped like it, named in the theme right after it", async () => {
  const { css } = await fontFaces();
  const theme = await loadTheme() as unknown as {
    theme: { extend: { fontFamily: Record<string, string[]> } };
  };
  const stacks = Object.values(theme.theme.extend.fontFamily);
  for (const { family } of FONTS) {
    const face = css.match(
      new RegExp(`@font-face \\{\\s*font-family: '${family} fallback';[^}]*\\}`),
    )
      ?.[0];
    assert(face, `${family} has no fallback face`);
    for (
      const descriptor of ["src: local(", "size-adjust:", "ascent-override:", "descent-override:"]
    ) {
      assertStringIncludes(face, descriptor, family);
    }
    for (const stack of stacks.filter((names) => names[0] === `"${family}"`)) {
      assertEquals(stack[1], `"${family} fallback"`, `the theme's stack for ${family}`);
    }
  }
  assert(stacks.every((names) => names[1].endsWith(' fallback"')), "a stack has no fallback");
});

// A face with no font-display line would keep the browser's default: it could neither block nor
// swap as this module decides, and nothing would say so.
Deno.test("a face with no font-display line is refused", () => {
  const sheet = SHEET.replaceAll("  font-display: swap;\n", "");
  assertThrows(
    () => facesFrom(sheet, "X", "/pkg", ["x-latin-500-normal.woff2"]),
    Error,
    "font-display",
  );
});
