// Shared by every mockup page: the crew, the sky, a floating bot, the bar. Mockup only.
// The pages' inline scripts share this scope and use the hooks this file does not.
// deno-lint-ignore no-unused-vars
const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React;

/* The crew: one cut-out per agent. `ref` is shown until a cut-out exists. */
const CREW = [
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
];
const BOTS = Object.fromEntries(CREW.map((name, i) => [name, {
  float: `../mascot/crew/${name}.png`,
  ref: `../mascot/reference/robot-0${(i % 3) + 1}.png`,
}]));

/** A spot: which bot, where (% of its stage), how big (px), how near (parallax), mirrored or not. */
const bot = (name, x, y, size, depth, flip = false) => ({ bot: name, x, y, size, depth, flip });

/** A seeded generator: the same sky on every load. */
function prng(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const TINTS = ["240,241,250", "240,241,250", "129,140,248", "253,186,116"];
/** Three depths of stars: the far ones are small, dim and slow. */
const LAYERS = [
  { count: 260, size: [0.25, 0.55], speed: 0.8, alpha: 0.5 },
  { count: 110, size: [0.4, 0.8], speed: 1.8, alpha: 0.75 },
  { count: 20, size: [0.6, 0.9], speed: 3.5, alpha: 0.9 },
];

/**
 * The sky, on one canvas: pinpoint stars that twinkle and barely drift, and a thin comet every few seconds.
 * Paused while the tab is hidden; with reduced motion it is drawn once and left still.
 */
function Starfield({ fixed = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const r = prng(7);
    const stars = LAYERS.flatMap((layer) =>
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
    let comets = [];
    let nextComet = 1.5;
    let w = 0, h = 0, raf = 0, last = 0, t = 0;

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still) draw(0);
    };

    const spawnComet = () => {
      // From the top or the left edge, falling to the lower right at a shallow angle.
      const fromTop = Math.random() < 0.6;
      const angle = (18 + Math.random() * 22) * (Math.PI / 180);
      const speed = 520 + Math.random() * 380;
      comets.push({
        x: fromTop ? Math.random() * w * 0.8 : -40,
        y: fromTop ? -40 : Math.random() * h * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        tail: 80 + Math.random() * 110,
        life: 0,
        span: 0.9 + Math.random() * 0.5,
        tint: Math.random() < 0.35 ? "253,186,116" : "200,208,255",
      });
    };

    function draw(dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        // Drift left and a little down; wrap around so the sky never empties.
        s.x = (s.x - (s.layer.speed * dt) / w + 1) % 1;
        s.y = (s.y + (s.layer.speed * 0.25 * dt) / h) % 1;
        const twinkle = 0.6 + 0.4 * Math.sin(t * s.rate + s.phase);
        ctx.fillStyle = `rgba(${s.tint},${(s.layer.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const c of comets) {
        c.life += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const fade = Math.sin(Math.min(c.life / c.span, 1) * Math.PI);
        const len = Math.hypot(c.vx, c.vy);
        const tx = c.x - (c.vx / len) * c.tail, ty = c.y - (c.vy / len) * c.tail;
        const g = ctx.createLinearGradient(c.x, c.y, tx, ty);
        g.addColorStop(0, `rgba(${c.tint},${(0.55 * fade).toFixed(3)})`);
        g.addColorStop(1, `rgba(${c.tint},0)`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${(0.8 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      comets = comets.filter((c) => c.life < c.span);
    }

    const frame = (now) => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      nextComet -= dt;
      if (nextComet <= 0) {
        spawnComet();
        // One time in four a second one follows closely: a small shower, not a lone streak.
        nextComet = Math.random() < 0.25 ? 0.35 + Math.random() * 0.5 : 3 + Math.random() * 4;
      }
      draw(dt);
      raf = requestAnimationFrame(frame);
    };
    const onVisible = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!still && !document.hidden) raf = requestAnimationFrame(frame);
    };

    resize();
    addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisible);
    onVisible();
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden ${
        fixed ? "fixed inset-0" : "field-mask absolute inset-0"
      }`}
    >
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

function FloatingBot({ spot, index }) {
  const bot = BOTS[spot.bot];
  const [src, setSrc] = useState(bot.float);
  const cutOut = src === bot.float;
  return (
    <div
      className={`absolute ${spot.show}`}
      style={{
        left: `${spot.x}%`,
        top: `${spot.y}%`,
        width: spot.size,
        height: spot.size,
        // Parallax: the stage sets --mx / --my in [-1, 1]; nearer bots move more.
        transform: `translate(-50%, -50%) translate(calc(var(--mx, 0) * ${
          spot.depth * 18
        }px), calc(var(--my, 0) * ${spot.depth * 12}px))`,
        transition: "transform 400ms ease-out",
      }}
    >
      <div
        className="bot-arrive h-full w-full"
        style={{ "--delay": `${120 + (spot.order ?? index) * 70}ms` }}
      >
        <img
          src={src}
          onError={() => setSrc(bot.ref)}
          alt=""
          className={`bot-drift h-full w-full object-contain drop-shadow-[0_14px_28px_rgba(91,106,240,0.28)] ${
            cutOut ? "" : "rounded-[28%]"
          }`}
          style={{
            "--dur": `${5 + (index % 4)}s`,
            "--delay": `${index * -1.3}s`,
            "--travel": `${6 + spot.depth * 8}px`,
            "--tilt": `${2 + spot.depth * 3}deg`,
            scale: spot.flip ? "-1 1" : undefined,
            filter: spot.depth < 0.35 ? "brightness(0.78) saturate(0.9)" : undefined,
          }}
        />
      </div>
    </div>
  );
}

/** The mark: one of the crew's heads, drawn flat. The same drawing as `../logo/specnaut-mark.svg`. */
function Mark({ className = "h-9 w-9" }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M8 25v-5a16 16 0 0 1 32 0v5"
        fill="none"
        stroke="#4a55b8"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <rect x="9" y="11" width="30" height="29" rx="9" fill="#818cf8" />
      <path d="M17 11h14l-7 6H12.5A9 9 0 0 1 17 11z" fill="#a5adff" />
      <rect x="2.5" y="20" width="9" height="15" rx="4.5" fill="#fdba74" />
      <rect x="36.5" y="20" width="9" height="15" rx="4.5" fill="#fdba74" />
      <rect x="13" y="17" width="22" height="18" rx="6" fill="#1b1430" />
      <rect x="18" y="21.5" width="4" height="9" rx="2" fill="#7df9ff" />
      <rect x="26" y="21.5" width="4" height="9" rx="2" fill="#7df9ff" />
    </svg>
  );
}

/** The logo: the mark and the name, all lower case, in the rounded face. */
function Logo({ href = "hero.html" }) {
  return (
    <a
      href={href}
      aria-label="specnaut, home"
      className="flex items-center gap-2 font-logo text-[1.45rem] font-semibold leading-none tracking-tight"
    >
      <Mark />
      <span>
        spec<span className="text-indigo-brand">naut</span>
      </span>
    </a>
  );
}

/**
 * What Specnaut Project is, as a glyph: a board. A frame, and three columns each holding its own
 * load of cards. The same drawing as `../logo/project-board.svg`.
 */
function BoardIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect
        x="2.5"
        y="3.5"
        width="19"
        height="17"
        rx="3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect x="6" y="7" width="3" height="9.5" rx="1.2" fill="currentColor" />
      <rect x="10.5" y="7" width="3" height="5" rx="1.2" fill="currentColor" />
      <rect x="15" y="7" width="3" height="7.5" rx="1.2" fill="currentColor" />
    </svg>
  );
}

/**
 * The bar. It floats as a rounded capsule over the top of the page, then docks once the
 * reader is half-way down the page's first band: full width, flush with the top, its side
 * and top borders gone, only the bottom rule left.
 */
function Nav({ current }) {
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const lead = document.querySelector("main section");
    const onScroll = () => {
      const half = (lead ? lead.offsetHeight : innerHeight) / 2;
      setDocked(scrollY > half);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);
  const link = (name) => `transition hover:text-ink ${current === name ? "text-ink" : ""}`;
  return (
    <header
      data-docked={docked}
      className={`fixed z-40 transition-[inset] duration-300 ease-out motion-reduce:transition-none ${
        docked ? "inset-x-0 top-0" : "inset-x-3 top-3 md:inset-x-6 md:top-5"
      }`}
    >
      <div
        className={`mx-auto flex h-14 items-center justify-between border-white/10 backdrop-blur-md transition-[max-width,border-radius,padding,background-color] duration-300 ease-out motion-reduce:transition-none md:h-16 ${
          docked
            ? "max-w-[100vw] rounded-none border-b bg-space-900/85 px-5 md:px-10"
            : "max-w-6xl rounded-2xl border bg-space-800/70 px-4 md:px-6"
        }`}
      >
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-semibold text-ink-muted md:flex">
          <a className={link("docs")} href="docs.html">Docs</a>
          <a className={link("changelog")} href="changelog.html">Changelog</a>
          <a className="transition hover:text-ink" href="#">GitHub</a>
        </nav>
        <a
          href="login.html"
          aria-current={current === "login" ? "page" : undefined}
          className={`inline-flex h-10 items-center gap-2 rounded-xl bg-peach px-4 text-sm font-bold text-space-900 transition hover:brightness-110 ${
            current === "login" ? "invisible" : ""
          }`}
        >
          Log in
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3" />
            <path d="M4 12h11" />
            <path d="m11 8 4 4-4 4" />
          </svg>
        </a>
      </div>
    </header>
  );
}

/**
 * The ground of every page, fixed behind everything: the night gradient, the stars and the
 * comets. One sky for the whole page, so no band starts or ends it.
 */
function Sky() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_50%_at_50%_40%,rgba(91,106,240,0.24),transparent_70%),radial-gradient(45%_40%_at_88%_92%,rgba(253,186,116,0.10),transparent_70%),radial-gradient(40%_35%_at_8%_85%,rgba(54,143,139,0.10),transparent_70%)]"
      />
      <Starfield fixed />
    </>
  );
}

/** A sheet of glass over the sky: one band of a page below its first screen. */
function Glass({ children, className = "" }) {
  return (
    <div
      className={`glass relative z-20 mx-3 rounded-[2rem] md:mx-6 md:rounded-[2.5rem] ${className}`}
    >
      {children}
    </div>
  );
}

/** Parallax: sets --mx / --my in [-1, 1] on the element, for fine pointers that accept motion. */
function useParallax(ref) {
  useEffect(() => {
    const el = ref.current;
    if (
      !el || !matchMedia("(pointer: fine)").matches ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;
    const move = (e) => {
      el.style.setProperty("--mx", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      el.style.setProperty("--my", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
    };
    addEventListener("pointermove", move);
    return () => removeEventListener("pointermove", move);
  }, []);
}

/**
 * Tiers of spots, flattened: each spot carries its tier's visibility classes and its rank
 * inside its own tier. The arrival stagger counts from that rank, never from the flat index:
 * the widest tier comes last in the list and would otherwise wait for every narrower one.
 */
const flattenTiers = (tiers) =>
  tiers.flatMap((tier) => tier.spots.map((spot, order) => ({ ...spot, show: tier.show, order })));

/**
 * A page's head: the same sky and crew as the home, a third of a screen tall. The page's
 * framed body rides up over its foot.
 */
function PageHero({ eyebrow, title, plate, lede, spots, children }) {
  const stage = useRef(null);
  useParallax(stage);
  return (
    <section
      ref={stage}
      className="relative overflow-x-clip px-5 pb-28 pt-32 text-center md:pb-36 md:pt-40"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
        {spots.map((spot, i) => <FloatingBot key={i} spot={spot} index={i} />)}
      </div>
      <div className="relative z-20 mx-auto flex max-w-2xl flex-col items-center gap-4">
        <p className="rise font-mono text-xs uppercase tracking-[0.2em] text-indigo-brand">
          {eyebrow}
        </p>
        <h1
          className="rise font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl"
          style={{ "--delay": "80ms" }}
        >
          {title}{" "}
          <span className="relative inline-block -rotate-2 rounded-xl bg-peach px-3 pb-1 text-space-900 shadow-[0_6px_0_#c2773a]">
            {plate}
          </span>
        </h1>
        <p
          className="rise max-w-xl text-pretty text-base leading-relaxed text-ink-muted md:text-lg"
          style={{ "--delay": "160ms" }}
        >
          {lede}
        </p>
        {children}
      </div>
    </section>
  );
}

/** The framed body of a page, riding up over its hero. */
function Frame({ children, className = "" }) {
  return (
    <div
      className={`glass relative z-20 mx-auto -mt-16 w-[min(100%-1.5rem,72rem)] rounded-3xl md:-mt-20 ${className}`}
    >
      {children}
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="relative z-20 mx-auto mt-16 flex max-w-6xl flex-col items-center justify-between gap-3 px-5 pb-8 text-xs text-ink-muted md:flex-row">
      <Logo />
      <p className="font-mono">v0.0.0 · MIT · llms.txt</p>
    </footer>
  );
}

/*
 * Where the bots float on a full-screen stage (the home, the login), one arrangement per width tier: the narrower the stage, the
 * fewer are out, and each tier is placed for its own room (never a wider tier's layout
 * with pieces hidden). x / y in % of the stage, size in px, depth drives parallax.
 * No two neighbours share a colour; below `lg` the copy spans the stage, so bots keep
 * to the bands above and below it and peek in from the edges.
 */
const HOME_TIERS = [
  { // Phones: three.
    show: "sm:hidden",
    spots: [
      bot("captain", 13, 12, 76, 0.4, true),
      bot("developer", 97, 32, 84, 0.6, true),
      bot("mechanic", 95, 95, 56, 0.3),
    ],
  },
  { // Large phones, small tablets: four.
    show: "hidden sm:block md:hidden",
    spots: [
      bot("captain", 10, 13, 96, 0.5, true),
      bot("developer", 96, 30, 110, 0.7, true),
      bot("mechanic", 93, 86, 100, 0.5),
      bot("dependency", 7, 84, 88, 0.4),
    ],
  },
  { // Tablets: six, in the corners and at the edges.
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
  { // Small laptops: eight, the side rooms open up.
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
  { // Desktops: all ten.
    show: "hidden xl:block",
    spots: [
      bot("developer", 12, 62, 220, 1.0),
      bot("security", 88, 63, 230, 1.1, true),
      bot("captain", 22, 24, 140, 0.6, true),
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
const HOME_SPOTS = flattenTiers(HOME_TIERS);

Object.assign(window, {
  HOME_SPOTS,
  Sky,
  Glass,
  Mark,
  Logo,
  BoardIcon,
  CREW,
  BOTS,
  bot,
  prng,
  Starfield,
  FloatingBot,
  Nav,
  useParallax,
  flattenTiers,
  PageHero,
  Frame,
  SiteFooter,
});
