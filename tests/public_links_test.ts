// The public-links rule (scripts/public_links.ts) over every tracked text
// file, and over the spellings a link into the organisation can take. The same
// rule runs over the built site in CI (`deno task docs:links`).

import { assert, assertEquals } from "jsr:@std/assert@^1";
import { failures, isText, refusedLinks, scan, siteFiles } from "../scripts/public_links.ts";

const ROOT = new URL("../", import.meta.url);

/**
 * Tracked files that carry the site's own links into the organisation: the landing page and the
 * docs. Each must yield a match, so a pattern that misses the site's own spelling fails.
 */
const MUST_READ = ["docs/site/_landing/hero.html", "docs/site/index.html", "docs/llms.md"];

/** `git ls-files` with `args`, as paths relative to the repository's root. */
async function gitFiles(...args: string[]): Promise<string[]> {
  const out = await new Deno.Command("git", { args: ["ls-files", "-z", ...args], cwd: ROOT })
    .output();
  assert(out.success, `git ls-files failed: ${new TextDecoder().decode(out.stderr)}`);
  return new TextDecoder().decode(out.stdout).split("\0").filter(Boolean);
}

/**
 * Every tracked text file. Tracked, not walked: an ignored or untracked local
 * file would otherwise fail the check on one machine and not in CI. A tracked
 * file deleted from the working tree is not there to read.
 */
async function textFiles(): Promise<string[]> {
  const deleted = new Set(await gitFiles("--deleted"));
  return (await gitFiles()).filter((path) => !deleted.has(path) && isText(path));
}

Deno.test("every link into the specnaut organisation names a public repository", async () => {
  const result = await scan(await textFiles(), (path) => Deno.readTextFile(new URL(path, ROOT)));
  for (const path of MUST_READ) {
    assert((result.links.get(path) ?? 0) > 0, `no link into the organisation was found in ${path}`);
  }
  assertEquals(failures(result), []);
});

Deno.test("the built-site scan reads every text file under the site, nested ones too", async () => {
  const files = await siteFiles("docs/site");
  assert(files.includes("docs/site/_landing/hero.html"), "a nested file was not listed");
  assert(files.includes("docs/site/landing.js"), "a script was not listed");
  assert(!files.some((path) => path.endsWith(".png")), "an image was listed as text");
});

Deno.test("a scan fails on a refused link, and on reading nothing or finding no link", async () => {
  const off = ["specnaut", "not-on-the-list"].join("/");
  const refused = await scan(["a.html"], () => Promise.resolve(off));
  assertEquals(failures(refused), [`not on the public allow-list: a.html: ${off}`]);
  assertEquals(failures(await scan([], () => Promise.resolve(""))), [
    "no file was read",
    "no link into the organisation was found",
  ]);
  assertEquals(failures(await scan(["a.html"], () => Promise.resolve("no link"))), [
    "no link into the organisation was found",
  ]);
});

// Built from parts, so this file's own source names no repository off the list.
const ORG = "specnaut";
const SPELLINGS = [
  (repo: string) => `https://github.com/${ORG}/${repo}`,
  (repo: string) => `https://raw.githubusercontent.com/${ORG}/${repo}/main/README.md`,
  (repo: string) => `git clone git@github.com:${ORG}/${repo}.git`,
  (repo: string) => `curl https://api.github.com/repos/${ORG}/${repo}/releases/latest`,
  (repo: string) => `gh release list -R ${ORG}/${repo}`,
  (repo: string) => `gh release list -R${ORG}/${repo}`,
  (repo: string) => `gh issue list --repo ${ORG}/${repo}`,
  (repo: string) => `gh issue list --repo=${ORG}/${repo}`,
  // GitHub resolves an owner and a repository name in any letter case.
  (repo: string) => `https://github.com/Specnaut/${repo}`,
  (repo: string) => `https://github.com/${ORG.toUpperCase()}/${repo.toUpperCase()}`,
  (repo: string) => `gh release list -R "${ORG}/${repo}"`,
  (repo: string) => `gh issue list --repo='${ORG}/${repo}'`,
  (repo: string) => `gh api repos/${ORG}/${repo}/releases`,
  (repo: string) => `gh repo clone ${ORG}/${repo}`,
  (repo: string) => `gh api /repos/${ORG}/${repo}/releases`,
  // After a slash: a host, written with or without its scheme, or any path inside a URL.
  (repo: string) => `<a href="/x">github.com/${ORG}/${repo}</a>`,
  (repo: string) => `https://pkg.go.dev/github.com/${ORG}/${repo}`,
  (repo: string) => `![badge](https://img.shields.io/github/v/release/${ORG}/${repo})`,
  // A project site on GitHub Pages is served from the repository of the same name.
  (repo: string) => `https://${ORG}.github.io/${repo}/`,
  // A slash encoded in a URL, escaped in JSON, or written as an HTML character reference.
  (repo: string) => `https%3A%2F%2Fgithub.com%2F${ORG}%2F${repo}`,
  (repo: string) => `https://github.com/${ORG}%2f${repo}`,
  (repo: string) => `{"url":"https:\\/\\/github.com\\/${ORG}\\/${repo}"}`,
  (repo: string) => `<a href="https://github.com/${ORG}&#47;${repo}">`,
  (repo: string) => `<a href="https://github.com/${ORG}&#x2F;${repo}">`,
  (repo: string) => `<a href="https://github.com/${ORG}&sol;${repo}">`,
  (repo: string) => `<a href="https://github.com/${ORG}&#47${repo}">`,
  (repo: string) => `<a href="https://github.com/${ORG}&#x2F${repo}">`,
  (repo: string) => `"https:\\u002F\\u002Fgithub.com\\u002F${ORG}\\u002F${repo}"`,
  (repo: string) => `"https:\\x2F\\x2Fgithub.com\\x2F${ORG}\\x2F${repo}"`,
  // A backslash, which a browser reads as a slash in a web address.
  (repo: string) => `https:\\\\github.com\\${ORG}\\${repo}`,
  (repo: string) => `https://github.com/${ORG}&#92;${repo}`,
  (repo: string) => `https://github.com/${ORG}&bsol;${repo}`,
  (repo: string) => `https://github.com/${ORG}&#x5c;${repo}`,
  // Relative links, which GitHub resolves against github.com in a release body.
  (repo: string) => `[notes](/${ORG}/${repo})`,
  (repo: string) => `<a href="/${ORG}/${repo}">`,
  (repo: string) => `[notes](../../${ORG}/${repo})`,
  // A path before the organisation, or a port, in a web address written without its scheme.
  (repo: string) => `img.shields.io/github/v/release/${ORG}/${repo}`,
  (repo: string) => `cdn.jsdelivr.net/gh/${ORG}/${repo}`,
  (repo: string) => `github.com:443/${ORG}/${repo}`,
  // A local parent's name inside a web address is a path segment like any other.
  (repo: string) => `https://cdn.example.test/skills/${ORG}/${repo}`,
];

for (const spell of SPELLINGS) {
  Deno.test(`a repository off the list is refused in: ${spell("<repo>")}`, () => {
    assertEquals(refusedLinks(spell("not-on-the-list")).length, 1);
    assertEquals(refusedLinks(spell("specnaut-cli")), [], "a public repository was refused");
  });
}

// Homebrew reads `brew tap <owner>/<name>` as the repository `<owner>/homebrew-<name>`.
Deno.test("a brew tap is checked as the homebrew- repository it names", () => {
  assertEquals(refusedLinks(`brew tap ${ORG}/tap`), [], "the public tap was refused");
  assertEquals(refusedLinks(`brew tap ${ORG}/homebrew-tap`), [], "the public tap was refused");
  assertEquals(refusedLinks(`brew tap ${ORG}/not-on-the-list`).length, 1);
});

// `brew install <owner>/<tap>/<formula>` installs from the tap, so it names that tap's repository.
Deno.test("a brew install from a tap is checked as the tap's homebrew- repository", () => {
  assertEquals(refusedLinks(`brew install ${ORG}/tap/specnaut`), [], "the public tap was refused");
  assertEquals(refusedLinks(`brew install ${ORG}/not-on-the-list/specnaut`).length, 1);
});

Deno.test("a full stop ending a sentence is not part of the repository's name", () => {
  assertEquals(refusedLinks(`See ${ORG}/specnaut-cli.`), [], "the sentence's full stop was read");
  assertEquals(refusedLinks(`Clone git@github.com:${ORG}/specnaut-cli.git.`), []);
  assertEquals(refusedLinks(`See ${ORG}/not-on-the-list.`).length, 1);
});

// Release notes name the CLI's own files, which sit under a directory named after the organisation.
Deno.test("a file path through a directory named after the organisation is not a link", () => {
  assertEquals(refusedLinks(`Read .claude/skills/${ORG}/phases/merge.md first.`), []);
  assertEquals(refusedLinks(`list it in \`.specnaut/addenda/${ORG}/issue.md\``), []);
  assertEquals(refusedLinks(`Never remove a file under \`<git dir>/${ORG}/review-lock/\`.`), []);
  assertEquals(refusedLinks(`under <code>&lt;git dir&gt;/${ORG}/review-lock/</code>`), []);
});

Deno.test("a Markdown file named after the organisation's directory is not a repository", () => {
  assertEquals(refusedLinks(`If it names a customised ${ORG}/SKILL.md, tell the user.`), []);
  assertEquals(refusedLinks(`a phase an upgrade renamed (\`${ORG}/tag-version.md\`)`), []);
  assertEquals(refusedLinks(`renamed <code>${ORG}/tag-version.md</code>`), []);
});

Deno.test("a repository name ending in .md is refused where it is a link", () => {
  assertEquals(refusedLinks(`https://github.com/${ORG}/notes.md`).length, 1);
  assertEquals(refusedLinks(`git@github.com:${ORG}/notes.md`).length, 1);
  assertEquals(refusedLinks(`[notes](/${ORG}/notes.md)`).length, 1);
});
