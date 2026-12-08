// Every text colour the site sets must hold 4.5:1 on every surface it sits on
// (DESIGN.md, rule 3). The values are read from design/mockups/tw.js, the one
// theme source, so a token change that breaks a pair fails here before a page
// ships it. A token with an opacity (`ink-muted/80`) is composited over its
// surface first, as the browser paints it.

import { assert, assertEquals } from "@std/assert";
import { colorTokens, loadTheme } from "../scripts/theme.ts";

const TOKENS = colorTokens(await loadTheme());

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const over = (top: Rgb, under: Rgb, alpha: number): Rgb =>
  top.map((v, i) => v * alpha + under[i] * (1 - alpha)) as Rgb;
const WHITE: Rgb = [255, 255, 255];

/** `space-800/70` → the token's colour and its opacity. */
function parse(name: string): { color: Rgb; alpha: number } {
  const [token, percent] = name.split("/");
  assert(TOKENS[token], `tw.js has no colour ${token}`);
  return { color: rgb(TOKENS[token]), alpha: percent ? Number(percent) / 100 : 1 };
}

/** A surface painted over the page ground. */
const ground = rgb(TOKENS["space-900"]);
const glass = over(WHITE, ground, 0.085);
const sky = over(rgb(TOKENS["indigo-deep"]), ground, 0.24);

/**
 * The surfaces text sits on. `glass` is a band's frosted sheet at its strongest stop (the gloss
 * that lights its top-left corner sits inside the band's padding, where no text is). `sky` is the
 * hero's ground under its indigo glow, at the glow's brightest.
 */
const SURFACES: Record<string, Rgb> = {
  "space-900": ground,
  "space-800": rgb(TOKENS["space-800"]),
  "space-950": rgb(TOKENS["space-950"]),
  glass,
  "card on glass": over(rgb(TOKENS["space-800"]), glass, 0.7),
  sky,
  // The docs and changelog frames ride up over their hero, onto the glow's brightest stop.
  "glass over the sky glow": over(WHITE, sky, 0.085),
};

const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The WCAG contrast ratio of `text` painted on `surface`. */
export function contrast(text: string, surface: Rgb): number {
  const { color, alpha } = parse(text);
  const [a, b] = [luminance(over(color, surface, alpha)), luminance(surface)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const BODY = ["ink", "ink/90", "ink/85", "ink/80", "ink-muted", "indigo-soft", "peach"];

/** Each text colour the pages set, with every surface it is set on. */
const PAIRS: [string, string[]][] = [
  ...BODY.map((text): [string, string[]] => [text, Object.keys(SURFACES)]),
  // The brand indigo is set on the ground and the sky only; on glass, text takes indigo-soft.
  ["indigo-brand", ["space-900", "space-800", "space-950", "sky"]],
  ["ink-muted/80", ["space-900"]],
  ["ink/60", ["space-800"]],
  ["space-900", ["peach", "indigo-brand"]],
];

Deno.test("every text colour holds 4.5:1 on every surface it sits on", () => {
  const failing: string[] = [];
  for (const [text, surfaces] of PAIRS) {
    for (const surface of surfaces) {
      const under = SURFACES[surface] ?? parse(surface).color;
      const ratio = contrast(text, under);
      if (ratio < 4.5) failing.push(`${text} on ${surface}: ${ratio.toFixed(2)}:1`);
    }
  }
  assertEquals(failing, []);
});

Deno.test("the check fails a pair under 4.5:1: ink-muted at 70% on the ground", () => {
  const ratio = contrast("ink-muted/70", ground);
  assert(ratio < 4.5, `expected a failing ratio, got ${ratio.toFixed(2)}`);
});

// Glass rides over the fixed sky, so its text passes the glow's brightest stop, where the brand
// indigo falls to 3.95:1: the glass bands, the pages' frames and rendered Markdown take the soft one.
Deno.test("no text on glass is set in the brand indigo", async () => {
  const sources = [
    "docs/site/_landing/crew.html",
    "docs/site/_landing/why.html",
    "docs/site/_landing/closing.html",
    "scripts/prose.ts",
    "scripts/changelog_page.ts",
    "scripts/docs_page.ts",
  ];
  for (const path of sources) {
    const text = await Deno.readTextFile(path);
    assert(!/(^|[\s":])text-indigo-brand\b/.test(text), `${path} sets brand-indigo text on glass`);
  }
});
