// The live board's model, pure: its columns, the fictional tasks it deals, its first state, one
// beat's move, and a card's markup. The build pre-renders the first state with it
// (scripts/board.ts), so the board stands, complete, with no script or under reduced motion;
// js/board.js plays it in the browser. One module for both, so the two can never disagree.

/** The columns, who holds a card while it sits in each, and how many cards each may hold. */
export const COLUMNS = [
  { name: "Backlog", tone: "bg-white/30", who: "owner", cap: 3 },
  { name: "In progress", tone: "bg-indigo-brand", who: "developer", cap: 2 },
  { name: "Review", tone: "bg-peach", who: "reviewer", cap: 2 },
  { name: "Done", tone: "bg-teal-brand", who: null, cap: 3 },
];

/** Fictional tasks, dealt in a loop. Titles stay short: a card is one line tall. */
const POOL = [
  ["Export invoices as CSV", "feature"],
  ["Rate-limit the public API", "security"],
  ["Dark theme for the editor", "feature"],
  ["Faster first paint", "perf"],
  ["Keyboard path at checkout", "a11y"],
  ["Upgrade the payment client", "chore"],
  ["Retry failed webhooks", "fix"],
  ["Search across projects", "feature"],
  ["Rotate the signing keys", "security"],
  ["Trim the image bundle", "perf"],
  ["Label every form field", "a11y"],
  ["Paginate the audit log", "feature"],
];

/** What the Done count reads before the first card lands in it. */
const DONE_BEFORE = 12;

const DONE = 3;

/** The next task off the pool, filed in `col`: the task and the state's new deal counter. */
function deal(next, col, at = next) {
  const [title, tag] = POOL[next % POOL.length];
  return { id: next, title, tag, col, at };
}

/** The board as it first stands: one card done, two in review, one in progress, two filed. */
export function initialState() {
  const cols = [3, 2, 2, 1, 0, 0];
  return {
    tasks: cols.map((col, i) => deal(i, col)),
    next: cols.length,
    done: DONE_BEFORE + 1,
    focus: 0,
    beat: 0,
  };
}

/** The cards in `col`, oldest first: the order a column hands them on. */
export const inColumn = (s, col) =>
  s.tasks.filter((t) => t.col === col).sort((x, y) => x.at - y.at);

/** `s` with the oldest card of `from` moved on to the next column. */
function move(s, from, stamp) {
  const card = inColumn(s, from)[0];
  return {
    ...s,
    focus: from + 1,
    done: s.done + (from === DONE - 1 ? 1 : 0),
    tasks: s.tasks.map((t) => (t === card ? { ...t, col: from + 1, at: stamp } : t)),
  };
}

/** Done keeps its newest cards only; its count remembers the rest. */
function trimDone(s) {
  const done = s.tasks.filter((t) => t.col === DONE).sort((x, y) => y.at - x.at)
    .slice(0, COLUMNS[DONE].cap);
  return { ...s, tasks: s.tasks.filter((t) => t.col !== DONE || done.includes(t)) };
}

/**
 * One beat: one move, turn by turn: finish, review, start, file. A turn that cannot play (its
 * column empty, or the next one full) passes to the next. Every column has a cap, so the board
 * never grows. Pure: the state in is never changed.
 */
export function step(s) {
  const stamp = s.beat + 1000;
  const has = (col) => inColumn(s, col).length;
  const room = (col) => has(col) < COLUMNS[col].cap;
  const turns = [
    () => has(2) > 0 && move(s, 2, stamp),
    () => has(1) > 0 && room(2) && move(s, 1, stamp),
    () => has(0) > 0 && room(1) && move(s, 0, stamp),
    () =>
      room(0) && { ...s, focus: 0, next: s.next + 1, tasks: [...s.tasks, deal(s.next, 0, stamp)] },
  ];
  for (let i = 0; i < turns.length; i++) {
    const out = turns[(s.beat + i) % turns.length]();
    if (out) return trimDone({ ...out, beat: s.beat + 1 });
  }
  return { ...s, beat: s.beat + 1 };
}

/** A column's cards in the order shown: oldest first, Done newest first. */
export function shown(s, col) {
  const cards = inColumn(s, col);
  return col === DONE ? cards.reverse() : cards;
}

/** What a column's header counts: its cards, and for Done every card that ever landed. */
export const countOf = (s, col) => (col === DONE ? s.done : inColumn(s, col).length);

/** A card's content in `col`. `holder` is the column's robot figure, or the done check. */
export function cardInner(task, col, holder) {
  const title = col === DONE ? " text-ink/60" : "";
  const working = col > 0 && col < DONE
    ? '<span class="h-1.5 w-1.5 rounded-full bg-cyan-eye motion-safe:animate-pulse"></span>'
    : "";
  return `<p class="truncate text-sm font-semibold leading-snug${title}">${task.title}</p>` +
    `<div class="mt-2 flex h-7 items-center justify-between">` +
    `<span class="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">${task.tag}</span>` +
    `<span class="flex items-center gap-1.5">${working}${holder}</span></div>`;
}

/** The classes of a card's own box. */
export const CARD = "relative rounded-xl border border-white/10 bg-space-800 p-3";
