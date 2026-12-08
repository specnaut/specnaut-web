// The public-links rule (scripts/public_links.ts) over every tracked text
// file, and over the forms a link into the organisation takes that are not a
// spelling of its address: Homebrew, a sentence's full stop, local paths,
// Markdown files, the CLI's branch glob. Every spelling of the address is in
// public_links_spellings_test.ts. The same rule runs over the built site in CI
// (`deno task docs:links`).

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1";
import { failures, isText, refusedLinks, scan, siteFiles } from "../scripts/public_links.ts";

const ROOT = new URL("../", import.meta.url);

/**
 * Tracked files that carry the site's own links into the organisation: the landing page and the
 * docs. Each must yield a match, so a pattern that misses the site's own spelling fails.
 */
const MUST_READ = ["docs/site/_landing/hero.html", "docs/site/_shared/nav.html", "docs/llms.md"];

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
  assert(files.includes("docs/site/js/copy.js"), "a script was not listed");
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

// The CLI parks unpushed commits on a local branch it names `<ORG>/unpushed-<…>`; its release
// notes name that namespace as a glob.
Deno.test("the CLI's unpushed-branch glob named in prose is not a repository", () => {
  const glob = `${ORG}/unpushed-*`;
  assertEquals(refusedLinks(`when the branch it names is not a \`${glob}\` one, land it`), []);
  assertEquals(refusedLinks(`when the branch it names is not a <code>${glob}</code> one`), []);
  assertEquals(refusedLinks(`when the branch it names is not a ${glob} one`), []);
});

Deno.test("the unpushed-branch exemption is closed: a link or another name is refused", () => {
  for (
    const link of [
      `github.com/${ORG}/unpushed-x`,
      `[x](${ORG}/unpushed-x)`,
      `<a href="${ORG}/unpushed-x">x</a>`,
      `gh repo clone ${ORG}/unpushed-x`,
      `when the branch is not a \`${ORG}/unpushed-x\` one`,
      // The glob where a link stands, and a glob the list does not name.
      `https://github.com/${ORG}/unpushed-*`,
      `[x](${ORG}/unpushed-*)`,
      `<a href="${ORG}/unpushed-*">x</a>`,
      `not a \`${ORG}/parked-*\` one`,
      // The listed name with no glob after it, or spelled otherwise than the list.
      `not a \`${ORG}/unpushed-\` one`,
      `not a \`${ORG}/unpushed-<id>\` one`,
      `not a \`${ORG.toUpperCase()}/unpushed-*\` one`,
      `not a \`${ORG}//unpushed-*\` one`,
    ]
  ) {
    assertEquals(refusedLinks(link).length, 1, `not refused: ${link}`);
  }
});

Deno.test("a repository name ending in .md is refused where it is a link", () => {
  assertEquals(refusedLinks(`https://github.com/${ORG}/notes.md`).length, 1);
  assertEquals(refusedLinks(`git@github.com:${ORG}/notes.md`).length, 1);
  assertEquals(refusedLinks(`[notes](/${ORG}/notes.md)`).length, 1);
  // Where a link stands, even with no host before it: a Markdown destination, an attribute value.
  assertEquals(refusedLinks(`[notes](${ORG}/notes.md)`).length, 1);
  assertEquals(refusedLinks(`<a href="${ORG}/notes.md">notes</a>`).length, 1);
  assertEquals(refusedLinks(`<a href='${ORG}/notes.md'>notes</a>`).length, 1);
});

// The exemption list is closed, so a new local path form fails: the failure says what to extend.
Deno.test("a new local path form fails, naming the form and the list to extend", async () => {
  const text = `Read templates/core/${ORG}/phases/merge.md first.`;
  const [failure] = failures(await scan(["changelog/index.html"], () => Promise.resolve(text)));
  assertStringIncludes(failure, `\`core/${ORG}/\` reads like a local path`);
  assertStringIncludes(failure, "add `core` to LOCAL_PARENT in scripts/public_links.ts");
  for (
    const link of [
      `github.com/${ORG}/x`,
      `[x](../${ORG}/x)`,
      `[x](/${ORG}/x)`,
      `a.example/b/${ORG}/x`,
      `gh api repos/${ORG}/x`,
      `gh/${ORG}/x`,
      `orgs/${ORG}/x`,
      `users/${ORG}/x`,
    ]
  ) {
    assert(!refusedLinks(link)[0].includes("LOCAL_PARENT"), `a link read as a local path: ${link}`);
  }
});
