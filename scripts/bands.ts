/**
 * The home's bands that are lists of robots with a job each, rendered from data: the four
 * phases a task flies through, and the crew of agents. The section around each is a hand-written
 * landing partial; the list is placed with `<!-- generate: flight -->` or `roster` (fragments.ts).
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

/** One agent of the crew: its robot, its name, its job in a line. */
export interface Agent {
  who: BotName;
  name: string;
  role: string;
}

/** The agents Specnaut scaffolds, as the crew section shows them. */
export const AGENTS: Agent[] = [
  { who: "developer", name: "Developer", role: "Builds the plan." },
  { who: "owner", name: "Product owner", role: "Keeps the backlog." },
  { who: "guide", name: "Guide", role: "Answers questions about the tool." },
  { who: "reviewer", name: "Code reviewer", role: "Reads every diff." },
  { who: "architect", name: "Architect", role: "Guards the structure." },
  { who: "security", name: "Security", role: "Looks for the weak spot." },
  { who: "performance", name: "Performance", role: "Watches the hot path." },
  { who: "access", name: "Accessibility", role: "Makes it usable by all." },
  { who: "dependency", name: "Dependencies", role: "Checks what you pull in." },
];

/**
 * The crew as a grid of cards. Nothing in it depends on how many agents there are: the columns
 * are set by the width alone, one, then two from 480 px, then three from `lg`, and the copy
 * around it names no count, so an agent added to or retired from the CLI changes one line here.
 */
export function rosterHtml(agents: Agent[] = AGENTS): string {
  const cards = agents.map(({ who, name, role }) =>
    `<li class="flex items-center gap-3 rounded-2xl border border-white/10 bg-space-800/70 p-3 backdrop-blur">
  ${botImg(who, 48, "h-12 w-12 shrink-0 object-contain")}
  <div class="min-w-0">
    <p class="truncate text-sm font-bold">${name}</p>
    <p class="text-xs leading-snug text-ink-muted">${role}</p>
  </div>
</li>`
  );
  return `<ul class="mt-8 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
${cards.join("\n")}
</ul>`;
}
