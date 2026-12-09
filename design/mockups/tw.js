// The mockups' Tailwind theme: the site's own tokens, dark only. Every style the pages use
// comes from here or from a utility class; there is no stylesheet beside it.
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
/** The keyframes the components below animate with, by name. */
const ANIMATED = ["drift", "arrive", "rise", "peek", "ping-once"];
const FIELD =
  "radial-gradient(ellipse 46% 38% at 50% 50%, rgba(0,0,0,0.12), rgba(0,0,0,0.55) 55%, #000 100%)";

tailwind.config = {
  theme: {
    extend: {
      colors: {
        space: { 950: "#08080b", 900: "#0c0c10", 800: "#13131a", 700: "#1c1c27", 500: "#3a3a52" },
        ink: { DEFAULT: "#f0f1fa", muted: "#9b9fc0" },
        indigo: { brand: "#818cf8", deep: "#5b6af0", soft: "#97a0fa" },
        peach: "#fdba74",
        teal: { brand: "#368f8b" },
        cyan: { eye: "#7df9ff" },
      },
      fontFamily: {
        // Each family is followed by its fallback face, shaped like it so no line moves when
        // the family arrives (the build writes it, scripts/fonts.ts; the mockups have none).
        logo: ['"Fredoka"', '"Fredoka fallback"', '"DM Sans"', "system-ui", "sans-serif"],
        display: [
          '"Bricolage Grotesque"',
          '"Bricolage Grotesque fallback"',
          '"DM Sans"',
          "system-ui",
          "sans-serif",
        ],
        sans: ['"DM Sans"', '"DM Sans fallback"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', '"JetBrains Mono fallback"', "ui-monospace", "monospace"],
      },
      keyframes: {
        // One float loop; each bot sets its own duration, delay, travel and tilt.
        drift: {
          from: {
            transform: "translateY(calc(var(--travel) * -1)) rotate(calc(var(--tilt) * -1))",
          },
          to: { transform: "translateY(var(--travel)) rotate(var(--tilt))" },
        },
        arrive: {
          from: { opacity: "0", transform: "translateY(24px) scale(0.92)" },
          to: { opacity: "1", transform: "none" },
        },
        rise: {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "none" },
        },
        // The board's onlooker nods each time a card moves; the receiving column's dot pulses once.
        peek: {
          "0%": { transform: "translateY(10px) rotate(-4deg)" },
          "55%": { transform: "translateY(-2px) rotate(2deg)" },
          "100%": { transform: "none" },
        },
        "ping-once": {
          "0%": { boxShadow: "0 0 0 0 rgba(129,140,248,.7)" },
          "100%": { boxShadow: "0 0 0 10px rgba(129,140,248,0)" },
        },
      },
    },
  },
  plugins: [
    function ({ addBase, addComponents, theme }) {
      addBase({ html: { background: "#0c0c10" } });
      // Tailwind emits a keyframe only for an `animate-*` utility that names it. These five are
      // named by the components below, never by a utility, so they are given to the base
      // layer by hand: without it, no bot floats, arrives or rises.
      for (const name of ANIMATED) addBase({ [`@keyframes ${name}`]: theme(`keyframes.${name}`) });
      addComponents({
        ".bot-drift": { animation: "drift var(--dur) ease-in-out var(--delay) infinite alternate" },
        ".bot-arrive": { animation: `arrive 700ms ${EASE} var(--delay) both` },
        ".rise": { animation: `rise 600ms ${EASE} var(--delay, 0ms) both` },
        ".peek": { animation: `peek 600ms ${EASE} both` },
        ".ping-once": { animation: "ping-once 900ms ease-out both" },
        // Stars thin out behind the copy, the way the field clears around a headline.
        ".field-mask": { "-webkit-mask-image": FIELD, "mask-image": FIELD },
        /*
         * Glass: a band below the first screen. The sky runs on behind it, unbroken; the band
         * is a sheet of frosted glass laid over it, so the break between bands is the glass's
         * edge and never a change of ground. Its ::before is the gloss: light caught along
         * the top-left of the sheet.
         */
        ".glass": {
          position: "relative",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          background:
            "linear-gradient(135deg, rgba(255, 255, 255, 0.085), rgba(255, 255, 255, 0.022) 40%, rgba(129, 140, 248, 0.05))",
          "-webkit-backdrop-filter": "blur(22px) saturate(150%)",
          "backdrop-filter": "blur(22px) saturate(150%)",
          "box-shadow":
            "inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 rgba(255, 255, 255, 0.04), 0 40px 90px -40px rgba(0, 0, 0, 0.7)",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: "0",
            "border-radius": "inherit",
            "pointer-events": "none",
            background:
              "radial-gradient(90% 55% at 12% 0%, rgba(255, 255, 255, 0.11), transparent 62%), linear-gradient(to bottom, rgba(255, 255, 255, 0.05), transparent 22%)",
          },
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".bot-drift, .bot-arrive, .rise, .peek, .ping-once": { animation: "none" },
        },
        // The same, on request: a page's "Pause motion" switch sets this class on <html>.
        ".motion-paused :is(.bot-drift, .bot-arrive, .rise, .peek, .ping-once, [class*='animate-'])":
          {
            animation: "none",
          },
      });
    },
  ],
};
