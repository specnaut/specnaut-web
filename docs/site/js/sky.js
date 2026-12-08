// The sky, on one canvas behind every page: pinpoint stars that twinkle and barely drift, and a
// thin comet every few seconds. Paused while the tab is hidden; with motion off (reduced, or
// paused from the bar) it is drawn once and left still, and `data-running` says which. Without
// this script the sky is its gradient alone.
import { moving, onMotionChange } from "./motion.js";

const TINTS = ["240,241,250", "240,241,250", "129,140,248", "253,186,116"];

/** Three depths of stars: the far ones are small, dim and slow. */
const LAYERS = [
  { count: 260, size: [0.25, 0.55], speed: 0.8, alpha: 0.5 },
  { count: 110, size: [0.4, 0.8], speed: 1.8, alpha: 0.75 },
  { count: 20, size: [0.6, 0.9], speed: 3.5, alpha: 0.9 },
];

/** A seeded generator: the same sky on every load. */
function prng(seed) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function makeStars() {
  const r = prng(7);
  return LAYERS.flatMap((layer) =>
    Array.from({ length: layer.count }, () => ({
      x: r(),
      y: r(),
      layer,
      size: layer.size[0] + r() * (layer.size[1] - layer.size[0]),
      tint: TINTS[Math.floor(r() * TINTS.length)],
      phase: r() * Math.PI * 2,
      rate: 0.6 + r() * 1.8,
    }))
  );
}

/** A comet from the top or the left edge, falling to the lower right at a shallow angle. */
function makeComet(w, h) {
  const fromTop = Math.random() < 0.6;
  const angle = (18 + Math.random() * 22) * (Math.PI / 180);
  const speed = 520 + Math.random() * 380;
  return {
    x: fromTop ? Math.random() * w * 0.8 : -40,
    y: fromTop ? -40 : Math.random() * h * 0.5,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    tail: 80 + Math.random() * 110,
    life: 0,
    span: 0.9 + Math.random() * 0.5,
    tint: Math.random() < 0.35 ? "253,186,116" : "200,208,255",
  };
}

function drawStars(ctx, sky, dt) {
  for (const s of sky.stars) {
    // Drift left and a little down; wrap around so the sky never empties.
    s.x = (s.x - (s.layer.speed * dt) / sky.w + 1) % 1;
    s.y = (s.y + (s.layer.speed * 0.25 * dt) / sky.h) % 1;
    const twinkle = 0.6 + 0.4 * Math.sin(sky.t * s.rate + s.phase);
    ctx.fillStyle = `rgba(${s.tint},${(s.layer.alpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * sky.w, s.y * sky.h, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawComet(ctx, c, dt) {
  c.life += dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  const fade = Math.sin(Math.min(c.life / c.span, 1) * Math.PI);
  const len = Math.hypot(c.vx, c.vy);
  const tx = c.x - (c.vx / len) * c.tail, ty = c.y - (c.vy / len) * c.tail;
  const g = ctx.createLinearGradient(c.x, c.y, tx, ty);
  g.addColorStop(0, `rgba(${c.tint},${(0.55 * fade).toFixed(3)})`);
  g.addColorStop(1, `rgba(${c.tint},0)`);
  Object.assign(ctx, { strokeStyle: g, lineWidth: 1, lineCap: "round" });
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${(0.8 * fade).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

/** One frame. A canvas laid out at no width or height (hidden, or not yet sized) is skipped. */
export function draw(ctx, sky, dt) {
  if (!sky.w || !sky.h) return;
  sky.t += dt;
  ctx.clearRect(0, 0, sky.w, sky.h);
  drawStars(ctx, sky, dt);
  for (const c of sky.comets) drawComet(ctx, c, dt);
  sky.comets = sky.comets.filter((c) => c.life < c.span);
}

/** One frame's comet clock: one time in four a second comet follows closely, a small shower. */
function tickComets(sky, dt) {
  sky.nextComet -= dt;
  if (sky.nextComet > 0) return;
  sky.comets.push(makeComet(sky.w, sky.h));
  sky.nextComet = Math.random() < 0.25 ? 0.35 + Math.random() * 0.5 : 3 + Math.random() * 4;
}

/** Starts the sky on `canvas`: animated while motion is on and the tab shown, else drawn still. */
export function startSky(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const sky = { stars: makeStars(), comets: [], nextComet: 1.5, w: 0, h: 0, t: 0 };
  let raf = 0, last = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    sky.w = canvas.clientWidth;
    sky.h = canvas.clientHeight;
    canvas.width = sky.w * dpr;
    canvas.height = sky.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!moving()) draw(ctx, sky, 0);
  };
  const frame = (now) => {
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    tickComets(sky, dt);
    draw(ctx, sky, dt);
    raf = requestAnimationFrame(frame);
  };
  const onVisible = () => {
    cancelAnimationFrame(raf);
    last = 0;
    const run = moving() && !document.hidden;
    canvas.dataset.running = String(run);
    if (run) raf = requestAnimationFrame(frame);
  };
  resize();
  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisible);
  onMotionChange(onVisible);
  onVisible();
}
