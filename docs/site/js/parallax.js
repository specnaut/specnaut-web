// Pointer parallax: sets --mx and --my in [-1, 1] on every [data-parallax] stage, for a fine
// pointer that accepts motion. The robots' classes read them; nearer robots move further. On a
// touch screen, or with motion off (reduced, or paused from the bar), nothing is set, and the
// robots stand where they were put.
import { moving } from "./motion.js";

/** Starts the parallax on `stages`. */
export function startParallax(stages) {
  if (!stages.length || !matchMedia("(pointer: fine)").matches) return;
  addEventListener("pointermove", (e) => {
    if (!moving()) return;
    const mx = ((e.clientX / innerWidth) * 2 - 1).toFixed(3);
    const my = ((e.clientY / innerHeight) * 2 - 1).toFixed(3);
    for (const stage of stages) {
      stage.style.setProperty("--mx", mx);
      stage.style.setProperty("--my", my);
    }
  }, { passive: true });
}
