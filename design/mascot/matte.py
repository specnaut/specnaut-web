"""Cut the crew out of their flat dark background.

Each raw render sits on one solid near-black colour, the page's own ground. The
background is found by flooding in from the frame's edge, so a dark part inside
the character (its screen) is never removed. The matte is pulled in by a pixel
and feathered: the edge that remains was anti-aliased against the page's ground,
so it carries no pale fringe on the dark page.

    python3 matte.py            # every crew/raw/*.png -> crew/<name>.png
"""
import glob, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SIZE = 640       # longest side of the published cut-out, px
TOLERANCE = 26   # how far from the corner colour still counts as background
PAD = 0.04       # transparent margin kept around the trimmed character

def matte(path, out):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    key = (255, 0, 255)
    work = im.copy()
    # Flood from many points along the frame, so a limb near one edge cannot seal a corner off.
    step = max(w, h) // 24
    seeds = [(x, y) for x in range(0, w, step) for y in (0, h - 1)] + \
            [(x, y) for y in range(0, h, step) for x in (0, w - 1)]
    for seed in seeds:
        if work.getpixel(seed) != key:
            ImageDraw.floodfill(work, seed, key, thresh=TOLERANCE)
    bg = ImageChops.difference(work, im).convert("L").point(lambda v: 255 if v else 0)
    alpha = ImageChops.invert(bg)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    cut = im.convert("RGBA")
    cut.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    cut = cut.crop(box)
    side = int(max(cut.size) * (1 + 2 * PAD))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(cut, ((side - cut.width) // 2, (side - cut.height) // 2))
    canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
    canvas.save(out)
    covered = sum(alpha.histogram()[128:]) / (w * h)
    return covered

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    for raw in sorted(glob.glob(os.path.join(here, "crew", "raw", "*.png"))):
        name = os.path.basename(raw)
        covered = matte(raw, os.path.join(here, "crew", name))
        flag = "" if 0.12 < covered < 0.7 else "  <-- check this one"
        print(f"{name}: character covers {covered:.0%} of the frame{flag}")
