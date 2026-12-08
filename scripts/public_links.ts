// This repository is public, so every link it carries into the specnaut
// GitHub organisation must open for any reader. The list below is an
// allow-list on purpose: a link to a repository not on it fails, so a new
// repository is refused until someone checks it is public and adds it here.
//
// One rule, two readers: tests/public_links_test.ts runs it over the tracked
// source, and `deno task docs:links` runs it over the built site (docs-dist/),
// which holds text the source never spells out — release notes fetched at build
// time, values a script assembles.
//
// Known limit: both readers see text, never a running page. A URL a script
// assembles from parts in the browser at runtime (`"specnaut" + "/" + name`)
// is in neither text, and escapes both scans.
//
// Usage: deno run --allow-read scripts/public_links.ts [dir]   (default docs-dist)

import { decoded, joinBroken } from "./browser_decode.ts";

/** Lower-case: GitHub resolves an owner and a repository name in any letter case. */
const PUBLIC_REPOSITORIES = new Set([
  "specnaut-cli",
  "specnaut-web",
  "specnaut-marketplace",
  "homebrew-tap",
]);

/**
 * What may stand right before `specnaut/`: anything that is not part of a name — the start, a
 * space, a quote, a colon, a slash — and gh's attached `-R`. A slash counts by default, since a
 * root-relative or `../` link in a release body resolves against github.com.
 */
const BEFORE = String.raw`^|[^\w.-]|-R`;

/**
 * The local directories the CLI's release notes name files under, which are not links:
 * `.claude/skills/specnaut/…`, `.specnaut/addenda/specnaut/…`, and `<git dir>/specnaut/…`, which
 * the rendered changelog HTML-escapes. Exempt only outside a web address (no `//` earlier on the
 * token). The list is closed on purpose: a new path form fails the deploy loudly, where an open
 * rule would let a new link form pass silently. That failure names the form and this list
 * (LOCAL_FORM), so whoever reads it knows what to extend.
 */
const LOCAL_PARENT = String.raw`(?<!\/\/[^\s"'\x60<>]*)` +
  String.raw`(?:(?<![\w.-])(?:\.[\w-]+|skills|addenda)|(?:<|&lt;)git dir(?:>|&gt;))\/`;

/**
 * The local git branch namespaces the CLI creates in a user's checkout, which its release notes
 * name as a glob: `specnaut/unpushed-*`, the branch `park-base.sh` parks unpushed commits on. A
 * GitHub repository name cannot contain `*`, so the name before it is a branch pattern, not a
 * repository. Exempt only spelled exactly so, lower-case and with one slash, right before `*`, and
 * only in prose: the same name with no `*`, or where a link stands, is still refused. The list is
 * closed on purpose, as LOCAL_PARENT is: a new namespace fails the deploy until it is added here.
 */
const LOCAL_BRANCH_GLOBS = new Set(["unpushed-"]);

/**
 * The organisation, its Pages host (`specnaut.github.io`, with a trailing dot or a port), and the
 * slashes after it: one or more, as a browser collapses them.
 */
const ORG = String.raw`specnaut(?:\.github\.io\.?(?::\d+)?)?\/+`;

/**
 * A repository of the organisation, wherever `specnaut/<repo>` stands as a path segment, in any
 * letter case: a github.com or raw-file URL, an SSH remote, the REST API, `gh api repos/…`,
 * `gh repo clone`, a `-R` / `--repo` value quoted, unquoted or attached (`-R<owner>/<repo>`), a
 * marketplace or plugin name, a GitHub Pages project site (`<owner>.github.io/<repo>`, served
 * from the repository `<repo>`). Matching the segment rather than each spelling is what keeps a
 * spelling nobody listed from failing open. Group 1 is set on a `brew tap` or `brew install`; group 2 is the repository, or the tap.
 */
const ORG_LINK = new RegExp(
  `(?<=${BEFORE})(?<!${LOCAL_PARENT})` +
    String.raw`(brew\s+(?:tap|install)\s+)?` + ORG + String.raw`([A-Za-z0-9_.-]+)`,
  "gi",
);

/**
 * What decoding left right after the organisation's name or its slash: a `%`, a `\`, a tab, or an
 * `&` starting a character reference (`&#…`, `&name;`). It hides the repository the link names,
 * so it is refused. An `&` starting a query parameter (`?ref=specnaut&x=1`) is not one, nor a line
 * end after the organisation's own page.
 */
const UNDECODED = new RegExp(
  `(?<=${BEFORE})(?<!${LOCAL_PARENT})` +
    String.raw`specnaut(?:\.github\.io\.?(?::\d+)?)?\/*(?:[%\\\t]|&(?:#|\w+;))`,
  "gi",
);

/**
 * The repository a match names. A full stop ending the sentence is not part of the name. Homebrew
 * reads `brew tap <owner>/<name>` and `brew install <owner>/<name>/<formula>` as the repository
 * `<owner>/homebrew-<name>`.
 */
function repositoryOf([, brew, name]: RegExpMatchArray): string {
  const repo = name.toLowerCase().replace(/\.+$/, "").replace(/\.git$/, "");
  return brew && !repo.startsWith("homebrew-") ? `homebrew-${repo}` : repo;
}

/**
 * A Markdown file in a directory named `specnaut` (`specnaut/SKILL.md`), named in prose, not a
 * repository. Only where something before it marks prose — a space, a quote, a backtick, a
 * bracket, a tag — and nothing makes it a link: `github.com/specnaut/<name>.md`, a Markdown
 * destination `[x](specnaut/<name>.md)` and an attribute value `href="specnaut/<name>.md"` are
 * still refused.
 */
const MARKDOWN_FILE = /\.md$/;
const PROSE_BEFORE = /(?:^|[\s"'\x60(\[>])$/;
const LINK_BEFORE = /(?:\]\(|=\s*["'])$/;

/**
 * A relative path before the organisation that is not a link's: a first segment that is a name,
 * not a host (`img.shields.io/…`), `..` or a dot-directory. Group 1 is the path.
 */
/** Path segments a link puts before an owner: `gh api repos/…`, `/orgs/…`, `/users/…`, a CDN's `gh/`. */
const LINK_PARENTS = new Set(["repos", "orgs", "users", "gh"]);
const LOCAL_FORM = /(?:^|[\s"'\x60(\[<>])([\w-]+\/(?:[\w.-]+\/)*)$/;

/** A link into the organisation, and why it is refused when it is. */
interface OrgLink {
  link: string;
  repository: string;
  /** What a refusal says beyond the link: an encoding left over, or a local path form's repair. */
  hint?: string;
}

/** Whether `match` is a Markdown file named in prose, which the rule exempts. */
function namesFileInProse(text: string, match: RegExpExecArray): boolean {
  const before = text.slice(Math.max(0, match.index - 8), match.index);
  return PROSE_BEFORE.test(before) && !LINK_BEFORE.test(before) &&
    MARKDOWN_FILE.test(repositoryOf(match));
}

/** Whether `match` is one of LOCAL_BRANCH_GLOBS, then `*`, in prose: a branch pattern, no link. */
function namesBranchGlobInProse(text: string, match: RegExpExecArray): boolean {
  const before = text.slice(Math.max(0, match.index - 8), match.index);
  return LOCAL_BRANCH_GLOBS.has(match[2]) && match[0] === `specnaut/${match[2]}` &&
    text[match.index + match[0].length] === "*" &&
    PROSE_BEFORE.test(before) && !LINK_BEFORE.test(before);
}

/** The links into the organisation one reading of a text carries, as it reads. */
export function linksIn(text: string): OrgLink[] {
  return [...text.matchAll(ORG_LINK)]
    // A name of dots alone is a dot segment, which the decoded reading resolves.
    .filter((match) =>
      !/^\.+$/.test(match[2]) && !namesFileInProse(text, match) &&
      !namesBranchGlobInProse(text, match)
    )
    .map((match) => ({
      link: match[0],
      repository: repositoryOf(match),
      ...localForm(text.slice(Math.max(0, match.index - 200), match.index)),
    }));
}

/**
 * Every distinct link into the organisation `text` carries, each with the repository it names:
 * the links the text carries as written, and those a browser reads once it is decoded.
 */
export function orgLinks(text: string): OrgLink[] {
  const browser = joinBroken(decoded(joinBroken(text, "specnaut")), "specnaut");
  const undecoded = [...browser.matchAll(UNDECODED)].map((match) => ({
    link: match[0],
    repository: "",
    hint: "what follows the organisation's name is still encoded once decoded",
  }));
  const all = [...linksIn(text), ...linksIn(browser), ...undecoded];
  return [...new Map(all.map((link) => [`${link.link}\0${link.repository}`, link])).values()];
}

/** The repair a refused local path form carries: the form, and the list to extend. */
function localForm(before: string): { hint?: string } {
  const path = LOCAL_FORM.exec(before)?.[1];
  const parent = path?.split("/").at(-2);
  if (!parent || LINK_PARENTS.has(parent)) return {};
  return {
    hint: `\`${parent}/specnaut/\` reads like a local path: if it is one, add \`${parent}\` to ` +
      "LOCAL_PARENT in scripts/public_links.ts",
  };
}

/** Every link in `text` that names a repository off the allow-list, with its hint when it has one. */
export function refusedLinks(text: string): string[] {
  return orgLinks(text)
    .filter(({ repository }) => !PUBLIC_REPOSITORIES.has(repository))
    .map(({ link, hint }) => hint ? `${link} (${hint})` : link);
}

/** Images are not text: a link inside one is not a link a reader follows. */
export const isText = (path: string): boolean => !/\.(png|jpe?g|webp|ico)$/i.test(path);

/** Every text file under `dir`, nested ones too, as `dir/…` paths, sorted. */
export async function siteFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  for await (const entry of Deno.readDir(dir)) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory) files.push(...await siteFiles(path));
    else if (isText(path)) files.push(path);
  }
  return files.sort();
}

/** What a scan read: each file with the number of distinct links into the organisation it carries. */
export interface Scan {
  links: Map<string, number>;
  /** Every refused link, as `path: link`. */
  refused: string[];
}

/** The links each of `paths` carries, read with `readText`, and those refused among them. */
export async function scan(
  paths: Iterable<string>,
  readText: (path: string) => Promise<string>,
): Promise<Scan> {
  const links = new Map<string, number>();
  const refused: string[] = [];
  for (const path of paths) {
    const text = await readText(path);
    links.set(path, orgLinks(text).length);
    refused.push(...refusedLinks(text).map((link) => `${path}: ${link}`));
  }
  return { links, refused };
}

/**
 * Why a scan fails. A refused link, and also a scan that read no file or found no link: the site
 * links to the CLI's repository, so a listing or a pattern that finds nothing is broken, and a
 * check that reads nothing would pass on anything.
 */
export function failures({ links, refused }: Scan): string[] {
  const seen = [...links.values()].reduce((sum, count) => sum + count, 0);
  return [
    ...(links.size === 0 ? ["no file was read"] : []),
    ...(seen === 0 ? ["no link into the organisation was found"] : []),
    ...refused.map((link) => `not on the public allow-list: ${link}`),
  ];
}

if (import.meta.main) {
  const dir = Deno.args[0] ?? "docs-dist";
  const result = await scan(await siteFiles(dir), Deno.readTextFile);
  const failed = failures(result);
  if (failed.length > 0) {
    console.error(`✗ ${dir}: the public-links check failed:`);
    for (const failure of failed) console.error(`    ${failure}`);
    Deno.exit(1);
  }
  const seen = [...result.links.values()].reduce((sum, count) => sum + count, 0);
  console.log(
    `✓ ${dir}: ${seen} distinct link(s) into the organisation in ${result.links.size} file(s), all public`,
  );
}
