# specnaut-web

The marketing website and documentation for **Specnaut** — published to
[specnaut.com](https://specnaut.com) via GitHub Pages.

This content was extracted from the CLI repo
([`specnaut/specnaut-cli`](https://github.com/specnaut/specnaut-cli)) so the CLI stays a focused OSS
tool and the site gets its own deploy cadence and ownership. The CLI source itself is **not** here —
only the public site and docs.

## Layout

```
design/                          # the approved mockups, logo and robot crew (the target)
└── mockups/tw.js                # the Tailwind theme: the site's only styling source
docs/
├── llms.md                      # main documentation (rendered to /docs/, raw at /llms.txt)
├── SKILL.md                     # the install skill an agent follows, served at /SKILL.md
├── site/                        # the static site
│   ├── index.html               # the home's shell; the build fills in its sections
│   ├── _landing/                # one partial per home band, never published
│   ├── _shared/                 # head, sky, bar, footer: read by the home and every page
│   ├── js/                      # plain ES modules: sky, bar, parallax, copy, board, docs
│   └── assets/                  # og-card, logo, the crew as WebP and as email PNG
├── ops/hosting.md               # how specnaut.com is served + crawler access
└── project-credentials.md        # where `specnaut project login` keeps its tokens
scripts/build-docs.ts            # the static-site builder (Deno + @deno/gfm)
scripts/tailwind.ts              # compiles docs-dist/site.css from tw.js (theme.ts loads it)
scripts/crew.ts, crew_tiers.ts   # the robots as markup, and where they float per width tier
scripts/bands.ts, board.ts       # the home's lists and the live board, rendered from data
scripts/fragments.ts             # every fragment a partial places with <!-- generate: … -->
scripts/page_template.ts         # the shell of /docs/ and /changelog/
scripts/docs_page.ts             # the docs' frame: contents, article, "On this page"
scripts/changelog_page.ts        # the changelog's timeline
scripts/prose.ts                 # how rendered Markdown looks, on its trusted wrapper
scripts/build_values.ts          # every __SPECNAUT_…__ placeholder, incl. the one install command
scripts/landing.ts               # mirrors docs/site/, assembles its partials, fills its placeholders
scripts/releases.ts              # every read of the CLI's GitHub Releases
scripts/changelog.ts             # /changelog.md, "Recent releases", the release-body sanitizing
scripts/public_links.ts          # the public-links rule, run on the source and the built site
scripts/browser_decode.ts        # decodes text as a browser reads a URL, before that rule matches
scripts/crew_images.ts           # the crew's WebP and email PNG; lists the email URLs mails rely on
e2e/                             # the browser checks (`deno task test:browser`)
.github/workflows/pages.yml      # build + check + deploy to GitHub Pages
```

## Build locally

```bash
deno task docs:build      # → docs-dist/ (the published artifact): the pages, then site.css
deno task test            # unit tests
deno task test:browser    # the built site in Chromium; CHROME_PATH names the browser, never downloaded
```

The build renders `docs/llms.md` to HTML, publishes `docs/SKILL.md` (the install skill the landing's
"Copy prompt" names, stamped with the CLI version), mirrors `docs/site/` (its HTML assembled from
partials and generated fragments), compiles `site.css`, emits the `CNAME` for the custom domain,
writes `version.json`, and renders the Changelog (`/changelog/` and its Markdown twin
`/changelog.md`) from every published CLI release. The displayed Specnaut version is resolved from
the **latest `specnaut/specnaut-cli` release** at build time (the daily Pages workflow keeps it
current); a local build falls back to this repo's `deno.json` version when offline, and its
Changelog says the release history is unavailable. In CI an unusable API answer fails the build
instead, so the previous deploy stays online.

## Deploy

`.github/workflows/pages.yml` runs `deno task docs:build` and publishes `docs-dist/` to GitHub Pages
on every push to `main`, on manual dispatch, and on a daily schedule (so a new CLI release is
reflected without a push here). Before publishing, `deno task docs:links` runs the public-links rule
over `docs-dist/`: a link into a repository of the organisation that is not on its public allow-list
fails the deploy. The checks and the build run in a `build` job that holds a read-only token; a
separate `deploy` job, which needs `build`, alone holds the Pages write token and runs nothing but
`actions/deploy-pages`. Dependabot proposes updates to the SHA-pinned actions. The custom domain
`specnaut.com` is served from the `CNAME` file the build emits into the artifact.

## Design system

The site is styled by Tailwind only, from the theme in
[`design/mockups/tw.js`](design/mockups/tw.js); there is no hand-written stylesheet. How the build
is wired to the shared design system, how the rule is enforced, and every deviation from the mockups
are in [`DESIGN.md`](DESIGN.md).

## The install command and the install skill

The `curl … install.sh | bash` line is written once, in `scripts/build_values.ts`; the landing,
`llms.md` and `SKILL.md` carry a placeholder the build fills. `docs/SKILL.md` is run by third-party
agents on users' machines, so review a change to it like code, and audit it whenever a CLI flag it
names changes: `tests/install_skill_test.ts` lists those flags.
