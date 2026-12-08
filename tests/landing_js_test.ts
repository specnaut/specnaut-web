// js/copy.js against the real assembled landing (the harness is in
// _landing_page.ts). These tests check what a visitor sees and hears after a
// copy: the button's label and the #copy-status live region, then the label
// coming back.

import { assert, assertEquals, assertMatch, assertStringIncludes } from "jsr:@std/assert@^1";
import { INSTALL_COMMAND } from "../scripts/build_values.ts";
import {
  advance,
  clickCopy,
  clickInstallCopy,
  LANDING,
  load,
  SCRIPT,
  status,
} from "./_landing_page.ts";

/** How long the live region stays empty before it takes the outcome. */
const ANNOUNCE_MS = 100;
const COPIED = { label: "Copied", status: "Copied to the clipboard.", ms: 1500 };
/** On a touch screen, the default device: no key to press, so the label says what happened. */
const FAILED = {
  label: "Copy failed — text selected",
  status: "Copy failed. The text is selected: copy it from the edit menu, or select it yourself.",
  ms: 2500,
};

const OUTCOMES = [
  { name: "a written copy", clipboard: { writeText: () => Promise.resolve() }, ...COPIED },
  { name: "a refused write", clipboard: { writeText: () => Promise.reject(new Error("denied")) } },
  { name: "a missing Clipboard API", clipboard: undefined },
  { name: "a Clipboard API without writeText", clipboard: {} },
];

for (const outcome of OUTCOMES) {
  const expected = { ...FAILED, ...outcome };
  Deno.test(`${outcome.name} shows its outcome, then gives the button its label back`, async () => {
    const page = load(outcome.clipboard);
    const label = await clickInstallCopy(page);
    advance(page, ANNOUNCE_MS);
    assertEquals([label.textContent, status(page)], [expected.label, expected.status]);
    advance(page, expected.ms - ANNOUNCE_MS - 1);
    assertEquals([label.textContent, status(page)], [expected.label, expected.status], "cut short");
    advance(page, 1);
    assertEquals([label.textContent, status(page)], ["Copy install command", ""]);
    assertEquals(page.warnings.length, "label" in outcome ? 0 : 1, "a failure went unlogged");
  });
}

Deno.test("a second click keeps its outcome up for its full duration", async () => {
  const page = load({ writeText: () => Promise.resolve() });
  const label = await clickInstallCopy(page);
  advance(page, COPIED.ms - 500);
  await clickInstallCopy(page);
  advance(page, 500);
  assertEquals([label.textContent, status(page)], [COPIED.label, COPIED.status], "cut short");
  advance(page, COPIED.ms - 500);
  assertEquals([label.textContent, status(page)], ["Copy install command", ""]);
});

Deno.test("the same outcome twice is announced twice: cleared, then set after a pause", async () => {
  const page = load({ writeText: () => Promise.resolve() });
  await clickInstallCopy(page);
  advance(page, ANNOUNCE_MS);
  await clickInstallCopy(page);
  assertEquals(status(page), "", "the region was not cleared, so no change to announce");
  advance(page, ANNOUNCE_MS - 1);
  assertEquals(status(page), "", "a pause one frame long, too short for some screen readers");
  advance(page, 1);
  assertEquals(status(page), COPIED.status);
});

Deno.test("the install and the prompt buttons each show and reset their own outcome", async () => {
  // The prompt's write is refused, so the two outcomes and their durations differ.
  const page = load({
    writeText: (text: string) => text === INSTALL_COMMAND ? Promise.resolve() : Promise.reject(),
  });
  const install = await clickInstallCopy(page);
  advance(page, 500);
  const prompt = await clickCopy(page, "agent-prompt");
  advance(page, ANNOUNCE_MS);
  assertEquals([install.textContent, prompt.textContent], [COPIED.label, FAILED.label]);
  advance(page, COPIED.ms - 500 - ANNOUNCE_MS);
  assertEquals([install.textContent, prompt.textContent], ["Copy install command", FAILED.label]);
  advance(page, 500 + FAILED.ms - COPIED.ms);
  assertEquals([install.textContent, prompt.textContent], ["Copy install command", "Copy prompt"]);
});

Deno.test("a click on another button before the announcement replaces it, unspoken", async () => {
  const page = load({
    writeText: (text: string) => text === INSTALL_COMMAND ? Promise.resolve() : Promise.reject(),
  });
  await clickInstallCopy(page);
  advance(page, ANNOUNCE_MS / 2);
  await clickCopy(page, "agent-prompt");
  advance(page, ANNOUNCE_MS / 2);
  assertEquals(status(page), "", "the install's outcome was voiced after the prompt's click");
  advance(page, ANNOUNCE_MS / 2);
  assertEquals(status(page), FAILED.status);
});

Deno.test("one button's reset leaves another button's outcome in the live region", async () => {
  const page = load({ writeText: () => Promise.resolve() });
  await clickInstallCopy(page);
  advance(page, 1000);
  const prompt = await clickCopy(page, "agent-prompt");
  advance(page, COPIED.ms - 1000);
  assertEquals([prompt.textContent, status(page)], [COPIED.label, COPIED.status], "cleared");
  advance(page, 1000);
  assertEquals([prompt.textContent, status(page)], ["Copy prompt", ""]);
});

// A mouse or a trackpad is a sign of a keyboard: an iPad with one reports MacIntel and gets Cmd+C.
for (
  const [platform, key] of [["MacIntel", "Cmd+C"], ["Win32", "Ctrl+C"], ["Linux x86_64", "Ctrl+C"]]
) {
  Deno.test(`a failed copy on ${platform} with a fine pointer names ${key}`, async () => {
    const page = load(undefined, { platform, finePointer: true });
    const label = await clickInstallCopy(page);
    advance(page, ANNOUNCE_MS);
    assertEquals(label.textContent, `Copy failed — press ${key}`);
    assertStringIncludes(status(page) ?? "", `press ${key} to copy it`);
  });
}

// The live region asks the same question as the label: a screen reader on a phone has no key to press.
Deno.test("a failed copy on a touch screen names no key, on the button or in the live region", async () => {
  const page = load(undefined, { platform: "iPhone", finePointer: false });
  const label = await clickInstallCopy(page);
  advance(page, ANNOUNCE_MS);
  assertEquals(label.textContent, "Copy failed — text selected");
  assertEquals(status(page), FAILED.status);
  assert(!/press|Cmd|Ctrl/.test(status(page) ?? ""), "the live region names a key on a phone");
});

Deno.test("a keyboard and trackpad attached after the page loaded get the shortcut", async () => {
  const page = load(undefined, { platform: "MacIntel", finePointer: false });
  page.media["(any-pointer: fine)"] = true;
  const label = await clickInstallCopy(page);
  assertEquals(label.textContent, "Copy failed — press Cmd+C");
});

Deno.test("a failed copy selects the snippet's text for the visitor", async () => {
  const failed = load(undefined);
  await clickInstallCopy(failed);
  assertEquals(failed.selected, [failed.document.getElementById("install-snippet")!]);
  const copied = load({ writeText: () => Promise.resolve() });
  await clickInstallCopy(copied);
  assertEquals(copied.selected, [], "a written copy took the visitor's selection");
});

Deno.test("the copy writes the snippet's text, not the button's", async () => {
  const written: string[] = [];
  const page = load({ writeText: (text: string) => Promise.resolve(void written.push(text)) });
  await clickInstallCopy(page);
  assertEquals(written, [INSTALL_COMMAND]);
});

Deno.test("the prompt button is described by the prompt's label", () => {
  const button = LANDING.match(/<button[^>]*data-copy-target="agent-prompt"[^>]*>/)?.[0] ?? "";
  assertStringIncludes(button, 'aria-describedby="agent-prompt-label"');
  assertStringIncludes(LANDING, 'id="agent-prompt-label"');
  // The prompt is the button's own text, so it is in the button's name; a label on it adds nothing.
  const prompt = LANDING.match(/<span[^>]*id="agent-prompt"[^>]*>/)?.[0] ?? "";
  assert(prompt, "no #agent-prompt text");
  assert(
    !prompt.includes("aria-labelledby"),
    "aria-labelledby on a span, which has no role to name",
  );
});

Deno.test("copying announces its outcome to screen readers", () => {
  assertMatch(LANDING, /<[a-z]+ [^>]*id="copy-status"[^>]*aria-live="polite"/);
  assertStringIncludes(LANDING, '<script type="module" src="/js/copy.js"></script>');
  assertStringIncludes(SCRIPT, 'getElementById("copy-status")');
});
