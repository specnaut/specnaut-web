// The crew's email renders (scripts/crew_images.ts): PNG, because several mail clients render no
// WebP; one per robot, at a URL already-sent mails point at forever. These tests read the
// committed files, which is what the site publishes.

import { assert, assertEquals } from "@std/assert";
import { CREW } from "../scripts/crew.ts";
import {
  EMAIL_DRAWN_PX,
  EMAIL_MAX_BYTES,
  EMAIL_WIDTH,
  emailPath,
  emailUrl,
  RETIRED_NAMES,
  retiredFiles,
} from "../scripts/crew_images.ts";

const OUT = "docs/site/assets/crew";

/** The header and the chunk types of a PNG, read from its bytes. */
function readPng(bytes: Uint8Array) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  assertEquals([...bytes.subarray(0, 8)], signature, "not a PNG");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: string[] = [];
  for (let at = 8; at < bytes.length; at += 12 + view.getUint32(at)) {
    chunks.push(new TextDecoder().decode(bytes.subarray(at + 4, at + 8)));
  }
  return { width: view.getUint32(16), colourType: bytes[25], chunks };
}

Deno.test("an email render's path and URL are versionless and end in -email.png", () => {
  assertEquals(emailPath("captain"), "docs/site/assets/crew/captain-email.png");
  assertEquals(emailUrl("captain"), "https://specnaut.com/assets/crew/captain-email.png");
});

Deno.test("every robot has exactly one email render, and no render names a missing robot", async () => {
  const renders: string[] = [];
  for await (const entry of Deno.readDir(OUT)) {
    if (entry.name.endsWith("-email.png")) renders.push(`${OUT}/${entry.name}`);
  }
  const retired = Object.keys(RETIRED_NAMES).map(emailPath);
  assertEquals(renders.sort(), [...CREW.map(emailPath), ...retired].sort());
});

Deno.test("a renamed robot's old files stay published, as copies of its successor's", async () => {
  // Mails already sent embed the old email URL: the rename must not break them.
  assert(Object.keys(RETIRED_NAMES).length > 0, "no retired name to keep");
  for (const [old, successor] of Object.entries(RETIRED_NAMES)) {
    assert((CREW as readonly string[]).includes(successor), `${old} → ${successor}: no such robot`);
    assert(!(CREW as readonly string[]).includes(old), `${old} is retired and still in the crew`);
    for (const [kept, current] of retiredFiles(old, successor)) {
      assertEquals(await Deno.readFile(kept), await Deno.readFile(current), `${kept} drifted`);
    }
  }
});

Deno.test("every email render is under the mail ceiling", async () => {
  for (const name of CREW) {
    const { size } = await Deno.stat(emailPath(name));
    assert(size < EMAIL_MAX_BYTES, `${name}: ${size} bytes, ceiling ${EMAIL_MAX_BYTES}`);
  }
});

Deno.test("every email render is 2x its drawn width, with a transparent background", async () => {
  assertEquals(EMAIL_WIDTH, 2 * EMAIL_DRAWN_PX);
  for (const name of CREW) {
    const png = readPng(await Deno.readFile(emailPath(name)));
    assertEquals(png.width, EMAIL_WIDTH, name);
    const alpha = png.colourType === 6 || (png.colourType === 3 && png.chunks.includes("tRNS"));
    assert(alpha, `${name}: no transparency (colour type ${png.colourType})`);
  }
});

Deno.test("the script's header lists every stable URL, the one place a consumer reads", async () => {
  const header = (await Deno.readTextFile("scripts/crew_images.ts")).split("*/")[0];
  for (const name of [...CREW, ...Object.keys(RETIRED_NAMES)]) {
    assert(header.includes(emailUrl(name)), `${emailUrl(name)} unlisted`);
  }
  assert(header.includes("breaks"), "the header does not warn that a rename breaks sent mails");
});
