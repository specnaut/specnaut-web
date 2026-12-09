/**
 * The site's fonts, served from the site itself: no visitor's browser asks a third party for
 * them (their address would go with the request), and a page renders the same type on every
 * load, the browser checks' included. The faces come from Fontsource packages pinned in
 * deno.json; the build writes their `@font-face` rules at the head of `/site.css` and copies the
 * woff2 files they name into `/fonts/`. Each family's OFL licence is in `LICENSES/`.
 *
 * The first screen paints in its own faces, never in a fallback first (issue #43): the faces it
 * sets are preloaded by every page's head and block, so the text appears once they are in; every
 * other face swaps, so text below the fold never waits on it. Each family also has a fallback
 * face shaped like it (font_metrics.ts), so a face arriving late moves no line up or down.
 */
import { createRequire } from "node:module";
import { fallbackFace, readMetrics, referenceFor, REFERENCES } from "./font_metrics.ts";

export interface Font {
  /** The pinned package, as deno.json imports it. */
  pkg: string;
  /** Its stylesheets holding the weights the site sets. */
  sheets: string[];
  /** The family name the theme (design/mockups/tw.js) asks for. */
  family: string;
  /** The licence's file under LICENSES/. */
  licence: string;
  /** The kind of system font its fallback faces are shaped from. */
  fallback: keyof typeof REFERENCES;
  /**
   * Where in a variable family's design space its fallback is shaped (`wght`, `opsz`): its one
   * file holds every instance, and its default is not the one the text is set in.
   */
  setAt?: { wght: number; opsz: number };
}

export const FONTS: Font[] = [
  {
    pkg: "@fontsource/fredoka",
    sheets: ["500.css", "600.css"],
    family: "Fredoka",
    licence: "OFL-Fredoka.txt",
    fallback: "sans",
  },
  {
    pkg: "@fontsource-variable/bricolage-grotesque",
    sheets: ["opsz.css"], // the weight and optical-size axes, as the display face is set
    family: "Bricolage Grotesque",
    licence: "OFL-Bricolage-Grotesque.txt",
    fallback: "sans",
    // Every display heading is font-extrabold. Optical size follows the font size, and the
    // first screens set this face from 36 to 72px: shaped at 48, a fallback is within 4% of
    // its width at either end.
    setAt: { wght: 800, opsz: 48 },
  },
  {
    pkg: "@fontsource/dm-sans",
    sheets: ["400.css", "500.css", "600.css", "700.css"],
    family: "DM Sans",
    licence: "OFL-DM-Sans.txt",
    fallback: "sans",
  },
  {
    pkg: "@fontsource/jetbrains-mono",
    sheets: ["400.css", "500.css"],
    family: "JetBrains Mono",
    licence: "OFL-JetBrains-Mono.txt",
    fallback: "mono",
  },
];

/**
 * The faces the first screen of a page sharing the head sets, at any width: the bar's wordmark
 * and its links, a hero's headline, eyebrow, lede, prompt and chips. Each is the Latin file
 * alone, the only one that text needs. Every page sharing the head preloads all seven, whether
 * or not its own first screen sets each one: the head is one partial for every page, and each
 * face is set above the fold on at least one of them. A face only text below the fold sets is
 * not here: it would compete with these for the first screen's bandwidth, and wait on nothing
 * visible.
 * `e2e/fonts_test.ts` holds this list to what the first screens set, in both directions.
 */
export const FIRST_PAINT = [
  "fredoka-latin-600-normal.woff2",
  "bricolage-grotesque-latin-opsz-normal.woff2",
  "dm-sans-latin-400-normal.woff2",
  "dm-sans-latin-600-normal.woff2",
  "dm-sans-latin-700-normal.woff2",
  "jetbrains-mono-latin-400-normal.woff2",
  "jetbrains-mono-latin-500-normal.woff2",
];

/** The head's preload of every first-screen face; `crossorigin` because a font is a CORS fetch. */
export function preloadLinks(): string {
  return FIRST_PAINT.map((file) =>
    `<link rel="preload" href="/fonts/${file}" as="font" type="font/woff2" crossorigin />`
  ).join("\n");
}

/** The subsets served: the site's copy and release notes are written in Latin script. */
const SUBSET = /-latin(-ext)?-/;

export interface FontFile {
  /** Its name under /fonts/. */
  name: string;
  /** Where the package holds it. */
  path: string;
}

/**
 * The Latin faces of one Fontsource stylesheet, renamed to `family`, pointed at `/fonts/` and
 * stripped of their woff fallback (every browser the site supports reads woff2). A face whose
 * file is in `firstPaint` blocks; every other one swaps. Pure.
 */
export function facesFrom(
  sheet: string,
  family: string,
  pkgDir: string,
  firstPaint: readonly string[] = FIRST_PAINT,
) {
  const files: FontFile[] = [];
  const faces = [...sheet.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([face]) => face)
    .flatMap((face) => {
      const [, file, format] = face.match(/url\(\.\/files\/([^)]+\.woff2)\) format\('([^']+)'\)/) ??
        [];
      if (!file || !SUBSET.test(file)) return [];
      // Without its own line, a face keeps the browser's default display, which is neither the
      // block nor the swap this module decides.
      if (!/font-display: \w+;/.test(face)) throw new Error(`${file}: no font-display line`);
      files.push({ name: file, path: `${pkgDir}/files/${file}` });
      return [
        face.replace(/font-family: '[^']+';/, `font-family: '${family}';`)
          .replace(/src: [^;]+;/, `src: url(/fonts/${file}) format('${format}');`)
          .replace(
            /font-display: \w+;/,
            `font-display: ${firstPaint.includes(file) ? "block" : "swap"};`,
          ),
      ];
    });
  return { css: faces.join("\n"), files };
}

/** Where the pinned package `pkg` (`@fontsource/dm-sans`) is unpacked. */
export function packageDir(pkg: string): string {
  const manifest = createRequire(import.meta.url).resolve(`${pkg}/package.json`);
  return manifest.slice(0, manifest.lastIndexOf("/"));
}

/**
 * `font`'s fallback faces, `<family> fallback`, which the theme names right after the family:
 * one per weight the site serves, each shaped on that weight's Latin file.
 */
function fallbacksOf(font: Font, files: FontFile[]): Promise<string[]> {
  const latin = files.filter((file) => /-latin-(?!ext)/.test(file.name));
  if (!latin.length) throw new Error(`${font.family}: no Latin face to shape a fallback on`);
  return Promise.all(latin.map(async (file) => {
    const weight = Number(file.name.match(/-latin-(\d+)-/)?.[1] ?? font.setAt?.wght);
    if (!weight) throw new Error(`${file.name}: no weight in its name, and no setAt`);
    const metrics = readMetrics(await Deno.readFile(file.path), font.setAt);
    const reference = referenceFor(font.fallback, weight);
    return fallbackFace(`${font.family} fallback`, weight, metrics, reference);
  }));
}

/** Every face the site serves, and each family's fallback, read from the pinned packages. */
export async function fontFaces(): Promise<{ css: string; files: FontFile[] }> {
  const families = await Promise.all(FONTS.map(async (font) => {
    const pkgDir = packageDir(font.pkg);
    const parts = await Promise.all(
      font.sheets.map(async (sheet) =>
        facesFrom(await Deno.readTextFile(`${pkgDir}/${sheet}`), font.family, pkgDir)
      ),
    );
    const files = parts.flatMap((p) => p.files);
    return { css: [...parts.map((p) => p.css), ...await fallbacksOf(font, files)], files };
  }));
  const files = families.flatMap((f) => f.files);
  const missing = FIRST_PAINT.filter((name) => !files.some((file) => file.name === name));
  if (missing.length) throw new Error(`FIRST_PAINT names faces no sheet serves: ${missing}`);
  return { css: families.flatMap((f) => f.css).join("\n"), files };
}
