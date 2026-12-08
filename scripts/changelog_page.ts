/**
 * The Changelog page's content: every release, newest first. Release bodies are
 * untrusted; they reach this page only through changelog.ts's sanitizing steps
 * (`normalizeBody`, `render`, `scopeBody`). Pure: no I/O.
 */
import { render } from "@deno/gfm";
import {
  ChangelogRenderer,
  checked,
  normalizeBody,
  oneLinerHtml,
  type Release,
  releaseUrl,
  scopeBody,
  slugOf,
  TWIN_PATH,
  UNAVAILABLE,
} from "./changelog.ts";
import { botImg, type BotName, driftClasses } from "./crew.ts";
import { RELEASE_PROSE } from "./prose.ts";

/** The changelog page hero's words. */
export const CHANGELOG_HERO = {
  eyebrow: "Changelog",
  title: "Every",
  plate: "launch",
  lede:
    "What changed in each release, newest first. The same notes are published as Markdown for your agent.",
};

export type Kind = "major" | "minor" | "patch";

const SEMVER = /^v(\d+)\.(\d+)\.(\d+)/;

/**
 * What kind of release `tag` is: the first part of its version that moved since `previous`, the
 * release before it. The oldest release, with none before it, is read from its own zeros.
 */
export function kindOf(tag: string, previous?: string): Kind {
  const [, ...now] = tag.match(SEMVER) ?? [];
  const [, ...was] = previous?.match(SEMVER) ?? [];
  if (!previous) return now[2] !== "0" ? "patch" : now[1] !== "0" ? "minor" : "major";
  if (now[0] !== was[0]) return "major";
  return now[1] !== was[1] ? "minor" : "patch";
}

/** A tag's `[major, minor, patch]`, or null for a tag that is no version. */
const coreOf = (tag: string) => tag.match(SEMVER)?.slice(1).map(Number) ?? null;

/** `a` sorts before `b`, part by part. */
const below = (a: number[], b: number[]) => {
  const i = a.findIndex((part, k) => part !== b[k]);
  return i !== -1 && a[i] < b[i];
};

/**
 * Each release's kind, read against the release it follows by version, not by date: the highest
 * stable release below it. A prerelease is never the one followed (v2.0.0 after v2.0.0-rc.1 is a
 * major), and a backport published after a major (v1.9.1 after v2.0.0) follows v1.9.0.
 */
export function kindsOf(releases: Release[]): Kind[] {
  const stable = releases.filter((r) => !r.prerelease && coreOf(r.tag));
  return releases.map((r) => {
    const core = coreOf(r.tag);
    const earlier = core ? stable.filter((s) => below(coreOf(s.tag)!, core)) : [];
    const previous = earlier.reduce<Release | undefined>(
      (best, s) => !best || below(coreOf(best.tag)!, coreOf(s.tag)!) ? s : best,
      undefined,
    );
    return kindOf(r.tag, previous?.tag);
  });
}

const KINDS: Record<Kind, { label: string; tone: string }> = {
  major: { label: "Major", tone: "bg-peach text-space-900" },
  minor: { label: "Minor", tone: "bg-indigo-brand text-space-900" },
  patch: { label: "Patch", tone: "bg-white/10 text-ink" },
};

/** The robot standing on a release's card: the newest, a major and a minor get one. */
function botOf(kind: Kind, latest: boolean): BotName | null {
  if (latest) return "rocket";
  return kind === "major" ? "captain" : kind === "minor" ? "mechanic" : null;
}

const CHIP =
  "rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-widest";

function headerHtml(r: Release, kind: Kind, latest: boolean): string {
  const date = r.publishedAt.slice(0, 10);
  const chips = [
    `<span data-kind="${kind}" class="${CHIP} ${KINDS[kind].tone}">${KINDS[kind].label}</span>`,
    latest ? `<span class="${CHIP} border border-peach/50 text-peach">Latest</span>` : "",
    r.prerelease
      ? `<span class="${CHIP} border border-white/20 text-ink-muted">Pre-release</span>`
      : "",
  ].join("");
  return `<header class="flex flex-wrap items-center gap-x-3 gap-y-2 pr-20 md:pr-24">
<h2 class="font-mono text-lg font-medium text-ink"><a href="${
    releaseUrl(r.tag)
  }" rel="noopener noreferrer" class="inline-flex min-h-[44px] items-center transition hover:text-indigo-soft md:min-h-0">${r.tag}</a></h2>
${chips}<span class="text-sm text-ink-muted"><time datetime="${date}">${date}</time></span>
</header>`;
}

function figureHtml(bot: BotName | null): string {
  if (!bot) return "";
  const drift = driftClasses({ dur: 6, delay: 0, travel: 6, tilt: 3 });
  return botImg(
    bot,
    112,
    `${drift} pointer-events-none absolute -top-9 right-4 h-20 w-20 object-contain ` +
      "drop-shadow-[0_10px_20px_rgba(91,106,240,0.3)] md:-right-6 md:-top-10 md:h-28 md:w-28",
    "(min-width: 768px) 112px, 80px",
  );
}

/** One release on the timeline: its rail stop, then its card. */
function releaseHtml(release: Release, kind: Kind, latest: boolean): string {
  const r = checked(release);
  const slug = slugOf(r.tag);
  const body = normalizeBody(r.body);
  const notes = render(body, { allowIframes: false, renderer: new ChangelogRenderer() });
  const stop = latest ? "bg-peach shadow-[0_0_0_4px_rgba(253,186,116,0.2)]" : "bg-indigo-brand";
  return `<li id="${slug}" data-release class="relative scroll-mt-28 pl-8 md:pl-12">
<span aria-hidden="true" class="absolute left-0 top-7 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-space-800 ${stop}"></span>
<article class="relative rounded-2xl border border-white/10 bg-space-900/70 p-5 transition hover:border-indigo-brand/40 md:p-7">
${figureHtml(botOf(kind, latest))}${headerHtml(r, kind, latest)}
<p data-headline class="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere] md:text-3xl [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1.5 [&_code]:font-mono [&_code]:text-[0.7em] [&_code]:font-medium">${
    oneLinerHtml(body, slug, true)
  }</p>
<div data-prose class="mt-5 ${RELEASE_PROSE}">
${scopeBody(notes, slug)}
</div>
</article>
</li>`;
}

/** The versions: a strip above the timeline on a phone, a sticky list beside it from `lg`. */
function versionsHtml(releases: Release[], kinds: Kind[]): string {
  const items = releases.map((release, i) => {
    const r = checked(release); // its tag is interpolated as is
    const dot = i === 0 ? "bg-peach" : kinds[i] === "patch" ? "bg-white/30" : "bg-indigo-brand";
    return `<li class="shrink-0 snap-start"><a href="#${
      slugOf(r.tag)
    }" class="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 px-3 font-mono text-sm text-ink-muted transition hover:border-indigo-brand/50 hover:text-ink lg:min-h-0 lg:border-0 lg:py-1.5"><span aria-hidden="true" class="h-1.5 w-1.5 rounded-full ${dot}"></span>${r.tag}</a></li>`;
  });
  return `<nav aria-label="Releases" class="min-w-0 lg:sticky lg:top-28 lg:self-start">
<p class="hidden font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted lg:block">Releases</p>
<ul class="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-2 lg:mx-0 lg:mt-3 lg:grid lg:max-h-[calc(100vh-14rem)] lg:gap-1 lg:overflow-y-auto lg:overflow-x-hidden lg:px-0 lg:pb-0">
${items.join("\n")}
</ul>
<a href="${TWIN_PATH}" class="mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-ink-muted transition hover:text-ink lg:mt-6 lg:min-h-0">changelog.md <span aria-hidden="true">→</span></a>
</nav>`;
}

/**
 * The Changelog page's content: the versions, and the timeline of every release, newest first,
 * each with its full notes. `null` (no list in a local build) renders a notice, never an empty
 * list.
 */
export function changelogHtml(releases: Release[] | null): string {
  if (releases === null) {
    return `<p role="status" class="text-center text-ink-muted">${UNAVAILABLE}</p>`;
  }
  const kinds = kindsOf(releases);
  const latest = releases.findIndex((r) => !r.prerelease); // the newest that shipped
  const timeline = releases.map((r, i) => releaseHtml(r, kinds[i], i === latest)).join("\n");
  return `<div class="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12">
${versionsHtml(releases, kinds)}
<ol class="relative ml-2 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-10 border-l border-dashed border-white/15 pt-2 md:gap-14">
${timeline}
</ol>
</div>`;
}
