/// <reference lib="dom" />
// What a check reads off a loaded page, measured inside the browser. Each
// function is handed to page.evaluate, so it closes over nothing.

/** One page's layout facts at the current viewport. */
export interface Layout {
  /** How far the page is wider than the viewport: a horizontal scroll when above 0. */
  overflow: number;
  /** The computed background of <html> and <body>. */
  grounds: string[];
  /** Interactive targets under 44 × 44 px; a link inside rendered Markdown sits in running text, and is exempt. */
  smallTargets: string[];
  /** Animations still running: none may under reduced motion. */
  running: string[];
  /** Hero robots on screen, and each one that overlaps the copy it must stay clear of. */
  bots: number;
  overlaps: string[];
  /** The copy on screen the robots must stay clear of: none would make `overlaps` vacuous. */
  keepClear: number;
}

export function measureLayout(): Layout {
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden";
  };
  const name = (el: Element) =>
    `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40)}"`;
  const targets = [...document.querySelectorAll("a[href], button, summary, input")]
    .filter((el) => shown(el) && !(el.tagName === "A" && el.closest("[data-prose]")));
  const smallTargets = targets.filter((el) => {
    const r = el.getBoundingClientRect();
    // Rounded: mid-rise, a translated 44px box measures 43.99999.
    return Math.round(r.height) < 44 || Math.round(r.width) < 44;
  }).map((el) => {
    const r = el.getBoundingClientRect();
    return `${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`;
  });
  const bots = [...document.querySelectorAll("[data-bot]")].filter(shown);
  const clear = [...document.querySelectorAll("[data-keep-clear]")].filter(shown);
  // A cut-out is opaque from 4% to 96% of its box's height and 9% to 91% of its width at most;
  // a heading or a paragraph covers its line boxes, not the width of its column.
  const figure = (el: Element) => {
    const r = el.getBoundingClientRect();
    return new DOMRect(
      r.x + r.width * 0.09,
      r.y + r.height * 0.04,
      r.width * 0.82,
      r.height * 0.92,
    );
  };
  const ink = (el: Element) => {
    if (!/^(H1|H2|P)$/.test(el.tagName)) return [el.getBoundingClientRect()];
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()];
  };
  const overlaps: string[] = [];
  for (const bot of bots) {
    const b = figure(bot);
    for (const copy of clear) {
      const hit = ink(copy).some((c) =>
        Math.min(b.right, c.right) > Math.max(b.left, c.left) &&
        Math.min(b.bottom, c.bottom) > Math.max(b.top, c.top)
      );
      if (hit) overlaps.push(`${bot.getAttribute("data-bot")} over ${name(copy)}`);
    }
  }
  return {
    overflow: document.documentElement.scrollWidth - innerWidth,
    grounds: [document.documentElement, document.body].map((el) =>
      getComputedStyle(el).backgroundColor
    ),
    smallTargets,
    running: document.getAnimations().filter((a) => a.playState === "running")
      .map((a) => (a as CSSAnimation).animationName ?? a.constructor.name),
    bots: bots.length,
    overlaps,
    keepClear: clear.length,
  };
}
