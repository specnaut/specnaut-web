/**
 * Re-encodes the robot crew's cut-outs (`design/mascot/crew/*.png`, 640 px) into the files the
 * site serves. Run by hand after a cut-out changes; the output is committed.
 *
 * - `docs/site/assets/crew/<name>-320.webp` and `-640.webp`: a robot is drawn at 56 to 416 CSS px,
 *   so the two widths cover it at 1× and 2×; the browser picks one through `srcset`.
 * - `docs/site/assets/crew/<name>-email.png`: for mail, which several clients (Outlook desktop
 *   among them) cannot show as WebP. Drawn at 160 px, rendered at 320 (2×), a 256-entry palette
 *   whose entries keep their alpha, so the background stays transparent and the edges smooth.
 *
 * Stable URLs of the email renders. Mails already sent point at them forever: renaming, moving or
 * removing one breaks every such mail, so treat it as a breaking change. A redrawn cut-out may
 * replace a file in place, under the same name. A renamed robot keeps its old files as copies
 * (`RETIRED_NAMES`), so its old URLs, listed here too, never stop resolving.
 *
 *   https://specnaut.com/assets/crew/access-email.png
 *   https://specnaut.com/assets/crew/architect-email.png
 *   https://specnaut.com/assets/crew/captain-email.png
 *   https://specnaut.com/assets/crew/classic-01-email.png
 *   https://specnaut.com/assets/crew/classic-02-email.png
 *   https://specnaut.com/assets/crew/classic-03-email.png
 *   https://specnaut.com/assets/crew/dependency-email.png
 *   https://specnaut.com/assets/crew/developer-email.png
 *   https://specnaut.com/assets/crew/docs-email.png
 *   https://specnaut.com/assets/crew/explorer-email.png
 *   https://specnaut.com/assets/crew/guide-email.png
 *   https://specnaut.com/assets/crew/mechanic-email.png
 *   https://specnaut.com/assets/crew/owner-email.png
 *   https://specnaut.com/assets/crew/performance-email.png
 *   https://specnaut.com/assets/crew/planner-email.png
 *   https://specnaut.com/assets/crew/project-email.png
 *   https://specnaut.com/assets/crew/reviewer-email.png
 *   https://specnaut.com/assets/crew/rocket-email.png
 *   https://specnaut.com/assets/crew/security-email.png
 *   https://specnaut.com/assets/crew/tester-email.png
 *
 * Retired names, kept as copies of their successor's files:
 *
 *   https://specnaut.com/assets/crew/cloud-email.png
 *
 * Usage: deno run --allow-read --allow-write=docs/site/assets/crew --allow-run=cwebp,ffmpeg scripts/crew_images.ts
 */

import { SITE_URL } from "./build_values.ts";

const SOURCE = "design/mascot/crew";
const OUT = "docs/site/assets/crew";
export const CREW_WIDTHS = [320, 640] as const;

/** The width a mail lays an email render out at, in CSS px. */
export const EMAIL_DRAWN_PX = 160;
/** Its pixel width: twice the drawn width, sharp on a high-density screen. */
export const EMAIL_WIDTH = 2 * EMAIL_DRAWN_PX;
/** Under 60 KB each: a mail carries several, and clients clip or block heavy ones. */
export const EMAIL_MAX_BYTES = 60 * 1024;

/**
 * Robots renamed after mails embedded their render, old name → new name. GitHub Pages serves no
 * redirect, so the old name's files stay published as byte copies of the new name's: a mail
 * already sent keeps its image. The encoder rewrites the copies with the successor's files, so a
 * redrawn cut-out never leaves them behind.
 */
export const RETIRED_NAMES: Readonly<Record<string, string>> = { cloud: "project" };

/** Every file a retired name keeps, paired with the successor's file it copies. */
export const retiredFiles = (old: string, successor: string): [string, string][] => [
  ...CREW_WIDTHS.map((
    w,
  ): [string, string] => [`${OUT}/${old}-${w}.webp`, `${OUT}/${successor}-${w}.webp`]),
  [emailPath(old), emailPath(successor)],
];

/** Where a robot's email render is committed; the site publishes it at `emailUrl`. */
export const emailPath = (name: string) => `${OUT}/${name}-email.png`;
/** The versionless URL a mail embeds; `docs/site/` is published at the site's root. */
export const emailUrl = (name: string) => `${SITE_URL}/assets/crew/${name}-email.png`;

async function run(command: string, args: string[], src: string): Promise<void> {
  const out = await new Deno.Command(command, { args }).output();
  if (!out.success) throw new Error(`${command} ${src}: ${new TextDecoder().decode(out.stderr)}`);
}

async function encode(src: string, dest: string, width: number): Promise<void> {
  const args = ["-quiet", "-q", "82", "-alpha_q", "90", "-m", "6", "-resize", `${width}`, "0"];
  await run("cwebp", [...args, src, "-o", dest], src);
}

/**
 * ffmpeg's `elbg` builds the palette over RGBA (`use_alpha`), so the PNG's `tRNS` keeps partial
 * alpha: `palettegen` thresholds alpha to on/off, which fringes the edges with the cut-outs'
 * keying spill. The fixed seed makes a re-run byte-identical.
 */
async function encodeEmail(src: string, dest: string): Promise<void> {
  const filter = `scale=${EMAIL_WIDTH}:-1:flags=lanczos,format=rgba,` +
    "elbg=l=256:n=4:s=1:pal8=1:use_alpha=1";
  const args = ["-loglevel", "error", "-y", "-i", src, "-vf", filter, "-compression_level", "100"];
  await run("ffmpeg", [...args, dest], src);
  const { size } = await Deno.stat(dest);
  if (size >= EMAIL_MAX_BYTES) throw new Error(`${dest}: ${size} bytes, over ${EMAIL_MAX_BYTES}`);
}

if (import.meta.main) {
  await Deno.mkdir(OUT, { recursive: true });
  for await (const entry of Deno.readDir(SOURCE)) {
    if (!entry.isFile || !entry.name.endsWith(".png")) continue;
    const name = entry.name.slice(0, -4);
    for (const width of CREW_WIDTHS) {
      await encode(`${SOURCE}/${entry.name}`, `${OUT}/${name}-${width}.webp`, width);
    }
    await encodeEmail(`${SOURCE}/${entry.name}`, emailPath(name));
  }
  for (const [old, successor] of Object.entries(RETIRED_NAMES)) {
    for (const [kept, current] of retiredFiles(old, successor)) await Deno.copyFile(current, kept);
  }
  console.log(`✓ encoded ${SOURCE}/*.png into ${OUT}/`);
}
