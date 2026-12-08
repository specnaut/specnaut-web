/**
 * The docs page's frame, as the mockup draws it: the contents beside the article (folded into
 * one disclosure above it below `lg`), the article, and "On this page" from `xl`. The docs are
 * one page, so its contents are the page's own headings, read from the rendered HTML: every
 * `##` is a group, every `###` an entry under it, each linking the id GFM gave it. Pure.
 */
import { DOCS_PROSE } from "./prose.ts";

/** The docs page hero's words. */
export const DOCS_HERO = {
  eyebrow: "Documentation",
  title: "The flight",
  plate: "manual",
  lede:
    "Install it, plan your first task, and learn what each agent does. Also served as plain Markdown for your agent.",
};

export interface Heading {
  level: 2 | 3;
  id: string;
  /** The heading's text, its markup stripped; entities stay escaped, as HTML text. */
  text: string;
}

/** Every `<h2>` and `<h3>` of `html` with an id, in order. */
export function headingsOf(html: string): Heading[] {
  return [...html.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)].map((
    [, level, id, inner],
  ) => ({
    level: Number(level) as 2 | 3,
    id,
    text: inner.replace(/<[^>]*>/g, "").trim(),
  }));
}

const LINK =
  "-ml-px flex min-h-[44px] items-center border-l-2 border-transparent pl-4 text-[15px] text-ink-muted transition hover:border-white/30 hover:text-ink aria-[current=location]:border-peach aria-[current=location]:font-semibold aria-[current=location]:text-ink lg:min-h-[40px]";

/** The contents: one group per `##`, its `###` under it. */
function contentsHtml(headings: Heading[]): string {
  const groups: { head: Heading; items: Heading[] }[] = [];
  for (const h of headings) {
    if (h.level === 2) groups.push({ head: h, items: [] });
    else groups.at(-1)?.items.push(h);
  }
  const item = (h: Heading) => `<li><a href="#${h.id}" data-toc class="${LINK}">${h.text}</a></li>`;
  return `<div class="grid gap-6">${
    groups.map(({ head, items }) =>
      `<div><a href="#${head.id}" data-toc class="flex min-h-[44px] items-center font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted transition hover:text-ink lg:min-h-[32px]">${head.text}</a>
<ul class="mt-2 grid gap-0.5 border-l border-white/10">${items.map(item).join("")}</ul></div>`
    ).join("\n")
  }</div>`;
}

/** Below `lg` the contents fold into one disclosure above the article; from `lg` they stand beside it. */
function sidebarHtml(headings: Heading[]): string {
  const list = contentsHtml(headings);
  return `<details class="rounded-xl border border-white/10 bg-space-900/70 lg:hidden">
<summary class="flex min-h-[48px] cursor-pointer list-none items-center justify-between px-4 font-semibold">Contents <span aria-hidden="true" class="font-mono text-ink-muted">+</span></summary>
<div class="border-t border-white/10 p-4">${list}</div>
</details>
<nav aria-label="Docs" class="hidden lg:sticky lg:top-28 lg:block lg:max-h-[calc(100vh-9rem)] lg:self-start lg:overflow-y-auto">
<label data-search class="mb-6 hidden h-10 data-[ready]:flex items-center gap-2 rounded-xl border border-white/10 bg-space-950/70 px-3 text-sm text-ink-muted focus-within:border-indigo-brand/60">
<span aria-hidden="true">⌕</span><input type="search" placeholder="Search the docs" aria-label="Search the docs" class="w-full bg-transparent text-ink outline-none placeholder:text-ink-muted" />
</label>
${list}
</nav>`;
}

/** "On this page": the sections, from `xl`. */
function tocHtml(headings: Heading[]): string {
  const items = headings.filter((h) => h.level === 2).map((h) =>
    `<li><a href="#${h.id}" class="text-ink-muted transition hover:text-ink">${h.text}</a></li>`
  );
  return `<nav aria-label="On this page" class="hidden xl:sticky xl:top-28 xl:block xl:self-start">
<p class="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">On this page</p>
<ul class="mt-3 grid gap-2 text-sm">${items.join("")}</ul>
<a href="/llms.txt" class="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 font-mono text-xs text-ink-muted transition hover:text-ink">llms.txt <span aria-hidden="true">→</span></a>
</nav>`;
}

/**
 * The frame's content around `article`, the rendered and sanitized docs. The contents are read
 * from `docs`, the docs' own HTML before the recent releases are appended: a release body never
 * adds an entry.
 */
export function docsBody(article: string, docs = article): string {
  const headings = headingsOf(docs);
  return `<div class="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[13rem_minmax(0,1fr)_10rem]">
${sidebarHtml(headings)}
<article data-prose class="${DOCS_PROSE}">
${article}
</article>
${tocHtml(headings)}
</div>
<p class="sr-only" id="copy-status" role="status" aria-live="polite"></p>`;
}
