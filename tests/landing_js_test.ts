// landing.js runs only in a browser, so these tests run it against the real
// assembled landing, parsed by deno-dom, handing it the browser globals it
// reads (the clipboard, the platform, the timers, the selection, matchMedia) one
// page load at a time. They check what a visitor sees and hears after a copy:
// the button's label and the #copy-status live region, then the label coming
// back. Time is a fake clock the test advances, so a timer that should have
// been cancelled fires where a browser would fire it.

import { assert, assertEquals, assertMatch, assertStringIncludes } from "jsr:@std/assert@^1";
import { DOMParser, type Element, type HTMLDocument } from "jsr:@b-fuze/deno-dom@^0.1.56";
import { buildValues, INSTALL_COMMAND } from "../scripts/build_values.ts";
import { copyLandingSite } from "../scripts/landing.ts";
import { captureSink } from "./_capture_sink.ts";

const SCRIPT = await Deno.readTextFile(new URL("../docs/site/landing.js", import.meta.url));
const LANDING = await assembledLanding();

async function assembledLanding(): Promise<string> {
  const sink = captureSink();
  await copyLandingSite("docs/site", "out", buildValues("9.8.7", "https://app.example.test"), sink);
  return sink.texts.get("out/index.html") ?? "";
}

/** A fake clock: the timers landing.js asks for, run only when a test says so. */
function fakeTime() {
  const clock = { now: 0 };
  const timers: { run: () => void; ms: number; due: number; cancelled: boolean }[] = [];
  const globals = {
    // A timer's id is its position plus one, so clearTimeout finds it.
    setTimeout: (run: () => void, ms: number) =>
      timers.push({ run, ms, due: clock.now + ms, cancelled: false }),
    clearTimeout: (id: number) => void (timers[id - 1] && (timers[id - 1].cancelled = true)),
    setInterval: () => 0,
  };
  return { clock, timers, globals };
}

/**
 * The listeners added to `document`. deno-dom does not bubble events, so a
 * click reaches the delegated handler as the browser delivers it: on the
 * document, the clicked element its target.
 */
function documentListeners(document: HTMLDocument): EventListener[] {
  const listeners: EventListener[] = [];
  document.addEventListener = (_type: string, fn: EventListenerOrEventListenerObject | null) =>
    void listeners.push(fn as EventListener);
  return listeners;
}

/** One page load of the landing with `clipboard` as `navigator.clipboard`, on `platform`. */
function load(clipboard: unknown, platform = "Win32") {
  const document = new DOMParser().parseFromString(LANDING, "text/html") as HTMLDocument;
  const listeners = documentListeners(document);
  const time = fakeTime();
  const selected: Element[] = [];
  const warnings: unknown[][] = [];
  const globals = {
    document,
    navigator: { clipboard, platform },
    ...time.globals,
    globalThis: {
      matchMedia: () => ({ matches: true }),
      getSelection: () => ({ selectAllChildren: (node: Element) => void selected.push(node) }),
    },
    console: { warn: (...args: unknown[]) => void warnings.push(args) },
  };
  new Function(...Object.keys(globals), SCRIPT)(...Object.values(globals));
  return { ...time, document, listeners, selected, warnings };
}

type Page = ReturnType<typeof load>;

/**
 * Moves the clock on by `ms`, firing every timer that falls due and was not
 * cancelled, earliest first, each at its own time, as a browser would. Firing
 * them in the order they were set would run a later click's short timer after
 * an earlier click's long one.
 */
function advance(page: Page, ms: number): void {
  const end = page.clock.now + ms;
  for (;;) {
    const due = page.timers.filter((t) => !t.cancelled && t.due <= end);
    if (due.length === 0) break;
    const next = due.reduce((a, b) => b.due < a.due ? b : a);
    page.clock.now = next.due;
    next.cancelled = true;
    next.run();
  }
  page.clock.now = end;
}

/** Clicks the label of the button that copies `#target` and lets the copy's promise settle. */
async function clickCopy(page: Page, target: string): Promise<Element> {
  const button = page.document.querySelector(`[data-copy-target="${target}"]`);
  const label = button?.querySelector(".btn-label");
  assert(label, `the landing has no button copying #${target}`);
  for (const listener of page.listeners) listener({ target: label } as unknown as Event);
  await new Promise((settled) => setTimeout(settled, 0));
  return label;
}

/** Clicks the first install button. */
const clickInstallCopy = (page: Page) => clickCopy(page, "install-snippet");

const status = (page: Page) => page.document.getElementById("copy-status")?.textContent;

/** How long the live region stays empty before it takes the outcome. */
const ANNOUNCE_MS = 100;
const COPIED = { label: "Copied", status: "Copied to the clipboard.", ms: 1500 };
const FAILED = {
  label: "Copy failed — press Ctrl+C",
  status: "Copy failed. The text is selected: press Ctrl+C to copy it, or select it yourself.",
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
    assertEquals(page.timers.map((t) => t.ms), [ANNOUNCE_MS, expected.ms]);
    advance(page, expected.ms - ANNOUNCE_MS);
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

for (
  const [platform, key] of [["MacIntel", "Cmd+C"], ["Win32", "Ctrl+C"], ["Linux x86_64", "Ctrl+C"]]
) {
  Deno.test(`a failed copy on ${platform} names ${key}`, async () => {
    const page = load(undefined, platform);
    const label = await clickInstallCopy(page);
    advance(page, ANNOUNCE_MS);
    assertEquals(label.textContent, `Copy failed — press ${key}`);
    assertStringIncludes(status(page) ?? "", `press ${key} to copy it`);
  });
}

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
  const pre = LANDING.match(/<pre[^>]*id="agent-prompt"[^>]*>/)?.[0] ?? "";
  assert(pre, "no #agent-prompt block");
  assert(!pre.includes("aria-labelledby"), "aria-labelledby on a <pre>, which has no role to name");
});

Deno.test("copying announces its outcome to screen readers", () => {
  assertMatch(LANDING, /<[a-z]+ [^>]*id="copy-status"[^>]*aria-live="polite"/);
  assertStringIncludes(LANDING, '<script src="/landing.js" defer>');
  assertStringIncludes(SCRIPT, 'getElementById("copy-status")');
});
