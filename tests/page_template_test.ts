// Every generated page shares one shell with the landing: the head, the sky,
// the bar and the footer are the partials under docs/site/_shared/. A page
// whose stylesheet or script 404s renders unstyled and nothing reports it, so
// every local asset the shell names is checked here.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { pageHtml } from "../scripts/page_template.ts";

const SITE = new URL("../docs/site/", import.meta.url);

/** The one stylesheet, compiled into the build output by `deno task docs:css`. */
const COMPILED = "/site.css";

const page = (current: "docs" | "changelog" = "docs") =>
  pageHtml({
    current,
    title: "Specnaut — a test page",
    description: "An invented description.",
    canonical: "https://specnaut.com/test/",
    twin: "/test.md",
    hero: { eyebrow: "Invented", title: "An invented", plate: "page", lede: "Invented lede." },
    body: "<p>Invented body with __SPECNAUT_VERSION__ written in it.</p>",
    scripts: ["/js/copy.js"],
    version: "9.8.7",
    appUrl: "https://app.example.test",
  });

Deno.test("every local asset the shell names exists under docs/site, or is the compiled sheet", async () => {
  const refs = [...page().matchAll(/(?:src|href)="(\/[^"]+\.(?:png|svg|webp|css|js))"/g)]
    .map((m) => m[1]);
  assert(refs.includes(COMPILED), "the shell links no compiled stylesheet");
  for (const ref of refs.filter((ref) => ref !== COMPILED)) {
    const info = await Deno.stat(new URL(ref.slice(1), SITE));
    assert(info.isFile, `${ref} is not a file under docs/site`);
  }
});

Deno.test("the shell is the landing's partials: one source for the head, the bar, the footer", async () => {
  const landing = await Deno.readTextFile(new URL("index.html", SITE));
  for (const partial of ["head", "sky", "nav", "footer"]) {
    assertStringIncludes(landing, `<!-- include: _shared/${partial}.html -->`);
  }
  const html = page();
  assertStringIncludes(html, 'href="https://app.example.test"');
  assertStringIncludes(html, "/releases/tag/v9.8.7");
  assertStringIncludes(html, "Invented body with __SPECNAUT_VERSION__", "the body was rewritten");
});

Deno.test("the bar links every page; aria-current marks the current one only", () => {
  for (const [current, href] of [["docs", "/docs/"], ["changelog", "/changelog/"]] as const) {
    const nav = page(current).match(/<nav aria-label="Primary"[\s\S]*?<\/nav>/)?.[0] ?? "";
    assertEquals([...nav.matchAll(/href="([^"]+)" aria-current="page"/g)].map((m) => m[1]), [href]);
    for (const target of ["/docs/", "/changelog/", "https://github.com/specnaut/specnaut-cli"]) {
      assert(nav.includes(`href="${target}"`), `${current} bar lacks ${target}`);
    }
  }
});

Deno.test("the site is dark only, whatever the visitor's system preference", () => {
  const html = page();
  assertStringIncludes(html, '<meta name="color-scheme" content="dark" />');
  assert(!html.includes("data-theme"), "a theme switch survived");
});

Deno.test("the CSP allows no inline script or style, and the page carries none", () => {
  const html = page();
  const policy = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)
    ?.[1];
  assert(policy, "no CSP meta");
  assert(!policy.includes("unsafe-inline"), "the policy allows inline code");
  assert(policy.startsWith("default-src 'self'; "), "no default-src 'self'");
  assertStringIncludes(policy, "script-src 'self';");
  assertStringIncludes(policy, "object-src 'none'; base-uri 'none'; form-action 'none'");
  assertEquals([...html.matchAll(/<script>/g)].length, 0, "an inline script");
  assert(!/\sstyle="/.test(html), "an inline style attribute");
  assert(html.indexOf("Content-Security-Policy") < html.indexOf("<script"), "CSP after a script");
});

// The browser checks hold every robot clear of the copy marked data-keep-clear; a hero with
// none marked would pass them whatever the robots covered.
Deno.test("the hero's eyebrow, heading and lede are the copy the robots keep clear of", () => {
  const hero = page().match(/<section data-parallax[\s\S]*?<\/section>/)?.[0] ?? "";
  assertEquals([...hero.matchAll(/<(p|h1)\b[^>]*\bdata-keep-clear\b/g)].map((m) => m[1]), [
    "p",
    "h1",
    "p",
  ]);
});
