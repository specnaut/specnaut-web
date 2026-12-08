/**
 * Re-encodes the robot crew's cut-outs (`design/mascot/crew/*.png`, 640 px) as the WebP files
 * the site serves: `docs/site/assets/crew/<name>-320.webp` and `-640.webp`. A robot is drawn at
 * 56 to 416 CSS px, so the two widths cover it at 1× and 2×; the browser picks one through
 * `srcset`. Run by hand after a cut-out changes; the output is committed.
 *
 * Usage: deno run --allow-read --allow-write=docs/site/assets/crew --allow-run=cwebp scripts/crew_images.ts
 */

const SOURCE = "design/mascot/crew";
const OUT = "docs/site/assets/crew";
export const CREW_WIDTHS = [320, 640] as const;

async function encode(src: string, dest: string, width: number): Promise<void> {
  const args = ["-quiet", "-q", "82", "-alpha_q", "90", "-m", "6", "-resize", `${width}`, "0"];
  const out = await new Deno.Command("cwebp", { args: [...args, src, "-o", dest] }).output();
  if (!out.success) throw new Error(`cwebp ${src}: ${new TextDecoder().decode(out.stderr)}`);
}

if (import.meta.main) {
  await Deno.mkdir(OUT, { recursive: true });
  for await (const entry of Deno.readDir(SOURCE)) {
    if (!entry.isFile || !entry.name.endsWith(".png")) continue;
    const name = entry.name.slice(0, -4);
    for (const width of CREW_WIDTHS) {
      await encode(`${SOURCE}/${entry.name}`, `${OUT}/${name}-${width}.webp`, width);
    }
  }
  console.log(`✓ encoded ${SOURCE}/*.png into ${OUT}/`);
}
