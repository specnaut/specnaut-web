// The browser checks' harness: the built site served from docs-dist/, and a
// Chromium driven by playwright-core. It never downloads a browser: it runs
// the one CHROME_PATH names (CI points it at the runner's Chrome), else the
// newest headless shell already in Playwright's cache.

import { type Browser, type BrowserContext, chromium } from "playwright-core";
import { serveDir } from "@std/http/file-server";

/** The widths the site is checked at: a phone, then each breakpoint tier's first width. */
export const WIDTHS = [375, 640, 768, 1024, 1280] as const;
export const PAGES = ["/", "/docs/", "/changelog/"] as const;
export const SCHEMES = ["light", "dark"] as const;

const OUT = "docs-dist";

/** Playwright's browser caches, macOS then Linux. */
const CACHES = ["Library/Caches/ms-playwright", ".cache/ms-playwright"];

async function cachedShell(home: string): Promise<string | undefined> {
  for (const cache of CACHES) {
    const dirs: string[] = [];
    try {
      for await (const e of Deno.readDir(`${home}/${cache}`)) {
        if (e.name.startsWith("chromium_headless_shell-")) dirs.push(e.name);
      }
    } catch (err) {
      if (err instanceof Deno.errors.NotFound) continue;
      throw err;
    }
    const newest = dirs.sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))[0];
    if (!newest) continue;
    for await (const e of Deno.readDir(`${home}/${cache}/${newest}`)) {
      if (e.isDirectory && e.name.startsWith("chrome-headless-shell-")) {
        return `${home}/${cache}/${newest}/${e.name}/chrome-headless-shell`;
      }
    }
  }
}

/** The browser to drive; throws, naming CHROME_PATH, when there is none. */
export async function chromePath(): Promise<string> {
  const named = Deno.env.get("CHROME_PATH");
  if (named) return named;
  const found = await cachedShell(Deno.env.get("HOME") ?? "");
  if (found) return found;
  throw new Error("no browser: set CHROME_PATH (this harness never downloads one)");
}

/** The built site on a local port. Throws when nothing was built. */
export async function serveSite(): Promise<{ origin: string; close: () => Promise<void> }> {
  try {
    await Deno.stat(`${OUT}/site.css`);
  } catch (err) {
    throw new Error(`${OUT}/site.css is missing: run \`deno task docs:build\` first`, {
      cause: err,
    });
  }
  const server = Deno.serve(
    { port: 0, hostname: "127.0.0.1", onListen: () => {} },
    (req) => serveDir(req, { fsRoot: OUT, quiet: true }),
  );
  return { origin: `http://127.0.0.1:${server.addr.port}`, close: () => server.shutdown() };
}

/** The browser, in Chromium's own sandbox: the pages it renders hold fetched release notes. */
export async function launch(): Promise<Browser> {
  return await chromium.launch({
    executablePath: await chromePath(),
    headless: true,
    chromiumSandbox: true,
  });
}

/** Where release bodies may link media from, as the pages' CSP allows them. */
const BODY_MEDIA = /^(github\.com|[\w-]+\.githubusercontent\.com)$/;

/**
 * Whether an aborted remote request is a fault of the page. Every remote request is aborted, so
 * a run is the same offline and leaks nothing; a release body's image or video is the body's
 * own, and missing it is no fault, but any other remote request is a page asset that should
 * have been served locally.
 */
export function remoteIsFault(url: string, resourceType: string): boolean {
  return !(["image", "media"].includes(resourceType) && BODY_MEDIA.test(new URL(url).hostname));
}

export interface Setting {
  width: number;
  scheme: "light" | "dark";
  reduced?: boolean;
}

/**
 * A context at `setting`, recording every Content-Security-Policy violation and failed request:
 * a page that needs an inline style or a missing file fails its checks rather than degrading.
 * Nothing leaves the local server: every remote request is aborted (see `remoteIsFault`).
 */
export async function context(browser: Browser, s: Setting) {
  const ctx: BrowserContext = await browser.newContext({
    viewport: { width: s.width, height: 860 },
    colorScheme: s.scheme,
    reducedMotion: s.reduced ? "reduce" : "no-preference",
  });
  const problems: string[] = [];
  const aborted = new Set<string>();
  // Chromium logs each request the route below aborts as a console error; that
  // abort is judged by `remoteIsFault`, so its echo is not a second problem.
  ctx.on("console", (msg) => {
    if (msg.type() !== "error" || aborted.has(msg.location().url)) return;
    problems.push(`console: ${msg.text()}`);
  });
  const local = (url: string) =>
    /^(data|about|blob):/.test(url) || new URL(url).hostname === "127.0.0.1";
  await ctx.route((url) => !local(url.href), async (route) => {
    const req = route.request();
    if (remoteIsFault(req.url(), req.resourceType())) problems.push(`remote: ${req.url()}`);
    aborted.add(req.url());
    await route.abort("blockedbyclient");
  });
  ctx.on("requestfailed", (req) => {
    if (!aborted.has(req.url())) problems.push(`failed: ${req.url()}`);
  });
  ctx.on("response", (res) => {
    if (local(res.url()) && res.status() >= 400) problems.push(`${res.status()}: ${res.url()}`);
  });
  return { ctx, problems };
}
