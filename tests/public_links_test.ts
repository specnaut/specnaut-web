// This repository is public, so every link it carries into the specnaut
// GitHub organisation must open for any reader. The list below is an
// allow-list on purpose: a link to a repository not on it fails, so a new
// repository is refused until someone checks it is public and adds it here.

import { assert, assertEquals } from "jsr:@std/assert@^1";

/** Lower-case: GitHub resolves an owner and a repository name in any letter case. */
const PUBLIC_REPOSITORIES = new Set([
  "specnaut-cli",
  "specnaut-web",
  "specnaut-marketplace",
  "homebrew-tap",
]);

/**
 * A repository of the organisation, wherever `specnaut/<repo>` stands as a path segment, in any
 * letter case: a github.com or raw-file URL, an SSH remote, the REST API, `gh api repos/…`,
 * `gh repo clone`, a `-R` / `--repo` value quoted or not, a marketplace or plugin name. Matching
 * the segment rather than each spelling is what keeps a spelling nobody listed from failing open.
 * Group 1 is set on a `brew tap`; group 2 is the repository.
 */
const ORG_LINK = /(?<![\w.-])(brew\s+tap\s+)?specnaut\/([A-Za-z0-9_.-]+)/gi;

/** The repository a match names: Homebrew prefixes a tap's name with `homebrew-`. */
function repositoryOf([, tap, name]: RegExpMatchArray): string {
  const repo = name.toLowerCase().replace(/\.git$/, "");
  return tap && !repo.startsWith("homebrew-") ? `homebrew-${repo}` : repo;
}

const ROOT = new URL("../", import.meta.url);

/** Tracked files that carry links into the organisation: the landing page and the install skill. */
const MUST_READ = ["docs/site/_landing/hero.html", "docs/site/index.html", "docs/SKILL.md"];

/** Every link in `text` that names a repository off the allow-list. */
function refusedLinks(text: string): string[] {
  return [...text.matchAll(ORG_LINK)]
    .filter((match) => !PUBLIC_REPOSITORIES.has(repositoryOf(match)))
    .map(([link]) => link);
}

/** `git ls-files` with `args`, as paths relative to the repository's root. */
async function gitFiles(...args: string[]): Promise<string[]> {
  const out = await new Deno.Command("git", { args: ["ls-files", "-z", ...args], cwd: ROOT })
    .output();
  assert(out.success, `git ls-files failed: ${new TextDecoder().decode(out.stderr)}`);
  return new TextDecoder().decode(out.stdout).split("\0").filter(Boolean);
}

/**
 * Every tracked text file, images skipped. Tracked, not walked: an ignored or
 * untracked local file would otherwise fail the check on one machine and not
 * in CI. A tracked file deleted from the working tree is not there to read.
 */
async function textFiles(): Promise<string[]> {
  const deleted = new Set(await gitFiles("--deleted"));
  return (await gitFiles()).filter((path) =>
    !deleted.has(path) && !/\.(png|jpe?g|webp|ico)$/.test(path)
  );
}

Deno.test("every link into the specnaut organisation names a public repository", async () => {
  const refused: string[] = [];
  const read: string[] = [];
  let seen = 0;
  for (const path of await textFiles()) {
    read.push(path);
    const text = await Deno.readTextFile(new URL(path, ROOT));
    seen += [...text.matchAll(ORG_LINK)].length;
    refused.push(...refusedLinks(text).map((link) => `${path}: ${link}`));
  }
  // A count alone passes on one stray link; these files carry the site's own links, so a listing
  // that skips them is broken too.
  for (const path of MUST_READ) assert(read.includes(path), `${path} was not read`);
  // The site links to the CLI's repository, so a listing or a pattern that finds nothing is broken.
  assert(seen > 0, "no link into the organisation was found");
  assertEquals(refused, [], "links into repositories not on the public allow-list");
});

// Built from parts, so this file's own source names no repository off the list.
const ORG = "specnaut";
const SPELLINGS = [
  (repo: string) => `https://github.com/${ORG}/${repo}`,
  (repo: string) => `https://raw.githubusercontent.com/${ORG}/${repo}/main/README.md`,
  (repo: string) => `git clone git@github.com:${ORG}/${repo}.git`,
  (repo: string) => `curl https://api.github.com/repos/${ORG}/${repo}/releases/latest`,
  (repo: string) => `gh release list -R ${ORG}/${repo}`,
  (repo: string) => `gh issue list --repo ${ORG}/${repo}`,
  (repo: string) => `gh issue list --repo=${ORG}/${repo}`,
  // GitHub resolves an owner and a repository name in any letter case.
  (repo: string) => `https://github.com/Specnaut/${repo}`,
  (repo: string) => `https://github.com/${ORG.toUpperCase()}/${repo.toUpperCase()}`,
  (repo: string) => `gh release list -R "${ORG}/${repo}"`,
  (repo: string) => `gh issue list --repo='${ORG}/${repo}'`,
  (repo: string) => `gh api repos/${ORG}/${repo}/releases`,
  (repo: string) => `gh repo clone ${ORG}/${repo}`,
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
