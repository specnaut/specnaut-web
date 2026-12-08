/**
 * Markup the build generates from typed data rather than writes by hand: the robots around each
 * hero, a band's big robot, the lists of robots with a job each. A landing partial places one with `<!-- generate: <name> -->` on a line of its own
 * (landing.ts); the generated pages call it directly. Tailwind reads every fragment named here
 * (tailwind.ts), so a class only a fragment spells is still compiled.
 */
import { flightHtml, rosterHtml } from "./bands.ts";
import { boardHtml } from "./board.ts";
import { bigBot, crewHtml } from "./crew.ts";
import { CHANGELOG_TIERS, DOCS_TIERS, HOME_TIERS } from "./crew_tiers.ts";

/**
 * Each fragment by name. A fragment that takes words (`<!-- generate: big-bot captain inline -->`)
 * spells all its classes literally in its own module, which Tailwind reads; only the per-robot
 * values of the arrangements need rendering for Tailwind, and those fragments take no words.
 */
export const FRAGMENTS: Record<string, (...words: string[]) => string> = {
  "big-bot": (name, mode, flip) => bigBot(name, mode, flip),
  "home-crew": () => crewHtml(HOME_TIERS),
  flight: () => flightHtml(),
  roster: () => rosterHtml(),
  board: () => boardHtml(),
  "docs-crew": () => crewHtml(DOCS_TIERS),
  "changelog-crew": () => crewHtml(CHANGELOG_TIERS),
};

/** The fragment a directive names, with its words; an unknown one throws, naming where. */
export function fragment(directive: string, where: string): string {
  const [name, ...words] = directive.split(" ");
  const render = FRAGMENTS[name];
  if (!render) throw new Error(`${where}: generates ${name}, which no fragment renders`);
  return render(...words);
}
