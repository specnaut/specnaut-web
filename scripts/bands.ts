/**
 * The home's bands that are lists of robots with a job each, rendered from data: the four
 * phases a task flies through. The section around them is a hand-written landing partial;
 * the list is placed with `<!-- generate: flight -->` (fragments.ts).
 */
import { botImg, type BotName, driftClasses } from "./crew.ts";

interface Phase {
  step: string;
  who: BotName;
  title: string;
  text: string;
}

const FLIGHT: Phase[] = [
  {
    step: "plan",
    who: "planner",
    title: "Plan",
    text:
      "You describe the task. Specnaut writes the spec and asks only what it cannot decide for you.",
  },
  {
    step: "implement",
    who: "developer",
    title: "Implement",
    text: "The developer agent builds the plan, test first, on its own branch.",
  },
  {
    step: "review",
    who: "reviewer",
    title: "Review",
    text: "Reviewers read the diff: quality, security, and whatever else the change calls for.",
  },
  {
    step: "merge",
    who: "rocket",
    title: "Merge",
    text: "Green and reviewed, it lands. You read a short report of what went out.",
  },
];

/** One phase's card: its robot standing on the card's top edge, then the command and its job. */
function phaseHtml(phase: Phase, i: number): string {
  const drift = driftClasses({ dur: 6 + i, delay: i * -1.5, travel: 6, tilt: 3 });
  const figure = botImg(
    phase.who,
    112,
    `${drift} absolute -top-12 left-4 h-28 w-28 object-contain ` +
      "drop-shadow-[0_14px_24px_rgba(91,106,240,0.35)]",
  );
  return `<li class="relative rounded-2xl border border-white/10 bg-space-800/70 p-5 pt-16 backdrop-blur">
  ${figure}
  <span class="absolute right-4 top-4 font-mono text-xs text-ink-muted">0${i + 1}</span>
  <p class="font-mono text-sm text-peach">/task ${phase.step}</p>
  <h3 class="mt-1 font-display text-2xl font-extrabold">${phase.title}</h3>
  <p class="mt-2 text-[15px] leading-relaxed text-ink-muted">${phase.text}</p>
</li>`;
}

/** The four phases, in a grid that stacks on a phone and lines up four abreast from `lg`. */
export function flightHtml(): string {
  return `<ol class="mt-16 grid gap-x-5 gap-y-16 sm:grid-cols-2 lg:grid-cols-4">
${FLIGHT.map(phaseHtml).join("\n")}
</ol>`;
}
