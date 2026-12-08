/**
 * Compiles the site's one stylesheet, `docs-dist/site.css`, with Tailwind v3 run in-process
 * from the theme in `design/mockups/tw.js` (see theme.ts). There is no hand-written stylesheet:
 * every rule comes from a utility a source names, or from the theme's own plugin.
 *
 * What Tailwind scans is the source tree, never the build output. A built page carries release
 * notes fetched at build time; were they scanned, a class written in a release body would become
 * live CSS on the public site. Sanitized bodies carry only gfm's allowlisted classes (`anchor`,
 * `markdown-alert-*`, code tokens), and this keeps any class in them from compiling. The content is read from disk, plus the fragments the build renders from typed
 * data (the robot crew), so the compile needs no network.
 *
 * Usage: deno task docs:css
 */
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";
import { fontFaces } from "./fonts.ts";
import { FRAGMENTS } from "./fragments.ts";
import { loadTheme } from "./theme.ts";

/** One file or fragment for Tailwind to read class names from. */
export interface Content {
  raw: string;
  extension: string;
}

/** The sources Tailwind reads: the site's HTML and scripts, and the build's templates. */
export const CONTENT_ROOTS = ["docs/site", "scripts"];

const SCANNED = /\.(html|js|ts)$/;

/** Every scanned file under `dir`, recursively, `_` folders (the partials) included. */
async function filesUnder(dir: string): Promise<string[]> {
  const out: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) out.push(...await filesUnder(path));
    else if (entry.isFile && SCANNED.test(entry.name)) out.push(path);
  }
  return out.sort();
}

/**
 * The content of a production compile: the source files under `roots`, read, and every fragment
 * the build generates, whose per-robot classes no source file spells out.
 */
export async function sourceContent(roots = CONTENT_ROOTS): Promise<Content[]> {
  const files = (await Promise.all(roots.map(filesUnder))).flat();
  const read = await Promise.all(files.map(async (path) => ({
    raw: await Deno.readTextFile(path),
    extension: path.slice(path.lastIndexOf(".") + 1),
  })));
  const generated = Object.values(FRAGMENTS).filter((render) => render.length === 0)
    .map((render) => ({ raw: render(), extension: "html" }));
  return [...read, ...generated];
}

const INPUT = "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n";

/** The stylesheet for `content`, compiled with the site's theme, `faces` (fonts.ts) at its head. */
export async function compileCss(content: Content[], faces = ""): Promise<string> {
  // tw.js is a browser script, typed loosely; Tailwind validates the plugins it holds.
  const config = { ...(await loadTheme()), content } as unknown as Config;
  const input = faces ? `${faces}\n${INPUT}` : INPUT;
  const result = await postcss([tailwindcss(config)]).process(input, { from: undefined });
  return result.css;
}

if (import.meta.main) {
  const outDir = Deno.args[0] ?? "docs-dist";
  const fonts = await fontFaces();
  const css = await compileCss(await sourceContent(), fonts.css);
  await Deno.mkdir(`${outDir}/fonts`, { recursive: true });
  await Deno.writeTextFile(`${outDir}/site.css`, css);
  for (const file of fonts.files) await Deno.copyFile(file.path, `${outDir}/fonts/${file.name}`);
  console.log(`✓ wrote ${outDir}/site.css (${css.length} bytes) and ${fonts.files.length} fonts`);
}
