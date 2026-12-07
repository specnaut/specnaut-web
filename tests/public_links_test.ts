// The public-links rule (scripts/public_links.ts) over every tracked text
// file, and over the spellings a link into the organisation can take. The same
// rule runs over the built site in CI (`deno task docs:links`).

import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@^1";
import { MAX_DECODE_ROUNDS } from "../scripts/browser_decode.ts";
import {
  failures,
  isText,
  linksIn,
  orgLinks,
  refusedLinks,
  scan,
  siteFiles,
} from "../scripts/public_links.ts";
import { nestedPercent } from "./_encoding.ts";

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
  // Any character reference a browser decodes, a letter of the organisation's name included.
  (repo: string) => `<a href="https://github.com/&#115;pecnaut/${repo}">`,
  (repo: string) => `<a href="https://github.com/&#x73;pecnaut/${repo}">`,
  (repo: string) => `<a href="https://github.com/&#115pecnaut/${repo}">`,
  (repo: string) => `https://${ORG}&period;github&period;io/${repo}/`,
  // Percent-encoding nested, which a server decoding more than once reads as a slash.
  (repo: string) => `https://github.com/${ORG}%252F${repo}`,
  (repo: string) => `https://github.com/${ORG}%25252F${repo}`,
  // A tab, LF or CR inside a URL, which a browser removes before it follows the link.
  (repo: string) => `<a href="https://github.com/spec\tnaut/${repo}">`,
  (repo: string) => `<a href="https://github.com/${ORG}/\n${repo}">`,
  (repo: string) => `<a href='https://github.com/spec\rnaut/${repo}'>`,
  (repo: string) => `<a href="https://github.com/spec&Tab;naut/${repo}">`,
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
  // A tab a script string holds, raw or escaped, inside the name or after the slash.
  (repo: string) => `https://github.com/spec\tnaut/${repo}`,
  (repo: string) => `"https://github.com/spec\\tnaut/${repo}"`,
  (repo: string) => `https://github.com/${ORG}/\t${repo}`,
  (repo: string) => `"https://github.com/spec\\u0009naut/\\u0009${repo}"`,
  // More than one slash, and a script's identity escape, which leaves a slash and a letter.
  (repo: string) => `https://github.com/${ORG}//${repo}`,
  (repo: string) => `"https://github.com/${ORG}/\\${repo}"`,
  // A dot segment, which a browser resolves before it follows the link.
  (repo: string) => `https://github.com/${ORG}/specnaut-cli/../${repo}`,
  (repo: string) => `https://github.com/${ORG}/specnaut-cli/%2e%2e/${repo}`,
  (repo: string) => `https://github.com/${ORG}/./${repo}`,
  // A Pages host with its trailing dot or a port, and full stops or letters in compatibility forms.
  (repo: string) => `https://${ORG}.github.io./${repo}/`,
  (repo: string) => `https://${ORG}.github.io:443/${repo}/`,
  (repo: string) => `https://${ORG}\u3002github\uFF61io/${repo}/`,
  (repo: string) => `https://github.com/\uFF53pecnaut/${repo}`,
];

/** Text whose raw reading finds a link the browser reading joins away: a line end in a string. */
const JOINED = (repo: string) => `x = 'see the repo\n${ORG}/${repo}'`;

for (const spell of SPELLINGS) {
  Deno.test(`a repository off the list is refused in: ${spell("<repo>")}`, () => {
    assertEquals(refusedLinks(spell("not-on-the-list")).length, 1);
    assertEquals(refusedLinks(spell("specnaut-cli")), [], "a public repository was refused");
  });
}

// Decoding only adds what a browser would read: what the text refuses as written stays refused.
Deno.test("every link the raw text carries is still found once decoding is added", () => {
  for (const spell of [...SPELLINGS, JOINED]) {
    for (const repo of ["not-on-the-list", "specnaut-cli"]) {
      const text = spell(repo);
      const found = orgLinks(text).map(({ repository }) => repository);
      for (const { repository } of linksIn(text)) {
        assert(found.includes(repository), `${repository} was lost in: ${text}`);
      }
    }
  }
  assertEquals(refusedLinks(JOINED("not-on-the-list")).length, 1);
});

Deno.test("a link read the same way as written and as decoded counts once", () => {
  assertEquals(orgLinks(`https://github.com/${ORG}/specnaut-cli`).length, 1);
});

// A character that is not part of a name right after the slash: the name read is wrong, and refused.
Deno.test("a name a script or a stylesheet escapes after the slash is refused", () => {
  for (const repo of ["not-on-the-list", "specnaut-cli"]) {
    for (
      const text of [
        `url(https://github.com/${ORG}/\\70 ${repo})`,
        `"https://github.com/${ORG}/\\160${repo}"`,
        `https://github.com/${ORG}/${nestedPercent(MAX_DECODE_ROUNDS + 1, "73")}${repo}`,
      ]
    ) assertEquals(refusedLinks(text).length, 1, text);
  }
});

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
  // Where a link stands, even with no host before it: a Markdown destination, an attribute value.
  assertEquals(refusedLinks(`[notes](${ORG}/notes.md)`).length, 1);
  assertEquals(refusedLinks(`<a href="${ORG}/notes.md">notes</a>`).length, 1);
  assertEquals(refusedLinks(`<a href='${ORG}/notes.md'>notes</a>`).length, 1);
});

// What is still encoded right after the organisation hides the repository the link names.
Deno.test("a %, &, \\ or tab left after the organisation's name once decoded is refused", () => {
  for (
    const left of [
      "%sp",
      "&slash;",
      "\t",
      nestedPercent(MAX_DECODE_ROUNDS + 1, "2F"),
      nestedPercent(MAX_DECODE_ROUNDS, "5C"),
    ]
  ) {
    assertEquals(refusedLinks(`https://github.com/${ORG}${left}specnaut-cli`).length, 1, left);
  }
  const decodedInTime = nestedPercent(MAX_DECODE_ROUNDS, "2F");
  assertEquals(refusedLinks(`https://github.com/${ORG}${decodedInTime}specnaut-cli`), []);
});

// A query value equal to the organisation's name, and the organisation's page at a line end.
Deno.test("an & starting a query parameter, or a line end, after the name is not an encoding", () => {
  assertEquals(refusedLinks(`https://example.test/?utm_source=${ORG}&utm_medium=web`), []);
  assertEquals(refusedLinks(`https://example.test/?ref=${ORG}&x=1`), []);
  assertEquals(refusedLinks(`See https://github.com/${ORG}\nfor every repository.`), []);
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
