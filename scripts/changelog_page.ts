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
import { REPO_URL } from "./releases.ts";

function releaseHtml(release: Release, open: boolean): string {
  const r = checked(release);
  const slug = slugOf(r.tag);
  const body = normalizeBody(r.body);
  const notes = render(body, { allowIframes: false, renderer: new ChangelogRenderer() });
  const date = r.publishedAt.slice(0, 10);
  const pre = r.prerelease ? ' <span class="release-pre">Pre-release</span>' : "";
  return `<details class="release" id="${slug}"${open ? " open" : ""}>
<summary>
<h2 class="release-title">${r.tag}</h2>
<span class="release-meta"><time datetime="${date}">${date}</time>${pre}</span>
<span class="release-oneliner">${oneLinerHtml(body, slug, true)}</span>
</summary>
<div class="markdown-body release-notes">
<p class="release-link"><a href="${
    releaseUrl(r.tag)
  }" rel="noopener noreferrer">${r.tag} on GitHub</a></p>
${scopeBody(notes, slug)}
</div>
</details>`;
}

/**
 * The Changelog page's content: one `<details>` per release, the newest open,
 * so a phone shows the latest notes and a list of collapsed versions below.
 * `null` (no list in a local build) renders a notice, never an empty list.
 */
export function changelogHtml(releases: Release[] | null): string {
  const intro = `<h1 class="changelog-title">Changelog</h1>
<p class="changelog-lede">Every published release of the Specnaut CLI, newest first, from
<a href="${REPO_URL}/releases">GitHub Releases</a>. The same history, as Markdown for agents:
<a href="${TWIN_PATH}">${TWIN_PATH}</a>.</p>`;
  const content = releases === null
    ? `<p class="changelog-unavailable" role="status">${UNAVAILABLE}</p>`
    : releases.map((r, i) => releaseHtml(r, i === 0)).join("\n");
  return `<article class="changelog">\n${intro}\n${content}\n</article>`;
}
