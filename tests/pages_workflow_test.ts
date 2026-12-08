// The Pages workflow builds and publishes the public site with a write token
// to Pages, so what it runs is pinned: a moving tag (`@v6`) or a version range
// (`v2.x`) lets a later upstream release change the deploy with no commit here.
// It is also split so the write token never meets the site's own scripts: the
// build job runs them with a read-only token, and only the deploy job, which
// runs nothing but actions/deploy-pages, may write to Pages.

import { assert, assertEquals } from "jsr:@std/assert@^1";
import { parse } from "jsr:@std/yaml@^1.0.5";

const WORKFLOW = await Deno.readTextFile(
  new URL("../.github/workflows/pages.yml", import.meta.url),
);

type Step = { uses?: string; run?: string; with?: Record<string, unknown> };
type Job = { needs?: string | string[]; permissions?: Record<string, string>; steps: Step[] };
const PARSED = parse(WORKFLOW) as {
  permissions?: Record<string, string>;
  jobs: Record<string, Job>;
};
const JOBS = PARSED.jobs;

Deno.test("every action is pinned by commit SHA, with its release tag as a comment", () => {
  const uses = [...WORKFLOW.matchAll(/^\s*(?:-\s*)?uses:\s*(.*)$/gm)].map((m) => m[1]);
  assert(uses.length > 0, "no action was read");
  const unpinned = uses.filter((use) =>
    !/^[\w.-]+\/[\w.-]+@[\da-f]{40} # v\d+\.\d+\.\d+$/.test(use)
  );
  assertEquals(unpinned, []);
});

Deno.test("Deno is set up at an exact version, not a range", () => {
  const versions = [...WORKFLOW.matchAll(/^\s*deno-version:\s*(.*)$/gm)].map((m) => m[1]);
  assert(versions.length > 0, "no deno-version was read");
  assertEquals(versions.filter((version) => !/^v\d+\.\d+\.\d+$/.test(version)), []);
});

Deno.test("the workflow grants only contents: read by default", () => {
  assertEquals(PARSED.permissions, { contents: "read" });
});

Deno.test("the build job reads contents only and uploads the Pages artifact", () => {
  assertEquals(JOBS.build.permissions, { contents: "read" });
  const uses = JOBS.build.steps.map((step) => step.uses ?? "");
  assert(uses.some((use) => use.startsWith("actions/upload-pages-artifact@")));
  assert(!uses.some((use) => use.startsWith("actions/deploy-pages@")));
});

// The browser checks drive a Chromium over the built site: they run in a job of their own, on
// the artifact build uploaded, made read-only, so they can fail the deploy but never change it.
Deno.test("the browser checks run in their own job, on the built site, read-only", () => {
  assertEquals(JOBS.browser.needs, "build");
  assertEquals(JOBS.browser.permissions, { contents: "read" });
  const steps = JOBS.browser.steps;
  assert(steps.some((step) => step.uses?.startsWith("actions/download-artifact@")));
  assert(
    steps.some((step) => /chmod -R a-w docs-dist/.test(step.run ?? "")),
    "the site stays writable",
  );
  // Its grants cannot be narrowed (playwright-core probes a /proc path Deno opens only under
  // --allow-all); the job is the boundary: it holds no deploy token, and the deploy takes the
  // build job's artifact, never anything this job wrote.
  const check = steps.map((step) => step.run ?? "").find((run) => run.includes("e2e/")) ?? "";
  assert(check.startsWith("deno test"), `no browser check runs: ${check}`);
  assert(
    !steps.some((step) => step.uses?.startsWith("actions/upload")),
    "it uploads what it wrote",
  );
  const runs = JOBS.build.steps.map((step) => step.run ?? "").join("\n");
  assert(!runs.includes("test:browser"), "the build job still runs the browser checks");
});

// A failing check must stop the deploy: `needs` is what makes it so.
Deno.test("the deploy job needs build and the browser checks, and alone holds the Pages write token", () => {
  assertEquals(JOBS.deploy.needs, ["build", "browser"]);
  assertEquals(JOBS.deploy.permissions, { pages: "write", "id-token": "write" });
  assertEquals(JOBS.deploy.steps.map((step) => step.uses?.split("@")[0]), [
    "actions/deploy-pages",
  ]);
  const writers = Object.entries(JOBS)
    .filter(([, job]) => job.permissions?.pages || job.permissions?.["id-token"])
    .map(([name]) => name);
  assertEquals(writers, ["deploy"]);
});

// A persisted token sits in .git/config for every later step to read.
Deno.test("every checkout leaves no credentials behind", () => {
  const checkouts = Object.values(JOBS).flatMap((job) =>
    job.steps.filter((step) => step.uses?.startsWith("actions/checkout@"))
  );
  assert(checkouts.length > 0, "no checkout was read");
  assertEquals(checkouts.filter((step) => step.with?.["persist-credentials"] !== false), []);
});

Deno.test("Dependabot updates the pinned actions", async () => {
  const config = parse(
    await Deno.readTextFile(new URL("../.github/dependabot.yml", import.meta.url)),
  ) as { version: number; updates: { "package-ecosystem": string; directory: string }[] };
  assertEquals(config.version, 2);
  assert(
    config.updates.some((update) =>
      update["package-ecosystem"] === "github-actions" && update.directory === "/"
    ),
  );
});
