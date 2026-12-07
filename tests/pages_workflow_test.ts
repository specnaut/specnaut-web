// The Pages workflow builds and publishes the public site with a write token
// to Pages, so what it runs is pinned: a moving tag (`@v6`) or a version range
// (`v2.x`) lets a later upstream release change the deploy with no commit here.

import { assert, assertEquals } from "jsr:@std/assert@^1";

const WORKFLOW = await Deno.readTextFile(
  new URL("../.github/workflows/pages.yml", import.meta.url),
);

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
