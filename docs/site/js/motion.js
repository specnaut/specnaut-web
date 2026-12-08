// Whether the page may move. The visitor's system can ask for less motion, and the bar's
// "Pause motion" button stops it on request (WCAG 2.2.2: the board, the sky and the robots'
// drift run for as long as the page is open). The choice is kept across visits. Paused, <html>
// carries `motion-paused`, which the stylesheet treats as it treats reduced motion; each
// script that drives motion asks `moving()` and listens for "motionchange" on the document.

const KEY = "specnaut-motion";
const PAUSED = "motion-paused";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;

/** Whether anything may animate now. */
export function moving() {
  return !reduced.matches && !root.classList.contains(PAUSED);
}

/** Calls `listener` whenever motion is paused or resumed, by the button or by the system. */
export function onMotionChange(listener) {
  document.addEventListener("motionchange", listener);
  reduced.addEventListener("change", listener);
}

/** A remembered choice that cannot be read or kept (storage blocked) is a session-only one. */
function remember(paused) {
  try {
    if (paused) localStorage.setItem(KEY, "paused");
    else localStorage.removeItem(KEY);
  } catch (err) {
    console.warn("the motion choice cannot be kept past this page", err);
  }
}

function recalled() {
  try {
    return localStorage.getItem(KEY) === "paused";
  } catch (err) {
    console.warn("the motion choice cannot be read", err);
    return false;
  }
}

/** Pauses or resumes motion, and remembers it. */
export function setPaused(paused) {
  root.classList.toggle(PAUSED, paused);
  remember(paused);
  document.dispatchEvent(new Event("motionchange"));
}

/** Shows `button` and makes it the page's pause switch: pressed while motion is paused. */
export function startMotionToggle(button) {
  const sync = () => button.setAttribute("aria-pressed", String(root.classList.contains(PAUSED)));
  button.hidden = false;
  sync();
  button.addEventListener("click", () => {
    setPaused(!root.classList.contains(PAUSED));
    sync();
  });
}

root.classList.toggle(PAUSED, recalled());
