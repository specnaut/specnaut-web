// Issue #43: a fallback face takes the room its web font will take, so the switch moves nothing.
// The metrics are read from the woff2 files the site serves.

import { assert, assertAlmostEquals, assertEquals, assertStringIncludes } from "@std/assert";
import { createRequire } from "node:module";
import {
  fallbackFace,
  readMetrics,
  referenceFor,
  REFERENCES,
  weightedWidth,
} from "../scripts/font_metrics.ts";

const packageFile = (pkg: string, file: string) => {
  const manifest = createRequire(import.meta.url).resolve(`${pkg}/package.json`);
  return Deno.readFile(`${manifest.slice(0, manifest.lastIndexOf("/"))}/files/${file}`);
};

Deno.test("a font whose every glyph has one advance averages to that advance", () => {
  assertAlmostEquals(weightedWidth(() => 0.6), 0.6, 1e-9);
});

// JetBrains Mono advances every glyph by 600 of its 1000 units: any glyph the cmap or hmtx read
// got wrong would pull the average off 0.6. Its line box is the one the font's hhea declares.
Deno.test("a woff2 file's metrics are its hhea line box and its average advance", async () => {
  const mono = readMetrics(
    await packageFile("@fontsource/jetbrains-mono", "jetbrains-mono-latin-400-normal.woff2"),
  );
  assertEquals(mono, { ascent: 1.02, descent: 0.3, lineGap: 0, avgWidth: 0.6 });
  const sans = readMetrics(
    await packageFile("@fontsource/dm-sans", "dm-sans-latin-400-normal.woff2"),
  );
  assertEquals([sans.ascent, sans.descent, sans.lineGap], [0.992, 0.31, 0]);
  assertAlmostEquals(sans.avgWidth, 0.467, 0.001);
});

Deno.test("Arial's average advance is the one its OS/2 table records, 904 of 2048 units", () => {
  assertAlmostEquals(REFERENCES.sans.regular.avgWidth * 2048, 904, 0.5);
});

Deno.test("a face set at 600 or more is shaped from the bold system font", () => {
  assertEquals(referenceFor("sans", 500), REFERENCES.sans.regular);
  assertEquals(referenceFor("sans", 600), REFERENCES.sans.bold);
  assertEquals(referenceFor("mono", 700).local[0], "Courier New Bold");
});

// The display face is one variable file, its default instance extrabold at the largest optical
// size. Optical size follows the font size: smaller text is drawn wider, and a fallback shaped
// at the default would be narrower than a headline. HVAR moves each advance to the point asked.
Deno.test("a variable font is measured where asked in its design space", async () => {
  const file = await packageFile(
    "@fontsource-variable/bricolage-grotesque",
    "bricolage-grotesque-latin-opsz-normal.woff2",
  );
  const at = (axes: Record<string, number>) => readMetrics(file, axes).avgWidth;
  assertEquals(at({ wght: 800, opsz: 96 }), at({}), "the default instance moved");
  assert(at({ opsz: 36 }) > at({}) * 1.05, "a smaller optical size is not wider");
  assert(at({ wght: 400 }) < at({}) * 0.97, "a lighter weight is not narrower");
});

Deno.test("the fallback is scaled to the web font's width, then given its line box", () => {
  const face = fallbackFace("X fallback", 600, {
    ascent: 1,
    descent: 0.25,
    lineGap: 0.1,
    avgWidth: 0.55,
  }, { local: ["Arial", "Arimo"], avgWidth: 0.5 });
  assertStringIncludes(face, "font-family: 'X fallback';");
  assertStringIncludes(face, "font-weight: 600;");
  assertStringIncludes(face, "src: local('Arial'), local('Arimo');");
  assertStringIncludes(face, "size-adjust: 110.00%;");
  assertStringIncludes(face, "ascent-override: 90.91%;");
  assertStringIncludes(face, "descent-override: 22.73%;");
  assertStringIncludes(face, "line-gap-override: 9.09%;");
});
