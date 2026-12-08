// check-assets — every local asset the site references must exist on disk.
//
// A rebrand renamed an agent sprite in the markup but not on disk, and the
// site shipped a 404 in its agent roster for as long as nobody scrolled to it. The sprites carry `alt=""` — correct,
// since the adjacent <figcaption> names the agent — so a missing one renders
// as a silent empty box rather than broken-image text. Nothing anywhere
// reported it.
//
// Usage: deno run --allow-read scripts/check-assets.ts [dir]   (default docs-dist, the built site)

// Run from the repo root, like `docs:build`. No @std/path so this stays
// dependency-free — it must be runnable in CI before anything is installed.
const SITE = Deno.args[0] ?? "docs-dist";

const join = (...parts: string[]) => parts.join("/");

async function fileExists(p: string): Promise<boolean> {
  try {
    return (await Deno.stat(p)).isFile;
  } catch {
    return false;
  }
}

async function* htmlFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) yield* htmlFiles(p);
    else if (e.name.endsWith(".html")) yield p;
  }
}

const missing: string[] = [];
let checked = 0;

/** Every local path `html` references: each `src` and `href`, and each candidate of a `srcset`. */
function localRefs(html: string): string[] {
  const refs = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:png|jpe?g|svg|webp|css|js|woff2))"/g)]
    .map((m) => m[1]);
  for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
    refs.push(
      ...set.split(",").map((c) => c.trim().split(/\s+/)[0]).filter((u) => u.startsWith("/")),
    );
  }
  return refs;
}

for await (const file of htmlFiles(SITE)) {
  const html = await Deno.readTextFile(file);
  for (const ref of localRefs(html)) {
    checked++;
    if (!(await fileExists(join(SITE, ref.slice(1))))) {
      missing.push(`${file} → ${ref}`);
    }
  }
}

// The stylesheet's own references: the fonts its @font-face rules serve.
const sheet = await Deno.readTextFile(join(SITE, "site.css")); // a build without one has failed
for (const [, ref] of sheet.matchAll(/url\((\/[^)]+)\)/g)) {
  checked++;
  if (!(await fileExists(join(SITE, ref.slice(1))))) missing.push(`site.css → ${ref}`);
}

if (missing.length > 0) {
  console.error(`✗ ${missing.length} referenced asset(s) do not exist:`);
  for (const m of missing) console.error(`    ${m}`);
  Deno.exit(1);
}
console.log(`✓ ${checked} referenced asset(s) all present`);
