/**
 * The robot crew as markup: one figure (`botImg`), and the floating arrangements around a hero
 * (`crewHtml`). Every per-robot value (where it floats, how big, how near, its timing) becomes
 * an arbitrary Tailwind class generated from typed data, never an inline `style`: the pages'
 * Content-Security-Policy allows no inline style, and Tailwind compiles these classes because
 * the build hands it every fragment this module renders (fragments.ts).
 */

/** Every robot with a cut-out under docs/site/assets/crew/. */
export const CREW = [
  "developer",
  "owner",
  "guide",
  "reviewer",
  "architect",
  "security",
  "performance",
  "dependency",
  "access",
  "tester",
  "docs",
  "planner",
  "rocket",
  "project",
  "mechanic",
  "explorer",
  "captain",
  "classic-01",
  "classic-02",
  "classic-03",
] as const;

export type BotName = typeof CREW[number];

/** A spot: which robot, where (% of its stage), how big (px), how near (parallax), mirrored. */
export interface Spot {
  bot: BotName;
  x: number;
  y: number;
  size: number;
  depth: number;
  flip: boolean;
}

/** One width tier's arrangement, and the classes that show it at that tier only. */
export interface Tier {
  show: string;
  spots: Spot[];
}

export const bot = (
  name: string,
  x: number,
  y: number,
  size: number,
  depth: number,
  flip = false,
) => {
  if (!(CREW as readonly string[]).includes(name)) throw new Error(`no robot named ${name}`);
  return { bot: name as BotName, x, y, size, depth, flip };
};

/** A number as a class value: at most two decimals, no float noise (`10.799999…` → `10.8`). */
const n = (value: number) => String(Math.round(value * 100) / 100);

/**
 * A robot's figure: the 320 and 640 px WebP cut-outs, the browser choosing by `sizes`. Lazy: a
 * figure in a tier hidden at this width is never fetched.
 */
export function botImg(name: BotName, size: number, classes: string, sizes = `${size}px`): string {
  const src = (w: number) => `/assets/crew/${name}-${w}.webp`;
  return `<img src="${src(320)}" srcset="${src(320)} 320w, ${src(640)} 640w" sizes="${sizes}" ` +
    `width="${size}" height="${size}" alt="" loading="lazy" decoding="async" class="${classes}" />`;
}

/** The classes that let a figure float: its own loop length, phase, travel and tilt. */
export function driftClasses(o: { dur: number; delay: number; travel: number; tilt: number }) {
  return `bot-drift [--dur:${n(o.dur)}s] [--delay:${n(o.delay)}s] [--travel:${n(o.travel)}px] ` +
    `[--tilt:${n(o.tilt)}deg]`;
}

/** Where a spot stands, nudged by the stage's pointer parallax (--mx, --my in [-1, 1]). */
function placeClasses(spot: Spot): string {
  const [dx, dy] = [n(spot.depth * 18), n(spot.depth * 12)];
  return `left-[${n(spot.x)}%] top-[${n(spot.y)}%] h-[${spot.size}px] w-[${spot.size}px] ` +
    `[transform:translate(-50%,-50%)_translate(calc(var(--mx,0)*${dx}px),calc(var(--my,0)*${dy}px))]`;
}

/** The figure's own look: mirrored or not, and dimmed when it floats far back. */
function lookClasses(spot: Spot): string {
  const flip = spot.flip ? " [scale:-1_1]" : "";
  const far = spot.depth < 0.35 ? " brightness-[.78] saturate-[.9]" : "";
  return `h-full w-full object-contain drop-shadow-[0_14px_28px_rgba(91,106,240,0.28)]${flip}${far}`;
}

/**
 * One floating robot. It arrives staggered by 70 ms after the one before it in its own tier
 * (`order`), never in the flattened list, or the widest tier would wait for every narrower one;
 * its drift is phased by its place in the whole list (`index`), so neighbours never move in step.
 */
function floatingBot(spot: Spot, show: string, order: number, index: number): string {
  const drift = driftClasses({
    dur: 5 + (index % 4),
    delay: index * -1.3,
    travel: 6 + spot.depth * 8,
    tilt: 2 + spot.depth * 3,
  });
  return `<div data-bot="${spot.bot}" class="absolute ${show} ${placeClasses(spot)} ` +
    `transition-transform duration-[400ms] ease-out motion-reduce:transition-none">` +
    `<div class="bot-arrive h-full w-full [--delay:${120 + order * 70}ms]">` +
    botImg(spot.bot, spot.size, `${drift} ${lookClasses(spot)}`) + `</div></div>`;
}

/** Every tier's robots, each shown at its own tier only. */
export function crewHtml(tiers: Tier[]): string {
  let index = 0;
  return tiers.flatMap((tier) =>
    tier.spots.map((spot, order) => floatingBot(spot, tier.show, order, index++))
  ).join("\n");
}

/**
 * A band's big robot. `corner`: from `lg` it stands in the flow, in its own column; below `lg`
 * it is a small figure pinned to the band's top corner, never a row of its own. `inline` keeps it
 * in the flow at every width, for a centred band. `flip` mirrors it, for a band whose text is on
 * the right.
 */
const BIG = {
  corner: {
    size: 416,
    sizes: "(min-width: 1280px) 416px, (min-width: 1024px) 352px, (min-width: 640px) 112px, 80px",
    classes:
      "absolute right-4 top-4 h-20 w-20 sm:right-8 sm:top-6 sm:h-28 sm:w-28 lg:static lg:mx-auto lg:h-[22rem] lg:w-[22rem] xl:h-[26rem] xl:w-[26rem]",
  },
  small: {
    size: 256,
    sizes: "(min-width: 1024px) 256px, (min-width: 640px) 112px, 80px",
    classes:
      "absolute right-4 top-4 h-20 w-20 sm:right-8 sm:top-6 sm:h-28 sm:w-28 lg:static lg:mx-auto lg:h-64 lg:w-64",
  },
  inline: {
    size: 256,
    sizes: "(min-width: 1024px) 256px, (min-width: 640px) 144px, 112px",
    classes: "mx-auto h-28 w-28 sm:h-36 sm:w-36 lg:h-64 lg:w-64",
  },
} as const;

export function bigBot(name: string, mode: string, flip?: string): string {
  const big = BIG[mode as keyof typeof BIG];
  if (!big) throw new Error(`no big robot mode ${mode}`);
  const figure = bot(name, 0, 0, big.size, 1).bot;
  const drift = driftClasses({ dur: 7, delay: 0, travel: 8, tilt: 3 });
  const mirror = flip === "flip" ? " [scale:-1_1]" : "";
  const classes = `${drift} pointer-events-none object-contain ` +
    `drop-shadow-[0_24px_40px_rgba(91,106,240,0.35)] ${big.classes}${mirror}`;
  return botImg(figure, big.size, classes, big.sizes);
}
