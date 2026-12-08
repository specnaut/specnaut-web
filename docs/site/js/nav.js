// The bar docks once the reader is half-way down the page's first band: full width, flush with
// the top, only its bottom rule left. The look is in the markup's data-[docked=true] classes;
// this only sets the attribute.

/** Docks `header` past half of the first section's height, and undocks above it. */
export function startNav(header) {
  const update = () => {
    const lead = document.querySelector("main section");
    const half = (lead ? lead.offsetHeight : innerHeight) / 2;
    header.dataset.docked = String(scrollY > half);
  };
  update();
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
}
