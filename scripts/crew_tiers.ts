/**
 * Where the robots float around each hero, one arrangement per width tier: the narrower the
 * stage, the fewer are out, and each tier is placed for its own room, never a wider tier's
 * layout with pieces hidden. x and y are % of the stage, size is px, depth drives the parallax.
 * No two neighbours share a colour; below `lg` the copy spans the stage, so the robots keep to
 * the bands above and below it and peek in from the edges. Copied from the approved mockups
 * (design/mockups/shared.jsx, changelog.html, docs.html), with five home spots nudged by 1 to 3%
 * where the browser checks found a figure grazing the real copy, which is wider than the
 * mockup's (its version number has one more digit).
 */
import { bot, type Tier } from "./crew.ts";

/** The home's first screen: three on a phone, then four, six, eight, ten (DESIGN.md, rule 5). */
export const HOME_TIERS: Tier[] = [
  {
    show: "sm:hidden",
    spots: [
      bot("captain", 11, 12, 76, 0.4, true),
      bot("developer", 99, 32, 84, 0.6, true),
      bot("mechanic", 95, 95, 56, 0.3),
    ],
  },
  {
    show: "hidden sm:block md:hidden",
    spots: [
      bot("captain", 10, 12, 96, 0.5, true),
      bot("developer", 99, 27, 110, 0.7, true),
      bot("mechanic", 93, 86, 100, 0.5),
      bot("dependency", 7, 84, 88, 0.4),
    ],
  },
  {
    show: "hidden md:block lg:hidden",
    spots: [
      bot("captain", 11, 15, 116, 0.6, true),
      bot("mechanic", 89, 16, 120, 0.6),
      bot("developer", 9, 86, 132, 0.8),
      bot("security", 91, 85, 136, 0.9, true),
      bot("tester", 1, 50, 84, 0.35),
      bot("rocket", 99, 52, 88, 0.35, true),
    ],
  },
  {
    show: "hidden lg:block xl:hidden",
    spots: [
      bot("developer", 8, 60, 160, 1.0),
      bot("security", 92, 61, 168, 1.1, true),
      bot("captain", 15, 22, 112, 0.6, true),
      bot("mechanic", 85, 21, 118, 0.6),
      bot("rocket", 70, 95, 80, 0.4, true),
      bot("dependency", 56, 95, 72, 0.35),
      bot("tester", 4, 34, 72, 0.25),
      bot("classic-01", 96, 36, 72, 0.25),
    ],
  },
  {
    show: "hidden xl:block",
    spots: [
      bot("developer", 12, 62, 220, 1.0),
      bot("security", 88, 63, 230, 1.1, true),
      bot("captain", 21, 24, 140, 0.6, true),
      bot("mechanic", 79, 22, 150, 0.6),
      bot("rocket", 66, 89, 110, 0.4, true),
      bot("dependency", 32, 90, 96, 0.35),
      bot("classic-01", 94, 34, 92, 0.3),
      bot("tester", 5, 32, 100, 0.4),
      bot("project", 38, 15, 70, 0.25),
      bot("owner", 62, 14, 78, 0.25, true),
    ],
  },
];

/** The changelog's hero: two robots on a phone, three on a tablet, five on a desktop. */
export const CHANGELOG_TIERS: Tier[] = [
  {
    show: "md:hidden",
    spots: [bot("rocket", 90, 16, 72, 0.4, true), bot("planner", 8, 78, 64, 0.3)],
  },
  {
    show: "hidden md:block xl:hidden",
    spots: [
      bot("rocket", 88, 30, 120, 0.7, true),
      bot("planner", 10, 62, 104, 0.6),
      bot("classic-02", 93, 78, 64, 0.3),
    ],
  },
  {
    show: "hidden xl:block",
    spots: [
      bot("rocket", 82, 40, 170, 1, true),
      bot("planner", 15, 52, 150, 0.9),
      bot("classic-02", 93, 74, 80, 0.3),
      bot("tester", 6, 22, 84, 0.3),
      bot("architect", 70, 14, 72, 0.25, true),
    ],
  },
];

/** The docs' hero, the same three tiers with the docs' own crew. */
export const DOCS_TIERS: Tier[] = [
  { show: "md:hidden", spots: [bot("docs", 90, 15, 72, 0.4, true), bot("guide", 8, 80, 64, 0.3)] },
  {
    show: "hidden md:block xl:hidden",
    spots: [
      bot("docs", 88, 32, 124, 0.7, true),
      bot("guide", 6, 60, 108, 0.6),
      bot("explorer", 93, 80, 64, 0.3, true),
    ],
  },
  {
    show: "hidden xl:block",
    spots: [
      bot("docs", 82, 42, 176, 1, true),
      bot("guide", 15, 50, 150, 0.9),
      bot("explorer", 93, 76, 80, 0.3, true),
      bot("access", 6, 22, 84, 0.3),
      bot("reviewer", 70, 14, 72, 0.25, true),
    ],
  },
];
