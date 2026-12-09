/**
 * A fallback face shaped like a web font, so text set in the fallback while the web font is on
 * its way takes the room the web font will take: the switch then moves no line of the page.
 *
 * The web font's metrics are read from its own woff2 file, the one the site serves, so they
 * cannot drift from it. The fallback's are not in the tree (Arial and Courier New are the
 * visitor's system fonts), so their widths are stated here, from the fonts' published metrics.
 * The formula is the usual one for metric-matched fallbacks: `size-adjust` scales the fallback
 * to the web font's average width, and the vertical overrides, divided by that scale, give it
 * the web font's line box.
 */
import { advances, glyphOf, woff2Tables } from "./woff2.ts";

/** What a fallback face is matched on, in em: a fraction of the font size. */
export interface FontMetrics {
  ascent: number;
  descent: number;
  lineGap: number;
  /** The average advance of running text: the OS/2 weighting of a–z and the space. */
  avgWidth: number;
}

/**
 * The weights the OpenType spec gives each lowercase letter and the space when it averages a
 * font's width (OS/2 `xAvgCharWidth`, table versions 0 to 2): their frequency in English text,
 * per thousand, a–z then the space. Both sides of a match are averaged with them.
 */
// deno-fmt-ignore
const WEIGHTS = [64, 14, 27, 35, 100, 20, 14, 42, 63, 3, 6, 35, 20, 56, 56, 17, 4, 49, 56, 71, 31,
  10, 18, 3, 18, 2, 166];

const CHARS = [..."abcdefghijklmnopqrstuvwxyz "];

/** `widths` (character → advance, in em) averaged by `WEIGHTS`. */
export function weightedWidth(widths: (char: string) => number): number {
  return CHARS.reduce((sum, char, i) => sum + widths(char) * WEIGHTS[i], 0) / 1000;
}

/** A system font a fallback face names, and its average width. */
export interface Reference {
  /** Its `local()` names: the family, its PostScript name, then its metric-compatible clones. */
  local: string[];
  avgWidth: number;
}

/**
 * Arial's and Arial Bold's advances per thousand, a–z then the space. Arial was drawn to
 * Helvetica's widths, so these are Helvetica's and Helvetica Bold's published AFM widths;
 * Liberation Sans and Arimo are drawn to the same.
 */
// deno-fmt-ignore
const ARIAL = [556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
  556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 278];
// deno-fmt-ignore
const ARIAL_BOLD = [556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 278];

const average = (perThousand: number[]) =>
  weightedWidth((char) => perThousand[CHARS.indexOf(char)] / 1000);

/**
 * The system fonts a family's fallback is shaped from, by its kind and by weight: a face set at
 * 600 or more takes the bold one, so the fallback is as heavy as the text it stands in for.
 * Every Courier New glyph advances 0.6 em, bold or not; Liberation Mono and Cousine match it.
 */
export const REFERENCES = {
  sans: {
    regular: { local: ["Arial", "ArialMT", "Liberation Sans", "Arimo"], avgWidth: average(ARIAL) },
    bold: {
      local: ["Arial Bold", "Arial-BoldMT", "Liberation Sans Bold", "Arimo Bold"],
      avgWidth: average(ARIAL_BOLD),
    },
  },
  mono: {
    regular: {
      local: ["Courier New", "CourierNewPSMT", "Liberation Mono", "Cousine"],
      avgWidth: 0.6,
    },
    bold: {
      local: ["Courier New Bold", "CourierNewPS-BoldMT", "Liberation Mono Bold", "Cousine Bold"],
      avgWidth: 0.6,
    },
  },
} satisfies Record<string, Record<"regular" | "bold", Reference>>;

/** The reference a face of `kind` at `weight` is shaped from. */
export function referenceFor(kind: keyof typeof REFERENCES, weight: number): Reference {
  return REFERENCES[kind][weight >= 600 ? "bold" : "regular"];
}

/**
 * A woff2 file's metrics, in em: its `hhea` line box, and its weighted average advance at the
 * point `axes` names in a variable font's design space (`{ wght: 800 }`), its default if none.
 */
export function readMetrics(file: Uint8Array, axes: Record<string, number> = {}): FontMetrics {
  const tables = woff2Tables(file);
  const [head, hhea, cmap] = ["head", "hhea", "cmap"].map((tag) => {
    const table = tables.get(tag);
    if (!table) throw new Error(`no ${tag} table`);
    return table;
  });
  const em = head.getUint16(18);
  const advance = advances(tables, axes);
  return {
    ascent: hhea.getInt16(4) / em,
    descent: -hhea.getInt16(6) / em,
    lineGap: hhea.getInt16(8) / em,
    avgWidth: weightedWidth((char) => advance(glyphOf(cmap, char.charCodeAt(0))) / em),
  };
}

const percent = (value: number) => `${(value * 100).toFixed(2)}%`;

/**
 * The `@font-face` of `name` at `weight`: `reference` scaled to `metrics`' width, given its line
 * box. Text set in it takes, line for line, the room the web font will take.
 */
export function fallbackFace(
  name: string,
  weight: number,
  metrics: FontMetrics,
  reference: Reference,
): string {
  const scale = metrics.avgWidth / reference.avgWidth;
  return `@font-face {
  font-family: '${name}';
  font-weight: ${weight};
  src: ${reference.local.map((font) => `local('${font}')`).join(", ")};
  size-adjust: ${percent(scale)};
  ascent-override: ${percent(metrics.ascent / scale)};
  descent-override: ${percent(metrics.descent / scale)};
  line-gap-override: ${percent(metrics.lineGap / scale)};
}`;
}
