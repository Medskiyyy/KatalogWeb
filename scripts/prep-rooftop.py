"""Key the raw Antigravity rooftop images and draw the brass lift doors.

Reads _raw-rooftop/*.png (git-excluded) and writes public/demo/rooftop-cinematic/rft-*.webp.
Run: python3 scripts/prep-rooftop.py, then python3 scripts/bake-rooftop-scene.py
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-rooftop"
OUT = ROOT / "public/demo/rooftop-cinematic"
W, H = 1080, 1920


def save(im, name, quality=86):
    im.save(OUT / f"rft-{name}.webp", "WEBP", quality=quality, method=6)


def key_blue(name, solid=40, clear=110):
    """Blue-screen key: background by how far blue beats both red and green; the subjects
    (white flowers, greenery, warm lights, black planter) carry no blue, so spill drops to
    the brighter of red and green."""
    im = Image.open(RAW / f"{name}.png").convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            m = b - max(r, g)
            a = max(0, min(255, int((clear - m) * 255 / (clear - solid))))
            if m > 0:
                b = max(r, g)
            px[x, y] = (r, g, b, a)
    alpha = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(alpha)
    return im.crop(alpha.point(lambda a: 255 if a > 10 else 0).getbbox())


def langit():
    im = Image.open(RAW / "kota-rooftop.png").convert("RGB")
    big = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    save(big.crop((0, 0, W, H)), "kota", quality=84)


def pintu_lift():
    """Brushed champagne-brass lift doors with an engraved art deco sunburst, drawn rather than
    generated: a fine vertical grain over a soft sheen, then every engraved line is cut as a dark
    groove with a light lip beside it."""
    rnd = random.Random(7)
    grain = Image.effect_noise((W // 2, H // 8), 60).resize((W, H), Image.BICUBIC)
    grain = grain.filter(ImageFilter.GaussianBlur((0.4, 18)))
    sheen = Image.linear_gradient("L").rotate(90, expand=True).resize((W, H))
    base = Image.new("RGB", (W, H))
    bp, gp, sp = base.load(), grain.load(), sheen.load()
    lo, hi = (150, 112, 62), (236, 206, 150)
    for y in range(H):
        for x in range(W):
            # sheen peaks a third of the way across each door
            u = (x % (W // 2)) / (W // 2)
            t = 0.55 + 0.35 * math.cos((u - 0.32) * math.pi * 1.6) + (gp[x, y] - 128) / 900
            t = max(0.0, min(1.0, t - 0.12 * (y / H)))
            bp[x, y] = tuple(round(lo[i] + (hi[i] - lo[i]) * t) for i in range(3))

    groove = Image.new("L", (W, H), 0)
    lip = Image.new("L", (W, H), 0)
    gd, ld = ImageDraw.Draw(groove), ImageDraw.Draw(lip)

    def cut(points, width=3):
        gd.line(points, fill=255, width=width)
        ld.line([(x - 1, y - 1) for x, y in points], fill=255, width=max(1, width - 1))

    for side in (0, 1):
        x0 = side * W // 2
        m = 46
        L, R, T, B = x0 + m, x0 + W // 2 - m, 120, H - 120
        cut([(L, T), (R, T), (R, B), (L, B), (L, T)], 4)
        cut([(L + 22, T + 22), (R - 22, T + 22), (R - 22, B - 22), (L + 22, B - 22), (L + 22, T + 22)], 2)
        # sunburst fan rising from the bottom centre seam of the pair
        cx, cy = W // 2, B - 22
        for k in range(4):
            r = 230 + k * 150
            box = (cx - r, cy - r, cx + r, cy + r)
            start, end = (180, 270) if side == 0 else (270, 360)
            gd.arc(box, start, end, fill=255, width=3)
            ld.arc((box[0] - 1, box[1] - 1, box[2] - 1, box[3] - 1), start, end, fill=255, width=2)
        for a in range(0, 91, 10):
            ang = math.radians(180 + a if side == 0 else 270 + a)
            r0, r1 = 230, 680
            p0 = (cx + r0 * math.cos(ang), cy + r0 * math.sin(ang))
            p1 = (cx + r1 * math.cos(ang), cy + r1 * math.sin(ang))
            if L + 22 <= p1[0] <= R - 22 or True:
                cut([p0, p1], 2)
        # stepped chevrons near the top
        for k in range(5):
            y = T + 90 + k * 46
            mid = x0 + W // 4
            cut([(L + 60 + k * 26, y + 60), (mid, y), (R - 60 - k * 26, y + 60)], 2)

    # keep the engravings inside each door's inner frame
    clip = Image.new("L", (W, H), 0)
    cd = ImageDraw.Draw(clip)
    for side in (0, 1):
        x0 = side * W // 2
        cd.rectangle((x0 + 44, 118, x0 + W // 2 - 44, H - 118), fill=255)
    groove = ImageChops.multiply(groove, clip).filter(ImageFilter.GaussianBlur(0.8))
    lip = ImageChops.multiply(lip, clip).filter(ImageFilter.GaussianBlur(0.8))

    dark = Image.new("RGB", (W, H), (78, 54, 24))
    light = Image.new("RGB", (W, H), (255, 240, 205))
    out = Image.composite(light, base, lip.point(lambda v: v * 0.55))
    out = Image.composite(dark, out, groove.point(lambda v: v * 0.75))
    # the seam between the two doors
    sd = ImageDraw.Draw(out)
    sd.rectangle((W // 2 - 2, 0, W // 2 + 1, H), fill=(52, 36, 16))
    out.crop((0, 0, W // 2 + 2, H)).save(OUT / "rft-lift-kiri.webp", "WEBP", quality=84, method=6)
    out.crop((W // 2 - 2, 0, W, H)).save(OUT / "rft-lift-kanan.webp", "WEBP", quality=84, method=6)
    _ = rnd
    return out


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    langit()
    for name in ("gerbang-bunga", "pohon-pot", "bunga-depan"):
        save(key_blue(name), name)
    pintu_lift()
