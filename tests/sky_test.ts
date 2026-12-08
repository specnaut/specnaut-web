// The sky's drawing, outside a browser: motion.js reads the page when it loads, so the test
// stands in a page with nothing paused before importing the sky.

const page = globalThis as unknown as Record<string, unknown>;
page.matchMedia = () => ({ matches: false, addEventListener() {} });
page.document = { documentElement: { classList: { contains: () => false, toggle() {} } } };
page.localStorage = { getItem: () => null };

const { draw } = await import("../docs/site/js/sky.js");

/** A 2D context that records every call made to it. */
function recorder() {
  const calls: string[] = [];
  const ctx = new Proxy({}, {
    get: (_, name) => () => calls.push(String(name)),
    set: () => true,
  });
  return { ctx, calls };
}

Deno.test("a canvas with no width or height is not drawn on", () => {
  for (const [w, h] of [[0, 600], [800, 0]]) {
    const { ctx, calls } = recorder();
    draw(ctx, { stars: [], comets: [], nextComet: 1, w, h, t: 0 }, 0.016);
    if (calls.length) throw new Error(`drew on a ${w}×${h} canvas: ${calls.join(", ")}`);
  }
});

Deno.test("a canvas with a size is cleared and drawn", () => {
  const { ctx, calls } = recorder();
  draw(ctx, { stars: [], comets: [], nextComet: 1, w: 800, h: 600, t: 0 }, 0.016);
  if (!calls.includes("clearRect")) throw new Error("the sky was not drawn");
});
