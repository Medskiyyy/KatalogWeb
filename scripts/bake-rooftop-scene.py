"""Bake the rooftop diorama: size each layer to its canvas box and render the poster
(storefront thumbnail, festoon bulbs lit) and the closing backdrop.

Run: python3 scripts/prep-rooftop.py first, then python3 scripts/bake-rooftop-scene.py
(prints the dioBox values used in NikahRooftopTemplate.tsx)
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

SRC = Path(__file__).resolve().parent.parent / "public/demo/rooftop-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920

# name: (source, x, y, display width); height follows the source aspect
PLACE = {
    "pohon": ("pohon-pot", -40, 1098, 360),
    "gerbang": ("gerbang-bunga", 240, 998, 600),
    "bunga": ("bunga-depan", -132, 1600, 1344),
}
MIRROR = {"pohon-kanan": ("pohon", 760)}
# contact shadow under each standing object, as a fraction of its width: (left, right, height px)
SHADOW = {"pohon": (0.26, 0.74, 48), "gerbang": (0.02, 0.98, 64)}
# open circle of the moon gate, in gerbang source px (848 wide): x 175-676, y 145-678
HOLE = (175, 145, 676, 678)
ORDER = ["pohon", "pohon-kanan", "gerbang", "bunga"]

# festoon strands (canvas px): (x0, y0, x1, y1, sag, bulbs); mirrored in NikahRooftopTemplate.tsx
STRANDS = [(-40, 470, 1120, 430, 230, 15), (-40, 610, 1120, 650, 170, 13)]


def strand_points(x0, y0, x1, y1, sag, n):
    pts = []
    for i in range(n):
        t = (i + 0.5) / n
        pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)))
    return pts


def load(name):
    return Image.open(SRC / f"rft-{name}.webp").convert("RGBA")


def save(im, name, quality=84):
    im.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)


def dusk(im):
    """Pull the studio-lit props down to the blue hour: a touch darker and warmer."""
    rgb = ImageEnhance.Brightness(im.convert("RGB")).enhance(0.9)
    r, g, b = rgb.split()
    rgb = Image.merge("RGB", (r, g.point(lambda v: v * 0.97), b.point(lambda v: v * 0.9)))
    rgb.putalpha(im.getchannel("A"))
    return rgb


def grounded(im, left, right, depth):
    """Add a soft contact shadow under the base; the canvas grows downward so it can spill."""
    pad = depth
    out = Image.new("RGBA", (im.width, im.height + pad))
    shadow = Image.new("RGBA", out.size)
    ImageDraw.Draw(shadow).ellipse(
        (im.width * left, im.height - depth * 0.4, im.width * right, im.height + depth * 0.45), fill=(20, 13, 8, 235)
    )
    out.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(depth / 4)))
    out.alpha_composite(im)
    return out


def main():
    OUT.mkdir(exist_ok=True)
    load("kota").convert("RGB").save(OUT / "kota.webp", "WEBP", quality=84, method=6)

    boxes = {}
    for name, (src, x, y, w) in PLACE.items():
        im = load(src)
        h = w * im.height / im.width
        im = dusk(im.resize((round(w), round(h)), Image.LANCZOS))
        if name in SHADOW:
            im = grounded(im, *SHADOW[name])
        save(im, name)
        boxes[name] = (x, y, w, round(im.height, 1))
    for name, (base, x) in MIRROR.items():
        _, y, w, h = boxes[base]
        boxes[name] = (x, y, w, h)

    gx, gy, gw, _ = boxes["gerbang"]
    k = gw / 848
    x0, y0, x1, y1 = HOLE
    boxes["panel"] = (round(gx + x0 * k), round(gy + y0 * k), round((x1 - x0) * k), round((y1 - y0) * k))

    # the skyline band (towers down to the glass rail) for the night backdrop behind the timeline
    Image.open(OUT / "kota.webp").crop((0, 860, W, 1330)).save(OUT / "skyline.webp", "WEBP", quality=82, method=6)

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")
    poster(boxes)


def poster(boxes):
    canvas = Image.open(OUT / "kota.webp").convert("RGBA")

    glow = Image.new("RGBA", (W, H))
    wire = ImageDraw.Draw(canvas)
    gd = ImageDraw.Draw(glow)
    for x0, y0, x1, y1, sag, n in STRANDS:
        line = strand_points(x0, y0, x1, y1, sag, 60)
        wire.line(line, fill=(40, 32, 28, 255), width=2)
        for x, y in strand_points(x0, y0, x1, y1, sag, n):
            gd.ellipse((x - 26, y - 20, x + 26, y + 32), fill=(255, 196, 110, 90))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(14)))
    bulbs = ImageDraw.Draw(canvas)
    for x0, y0, x1, y1, sag, n in STRANDS:
        for x, y in strand_points(x0, y0, x1, y1, sag, n):
            bulbs.ellipse((x - 7, y + 2, x + 7, y + 20), fill=(255, 232, 170, 255))

    for name in ORDER:
        x, y, w, h = boxes[name]
        im = Image.open(OUT / f"{name.replace('-kanan', '')}.webp").convert("RGBA")
        if name.endswith("-kanan"):
            im = ImageOps.mirror(im)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)))
        canvas.alpha_composite(layer)
    small = canvas.convert("RGB").resize((540, 960), Image.LANCZOS)
    small.save(OUT / "poster.webp", "WEBP", quality=82, method=6)
    small.save(OUT / "penutup.webp", "WEBP", quality=82, method=6)
    _ = math


if __name__ == "__main__":
    main()
