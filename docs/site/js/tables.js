// The docs' and release notes' tables: a table wider than its column scrolls inside its region
// (scripts/prose.ts). This marks which way more of it lies, so its edge fades there and the
// reader sees the table goes on. The build makes every region a named tab stop, so a keyboard
// reaches it without this script; with it, a region whose table fits leaves the tab order and
// the accessibility tree, and comes back the moment its table overflows.

/** Which way more of a scrolled table lies: "", "end", "start" or "both". Pure. */
export function moreOf(scrollLeft, scrollWidth, clientWidth) {
  const left = Math.abs(scrollLeft); // a right-to-left region scrolls negative
  const start = left > 1, end = left + clientWidth < scrollWidth - 1;
  return start && end ? "both" : start ? "start" : end ? "end" : "";
}

/** The attributes that make a region a named tab stop, as the build wrote them. */
const STOP = ["tabindex", "role", "aria-label"];

/** Keeps every region's `data-more` and tab stop current as it scrolls and as either resizes. */
export function startTables(regions) {
  const built = new Map(regions.map((r) => [r, STOP.map((name) => r.getAttribute(name))]));
  const mark = (region) => {
    const more = moreOf(region.scrollLeft, region.scrollWidth, region.clientWidth);
    if (more) region.dataset.more = more;
    else delete region.dataset.more;
    // A focused region keeps its stop: removing it would drop the reader's focus.
    if (!more && document.activeElement === region) return;
    STOP.forEach((name, i) => {
      const value = built.get(region)[i];
      if (more && value !== null) region.setAttribute(name, value);
      else region.removeAttribute(name);
    });
  };
  const resized = new ResizeObserver((entries) =>
    entries.forEach((e) => mark(e.target.closest("[data-table-region]")))
  );
  for (const region of regions) {
    region.addEventListener("scroll", () => mark(region), { passive: true });
    resized.observe(region);
    if (region.firstElementChild) resized.observe(region.firstElementChild);
    mark(region);
  }
}
