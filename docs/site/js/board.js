// The board, alive: one move per beat for as long as it is on screen (board_model.js decides
// the move). A card that changes place glides from where it was, measured before and after,
// with the Web Animations API; a new one drops in. With motion off (reduced, or paused from the
// bar) no beat runs, and the board stands where it was; `data-running` says which.
import { CARD, cardInner, COLUMNS, countOf, initialState, shown, step } from "./board_model.js";
import { moving, onMotionChange } from "./motion.js";

const BEAT = 1500;
const EASE = "cubic-bezier(.3,.7,.2,1)";

/** Restarts a one-shot animation class on `el`. */
function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Every card's layout position, keyed by id: offsets, so a card still gliding reads home. */
const positions = (board) =>
  new Map([...board.querySelectorAll("[data-card]")].map((el) => [
    el.dataset.card,
    { x: el.offsetLeft, y: el.offsetTop },
  ]));

function glide(el, was, at) {
  const [dx, dy] = [was.x - at.x, was.y - at.y];
  if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return;
  const crossed = Math.abs(dx) > 1;
  el.classList.add(crossed ? "z-[5]" : "z-[1]");
  const frames = crossed
    ? [
      { transform: `translate(${dx}px, ${dy}px)` },
      {
        transform: `translate(${dx / 2}px, ${dy / 2 - 14}px) rotate(3deg) scale(1.04)`,
        boxShadow: "0 18px 40px rgba(91,106,240,0.45)",
      },
      { transform: "none" },
    ]
    : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }];
  el.animate(frames, { duration: crossed ? 720 : 420, easing: EASE }).onfinish = () =>
    el.classList.remove("z-[5]", "z-[1]");
}

const drop = (el) =>
  el.animate([{ opacity: 0, transform: "translateY(-10px) scale(0.94)" }, { opacity: 1 }], {
    duration: 420,
    easing: EASE,
  });

/** Puts every card of `s` in its column, reusing each card's element so it can glide. */
function render(board, s, holders) {
  const before = positions(board);
  const old = new Map(
    [...board.querySelectorAll("[data-card]")].map((el) => [el.dataset.card, el]),
  );
  COLUMNS.forEach((_, col) => {
    const column = board.querySelector(`[data-col="${col}"]`);
    column.querySelector("[data-count]").textContent = String(countOf(s, col));
    column.querySelector("ul").replaceChildren(
      ...shown(s, col).map((t) => {
        const el = old.get(String(t.id)) ?? Object.assign(document.createElement("li"), {
          className: CARD,
        });
        el.dataset.card = String(t.id);
        el.innerHTML = cardInner(t, col, holders[col]);
        return el;
      }),
    );
  });
  for (const [id, at] of positions(board)) {
    const el = board.querySelector(`[data-card="${id}"]`);
    el.getAnimations().forEach((a) => a.cancel());
    before.has(id) ? glide(el, before.get(id), at) : drop(el);
  }
}

/** Shows which column just moved: the onlooker slides above it and nods, its dot pings. */
function point(board, s) {
  const onlooker = board.querySelector("[data-onlooker]");
  onlooker.dataset.focus = String(s.focus);
  replay(onlooker.querySelector("[data-peek]"), "peek");
  replay(board.querySelector(`[data-col="${s.focus}"] [data-dot]`), "ping-once");
}

/** Plays `board` while a quarter of it is on screen. */
export function startBoard(board) {
  const holders = COLUMNS.map((_, col) =>
    board.querySelector(`template[data-holder="${col}"]`).innerHTML
  );
  let state = initialState();
  let timer = 0;
  let seen = false;
  const beat = () => {
    state = step(state);
    render(board, state, holders);
    point(board, state);
  };
  const run = () => {
    clearInterval(timer);
    const on = seen && moving();
    board.dataset.running = String(on);
    if (on) timer = setInterval(beat, BEAT);
  };
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    run();
  }, { threshold: 0.25 }).observe(board);
  onMotionChange(run);
}

const board = document.querySelector("[data-board]");
if (board) startBoard(board);
