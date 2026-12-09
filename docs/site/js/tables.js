// The docs' and release notes' tables: a table wider than its column scrolls inside its region
// (scripts/prose.ts). This marks which way more of it lies, so its edge fades there and the
// reader sees the table goes on. Enhancement only: without it the region still scrolls, by
// touch, pointer and keyboard alike.

/** Which way more of a scrolled table lies: "", "end", "start" or "both". Pure. */
export function moreOf(scrollLeft, scrollWidth, clientWidth) {
  const left = Math.abs(scrollLeft); // a right-to-left region scrolls negative
  const start = left > 1, end = left + clientWidth < scrollWidth - 1;
  return start && end ? "both" : start ? "start" : end ? "end" : "";
}

/** Keeps every region's `data-more` current as it scrolls and as the page resizes. */
export function startTables(regions) {
  const mark = (region) => {
    const more = moreOf(region.scrollLeft, region.scrollWidth, region.clientWidth);
    if (more) region.dataset.more = more;
    else delete region.dataset.more;
  };
  const resized = new ResizeObserver((entries) => entries.forEach((e) => mark(e.target)));
  for (const region of regions) {
    region.addEventListener("scroll", () => mark(region), { passive: true });
    resized.observe(region);
    mark(region);
  }
}
