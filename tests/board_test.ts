// The live board's model (docs/site/js/board_model.js) is pure, so its rules
// are checked here over many beats, and the build's pre-render is read.

import { assert, assertEquals } from "@std/assert";
import {
  COLUMNS,
  countOf,
  inColumn,
  initialState,
  shown,
  step,
} from "../docs/site/js/board_model.js";
import { boardHtml } from "../scripts/board.ts";

type State = ReturnType<typeof initialState>;

/** The states of the first `n` beats. */
function play(n: number): State[] {
  const states = [initialState()];
  for (let i = 0; i < n; i++) states.push(step(states[states.length - 1]));
  return states;
}

Deno.test("no column ever holds more than its cap, so the board never grows", () => {
  for (const s of play(400)) {
    COLUMNS.forEach((column, col) => {
      assert(inColumn(s, col).length <= column.cap, `${column.name} over its cap at ${s.beat}`);
    });
  }
});

Deno.test("each beat moves one card one column on, or deals one card into Backlog", () => {
  const states = play(200);
  for (let i = 1; i < states.length; i++) {
    const [was, now] = [states[i - 1], states[i]];
    const moved = now.tasks.filter((t) => {
      const before = was.tasks.find((w) => w.id === t.id);
      return before && before.col !== t.col;
    });
    const dealt = now.tasks.filter((t) => !was.tasks.some((w) => w.id === t.id));
    assertEquals(moved.length + dealt.length, 1, `beat ${now.beat}`);
    for (const t of moved) assertEquals(t.col, was.tasks.find((w) => w.id === t.id)!.col + 1);
    for (const t of dealt) assertEquals(t.col, 0);
  }
});

Deno.test("Done counts every card that lands and shows only its newest three", () => {
  const states = play(300);
  const last = states[states.length - 1];
  assert(last.done > initialState().done + 20, "few cards reached Done");
  for (let i = 1; i < states.length; i++) {
    const landed = states[i].done - states[i - 1].done;
    assert(landed === 0 || landed === 1, `Done jumped by ${landed}`);
  }
  const done = shown(last, 3);
  assertEquals(done.length, 3);
  assert(done[0].at >= done[1].at && done[1].at >= done[2].at, "Done is not newest first");
  assertEquals(countOf(last, 3), last.done);
});

Deno.test("step never changes the state it is given", () => {
  const s = initialState();
  const copy = structuredClone(s);
  step(s);
  assertEquals(s, copy);
});

Deno.test("the build pre-renders the first state: four columns, its cards, no inline style", () => {
  const html = boardHtml();
  assertEquals((html.match(/data-col="/g) ?? []).length, 4);
  assertEquals((html.match(/data-card="/g) ?? []).length, initialState().tasks.length);
  assert(html.includes('data-count class="ml-auto tabular-nums">13<'), "Done's count");
  assert(!html.includes("style="), "an inline style");
  assertEquals((html.match(/<template data-holder="/g) ?? []).length, 4);
});

// The picture is aria-hidden; a scroller Chrome made focusable would put a Tab stop on nothing a
// screen reader can name. It leaves the tab order, and a phone can still swipe it (`inert`
// would block the swipe too).
Deno.test("the board's scroller takes no keyboard focus, and stays swipeable", () => {
  const scroller = boardHtml().match(/<div[^>]*overflow-x-auto[^>]*>/)?.[0] ?? "";
  assert(scroller.includes('tabindex="-1"'), scroller);
  assert(!/\sinert[\s>]/.test(scroller), scroller);
});
