/**
 * The site's fonts, served from the site itself: no visitor's browser asks a third party for
 * them (their address would go with the request), and a page renders the same type on every
 * load, the browser checks' included. The faces come from Fontsource packages pinned in
 * deno.json; the build writes their `@font-face` rules at the head of `/site.css` and copies the
 * woff2 files they name into `/fonts/`. Each family's OFL licence is in `LICENSES/`.
 */
import { createRequire } from "node:module";

export interface Font {
  /** The pinned package, as deno.json imports it. */
  pkg: string;
  /** Its stylesheets holding the weights the site sets. */
  sheets: string[];
  /** The family name the theme (design/mockups/tw.js) asks for. */
  family: string;
  /** The licence's file under LICENSES/. */
  licence: string;
}

export const FONTS: Font[] = [
  {
    pkg: "@fontsource/fredoka",
    sheets: ["500.css", "600.css"],
    family: "Fredoka",
    licence: "OFL-Fredoka.txt",
  },
  {
    pkg: "@fontsource-variable/bricolage-grotesque",
    sheets: ["opsz.css"], // the weight and optical-size axes, as the display face is set
    family: "Bricolage Grotesque",
    licence: "OFL-Bricolage-Grotesque.txt",
  },
  {
    pkg: "@fontsource/dm-sans",
    sheets: ["400.css", "500.css", "600.css", "700.css"],
    family: "DM Sans",
    licence: "OFL-DM-Sans.txt",
  },
  {
    pkg: "@fontsource/jetbrains-mono",
    sheets: ["400.css", "500.css"],
    family: "JetBrains Mono",
    licence: "OFL-JetBrains-Mono.txt",
  },
];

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
 * stripped of their woff fallback (every browser the site supports reads woff2). Pure.
 */
export function facesFrom(sheet: string, family: string, pkgDir: string) {
  const files: FontFile[] = [];
  const faces = [...sheet.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([face]) => face)
    .flatMap((face) => {
      const [, file, format] = face.match(/url\(\.\/files\/([^)]+\.woff2)\) format\('([^']+)'\)/) ??
        [];
      if (!file || !SUBSET.test(file)) return [];
      files.push({ name: file, path: `${pkgDir}/files/${file}` });
      return [
        face.replace(/font-family: '[^']+';/, `font-family: '${family}';`)
          .replace(/src: [^;]+;/, `src: url(/fonts/${file}) format('${format}');`),
      ];
    });
  return { css: faces.join("\n"), files };
}

/** Every face the site serves, read from the pinned packages. */
export async function fontFaces(): Promise<{ css: string; files: FontFile[] }> {
  const require = createRequire(import.meta.url);
  const parts = await Promise.all(FONTS.flatMap((font) => {
    const manifest = require.resolve(`${font.pkg}/package.json`);
    const pkgDir = manifest.slice(0, manifest.lastIndexOf("/"));
    return font.sheets.map(async (sheet) =>
      facesFrom(await Deno.readTextFile(`${pkgDir}/${sheet}`), font.family, pkgDir)
    );
  }));
  return { css: parts.map((p) => p.css).join("\n"), files: parts.flatMap((p) => p.files) };
}
