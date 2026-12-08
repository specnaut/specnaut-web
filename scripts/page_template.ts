/**
 * The shell every generated page is rendered into (`/docs/`, `/changelog/`): the sky, the bar,
 * a page hero, the framed body riding up over it, the footer. The head, the sky, the bar and the
 * footer are the partials the landing includes (`docs/site/_shared/`), read here rather than
 * copied, so the landing and the generated pages cannot drift apart; their placeholders are
 * filled from the same build values.
 */
import { buildValues, substitute } from "./build_values.ts";

const shared = (name: string) =>
  Deno.readTextFile(new URL(`../docs/site/_shared/${name}.html`, import.meta.url));

const PARTIALS = {
  head: await shared("head"),
  sky: await shared("sky"),
  nav: await shared("nav"),
  footer: await shared("footer"),
};

/** Which page is being rendered: decides `aria-current` in the bar. */
export type PageKey = "docs" | "changelog";

const HREF: Record<PageKey, string> = { docs: "/docs/", changelog: "/changelog/" };

/** The bar, its link to the current page marked `aria-current`. */
function navFor(current: PageKey): string {
  const link = `href="${HREF[current]}"`;
  if (!PARTIALS.nav.includes(link)) throw new Error(`the bar has no link to ${HREF[current]}`);
  return PARTIALS.nav.replace(link, `${link} aria-current="page"`);
}

/** The words of a page's hero: an eyebrow, a heading with one word on the plate, a lede. */
export interface PageHero {
  eyebrow: string;
  title: string;
  plate: string;
  lede: string;
}

/** The plate: one or two words of a heading, set on a tilted peach label (DESIGN.md, rule 2). */
export const PLATE =
  "relative inline-block -rotate-2 rounded-xl bg-peach px-3 pb-1 text-space-900 shadow-[0_6px_0_#c2773a]";

/**
 * A page's head: the same sky as the home, a third of a screen tall. Its words are marked
 * `data-keep-clear`: the browser checks hold every robot clear of them.
 */
function heroHtml(hero: PageHero, crew: string): string {
  return `<section data-parallax class="relative overflow-x-clip px-5 pb-28 pt-32 text-center md:pb-36 md:pt-40">
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 z-10">${crew}</div>
        <div class="relative z-20 mx-auto flex max-w-2xl flex-col items-center gap-4">
          <p data-keep-clear class="rise font-mono text-xs uppercase tracking-[0.2em] text-indigo-brand">${hero.eyebrow}</p>
          <h1 data-keep-clear class="rise font-display text-4xl font-extrabold leading-[1.05] tracking-tight [--delay:80ms] sm:text-5xl lg:text-6xl">
            ${hero.title} <span class="${PLATE}">${hero.plate}</span>
          </h1>
          <p data-keep-clear class="rise max-w-xl text-pretty text-base leading-relaxed text-ink-muted [--delay:160ms] md:text-lg">${hero.lede}</p>
        </div>
      </section>`;
}

export interface PageOptions {
  current: PageKey;
  title: string;
  description: string;
  /** Absolute canonical URL of the page. */
  canonical: string;
  /** Path of the page's agent-readable Markdown twin. */
  twin: string;
  hero: PageHero;
  /** The robots floating around the hero, as markup; none when omitted. */
  crew?: string;
  /** Inner HTML of the frame, already rendered and sanitized by the caller. */
  body: string;
  /** Page-specific module scripts, after the shared one. */
  scripts?: string[];
  version: string;
  appUrl: string;
}

/**
 * The page. Only the partials get their placeholders filled: the body holds release notes, which
 * are data, and a placeholder written in one must reach the page as written.
 */
export function pageHtml(o: PageOptions): string {
  const values = buildValues(o.version, o.appUrl);
  const [head, sky, nav, footer] = [PARTIALS.head, PARTIALS.sky, navFor(o.current), PARTIALS.footer]
    .map((partial) => substitute(partial, values));
  const scripts = (o.scripts ?? []).map((src) =>
    `\n    <script type="module" src="${src}"></script>`
  );
  return `<!DOCTYPE html>
<html lang="en" class="bg-space-900">
  <head>
${head}${scripts.join("")}

    <title>${o.title}</title>
    <meta name="description" content="${o.description}" />
    <meta name="specnaut-version" content="${o.version}" />
    <link rel="canonical" href="${o.canonical}" />
    <link rel="alternate" type="text/markdown" href="${o.twin}" />
  </head>

  <body class="bg-space-900 font-sans text-ink antialiased">
${sky}${nav}
    <main>
      ${heroHtml(o.hero, o.crew ?? "")}
      <div class="glass relative z-20 mx-auto -mt-16 w-[min(100%-1.5rem,72rem)] rounded-3xl p-5 md:-mt-20 md:p-10">
${o.body}
      </div>
    </main>
${footer}  </body>
</html>
`;
}
