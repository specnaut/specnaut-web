// A release's kind, and which release is the latest: both read the versions, not the order the
// releases were published in, and neither counts a prerelease as a release that shipped.

import { assertEquals } from "@std/assert";
import { changelogHtml, kindOf, kindsOf } from "../scripts/changelog_page.ts";
import type { Release } from "../scripts/changelog.ts";

const release = (tag: string, prerelease = false): Release => ({
  tag,
  publishedAt: "2026-03-04T05:06:07Z",
  prerelease,
  body: "- a note",
});

Deno.test("a release's kind is the first part of its version that moved", () => {
  assertEquals(kindOf("v3.2.0", "v3.1.4"), "minor");
  assertEquals(kindOf("v3.1.4", "v3.1.0"), "patch");
  assertEquals(kindOf("v3.0.0", "v2.9.2"), "major");
  assertEquals(kindOf("v2.0.0-rc.1", "v1.9.0"), "major");
  assertEquals(kindOf("v1.0.0"), "major");
  assertEquals(kindOf("v1.1.0"), "minor");
  assertEquals(kindOf("v1.1.3"), "patch");
});

Deno.test("a stable release after its release candidate is still a major", () => {
  const kinds = kindsOf([release("v2.0.0"), release("v2.0.0-rc.1", true), release("v1.9.0")]);
  assertEquals(kinds, ["major", "major", "minor"]);
});

Deno.test("a backport published after a major is a patch of its own line", () => {
  const kinds = kindsOf([release("v1.9.1"), release("v2.0.0"), release("v1.9.0")]);
  assertEquals(kinds, ["patch", "major", "minor"]);
});

Deno.test("the latest is the newest release that is not a prerelease", () => {
  const html = changelogHtml([release("v2.0.0-rc.1", true), release("v1.9.0"), release("v1.8.0")]);
  const latest = html.match(/<li[^>]*id="([^"]+)"(?:(?!<\/li>)[\s\S])*?>Latest</)?.[1];
  assertEquals(latest, "v1-9-0");
  assertEquals(html.match(/>Latest</g)?.length, 1);
  assertEquals(
    html.match(/src="\/assets\/crew\/rocket-320\.webp"/g)?.length,
    1,
    "the rocket stands on one release only",
  );
  const rocketAt = html.indexOf("rocket-320.webp");
  assertEquals(
    html.lastIndexOf('id="v1-9-0"', rocketAt) > html.lastIndexOf('id="v2-0-0-rc-1"', rocketAt),
    true,
  );
});
