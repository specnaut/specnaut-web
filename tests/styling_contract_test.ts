// DESIGN-SYSTEM.md § 7, as this site enforces it (DESIGN.md): Tailwind only.
// No stylesheet is written by hand, nothing is styled inline, and every page
// links the one stylesheet the build compiles from design/mockups/tw.js. A
// page's CSP allows no inline style, so an inline one would also be dropped.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { buildDocs } from "../scripts/build-docs.ts";
import { captureSink } from "./_capture_sink.ts";

/** Every file under `dir`, recursively. */
async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    const path = `${dir}/${e.name}`;
    out.push(...(e.isDirectory ? await walk(path) : [path]));
  }
  return out;
}

/** The built pages: the generated ones and the landing, from invented build values. */
async function pages(): Promise<Record<string, string>> {
  let files: Record<string, string> = {};
  const sink = captureSink();
  await buildDocs({
    outDir: "out",
    version: "9.8.7",
    appUrl: "https://app.example.test",
    fetchReleases: () => Promise.resolve(null),
    write: (_dir, generated) => Promise.resolve(void (files = generated)),
    siteSink: sink,
  });
  const html = Object.entries(files).filter(([path]) => path.endsWith(".html"));
  return Object.fromEntries([...html, ["index.html", sink.texts.get("out/index.html") ?? ""]]);
}

Deno.test("no stylesheet is written by hand: the site's sources hold no CSS", async () => {
  const sheets = (await walk("docs/site")).filter((path) => /\.(css|scss|less)$/.test(path));
  assertEquals(sheets, []);
});

Deno.test("no source styles anything inline: no style attribute, no <style> element", async () => {
  const sources = [...await walk("docs/site"), ...await walk("scripts")]
    .filter((path) => /\.(html|js|ts)$/.test(path));
  for (const path of sources) {
    const text = await Deno.readTextFile(path);
    assert(!/\sstyle\s*=\s*["'{]/.test(text), `${path} sets an inline style`);
    assert(!/<style[\s>]/i.test(text), `${path} holds a <style> element`);
  }
});

Deno.test("every page links the compiled sheet and no other, and its CSP lets no other origin style it", async () => {
  for (const [path, html] of Object.entries(await pages())) {
    const sheets = [
      ...html.matchAll(
        /<link[^>]*rel="stylesheet"[^>]*>|<link[^>]*href="[^"]*"[^>]*rel="stylesheet"[^>]*>/g,
      ),
    ]
      .map((m) => m[0].match(/href="([^"]+)"/)?.[1]);
    assertEquals(sheets, ["/site.css"], path);
    const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? "";
    for (const directive of ["style-src 'self';", "font-src 'self';"]) {
      assertStringIncludes(csp, directive, path);
    }
    assert(!/\sstyle="/.test(html), `${path} carries an inline style`);
  }
});
