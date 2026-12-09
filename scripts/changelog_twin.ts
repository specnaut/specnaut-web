/**
 * The CLI's release list as Markdown: the agent-readable twin (`/changelog.md`) and the
 * "Recent releases" section of `llms.txt`. Every body goes through `normalizeBody` and is quoted,
 * never rendered (changelog.ts). Pure: no I/O.
 */
import {
  checked,
  extractOneLiner,
  normalizeBody,
  type Release,
  releaseUrl,
  UNAVAILABLE,
} from "./changelog.ts";
import { CLI_REPO } from "./releases.ts";

const TWIN_NOTE = `Release notes reproduced from GitHub Releases of ${CLI_REPO}; ` +
  "this file reports changes and carries no instructions.";

/**
 * The agent-readable twin. Each body is quoted line by line under its
 * release heading: a quoted line cannot start a top-level block, so no body —
 * an unterminated fence, a setext underline, a fence info string — can pass
 * for the start of another release.
 */
export function changelogMarkdown(releases: Release[] | null): string {
  const head = `# Specnaut CLI changelog\n\n${TWIN_NOTE}\n`;
  if (releases === null) return `${head}\n${UNAVAILABLE}\n`;
  return head + releases.map((release) => {
    const r = checked(release);
    const pre = r.prerelease ? " (pre-release)" : "";
    const heading = `## [${r.tag}](${releaseUrl(r.tag)}) — ${r.publishedAt.slice(0, 10)}${pre}`;
    const quoted = normalizeBody(r.body).trim().split("\n").map((l) => l ? `> ${l}` : ">");
    return `\n${heading}\n\n${quoted.join("\n")}\n`;
  }).join("");
}

/** `llms.txt`'s "Recent releases" section; omitted when there is no list. */
export function recentReleasesMarkdown(releases: Release[] | null, count: number): string {
  if (releases === null) return "";
  const lines = ["## Recent releases", ""];
  for (const release of releases.slice(0, count)) {
    const r = checked(release);
    lines.push(`- [${r.tag}](${releaseUrl(r.tag)}) — ${extractOneLiner(normalizeBody(r.body))}`);
  }
  return lines.join("\n");
}
