// landing.js runs only in a browser, so its tests run it against the real
// assembled landing, parsed by deno-dom, handing it the browser globals it
// reads (the clipboard, the platform, the timers, the selection, matchMedia) one
// page load at a time. Time is a fake clock the test advances, so a timer that
// should have been cancelled fires where a browser would fire it.

import { assert } from "jsr:@std/assert@^1";
import { DOMParser, type Element, type HTMLDocument } from "jsr:@b-fuze/deno-dom@^0.1.56";
import { assembledLanding } from "./_landing.ts";

export const SCRIPT = await Deno.readTextFile(new URL("../docs/site/landing.js", import.meta.url));
export const LANDING = await assembledLanding();

/** A fake clock: the timers landing.js asks for, run only when a test says so. */
function fakeTime() {
  const clock = { now: 0 };
  const timers: { run: () => void; due: number; cancelled: boolean }[] = [];
  const globals = {
    // A timer's id is its position plus one, so clearTimeout finds it.
    setTimeout: (run: () => void, ms: number) =>
      timers.push({ run, due: clock.now + ms, cancelled: false }),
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

/** The device a page loads on. A touch screen, no mouse or trackpad, unless a test says so. */
export interface Device {
  /** `navigator.platform`. */
  platform?: string;
  /** Whether `(any-pointer: fine)` matches: a mouse or a trackpad is attached. */
  finePointer?: boolean;
}

/** One page load of the landing with `clipboard` as `navigator.clipboard`, on `device`. */
export function load(clipboard: unknown, { platform = "Win32", finePointer = false }: Device = {}) {
  const document = new DOMParser().parseFromString(LANDING, "text/html") as HTMLDocument;
  const listeners = documentListeners(document);
  const time = fakeTime();
  const selected: Element[] = [];
  const warnings: unknown[][] = [];
  const media: Record<string, boolean> = {
    "(prefers-reduced-motion: reduce)": true,
    "(any-pointer: fine)": finePointer,
  };
  const globals = {
    document,
    navigator: { clipboard, platform },
    ...time.globals,
    globalThis: {
      matchMedia: (query: string) => ({ matches: media[query] ?? false }),
      getSelection: () => ({ selectAllChildren: (node: Element) => void selected.push(node) }),
    },
    console: { warn: (...args: unknown[]) => void warnings.push(args) },
  };
  new Function(...Object.keys(globals), SCRIPT)(...Object.values(globals));
  return { ...time, document, listeners, selected, warnings, media };
}

export type Page = ReturnType<typeof load>;

/**
 * Moves the clock on by `ms`, firing every timer that falls due and was not
 * cancelled, earliest first, each at its own time, as a browser would. Firing
 * them in the order they were set would run a later click's short timer after
 * an earlier click's long one.
 */
export function advance(page: Page, ms: number): void {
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
export async function clickCopy(page: Page, target: string): Promise<Element> {
  const button = page.document.querySelector(`[data-copy-target="${target}"]`);
  const label = button?.querySelector(".btn-label");
  assert(label, `the landing has no button copying #${target}`);
  for (const listener of page.listeners) listener({ target: label } as unknown as Event);
  await new Promise((settled) => setTimeout(settled, 0));
  return label;
}

/** Clicks the first install button. */
export const clickInstallCopy = (page: Page) => clickCopy(page, "install-snippet");

/** What the #copy-status live region says. */
export const status = (page: Page) => page.document.getElementById("copy-status")?.textContent;
