"""Bake the Batak diorama layers: crop the moving ones to canvas boxes and render the poster.

Run: python3 scripts/prep-batak-pagi.py first, then python3 scripts/bake-batak-scene.py
(prints the dioBox values used in NikahBatakTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SRC = Path(__file__).resolve().parent.parent / "public/demo/batak-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920

PLACE = {
    "halaman": ("halaman-pagi", 0, 0, 1),
    "rumah": ("rumah-pagi", 0, 0, 1),
    "ulos-atap": ("ulos-atap", 0, 0, 1),
    "sopo-kiri": ("sopo-kiri-pagi", -68.4, 529.4, 1.034),
    "sopo-kanan": ("sopo-kanan-pagi", 634, 608, 0.947),
    "pohon-kiri": ("pohon-kiri", -170, -110, 0.5),
    "pohon-kanan": ("pohon-kanan", 815, -140, 0.5),
    "bunga-belakang": ("bunga-belakang", 0, 1300, 1),
    "bunga-depan": ("bunga-depan", 0, 1360, 1),
}


def load(name):
    return Image.open(SRC / f"btk-{name}.webp").convert("RGBA")


def bbox(im, pad=4):
    x0, y0, x1, y1 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))


def save(im, name):
    im.save(OUT / f"{name}.webp", "WEBP", quality=84, method=6)


def place(name, im, x, y, s):
    box = bbox(im)
    save(im.crop(box), name)
    return (round(x + box[0] * s, 1), round(y + box[1] * s, 1), round((box[2] - box[0]) * s, 1), round((box[3] - box[1]) * s, 1))


def main():
    OUT.mkdir(exist_ok=True)

    load("langit-pagi").convert("RGB").save(OUT / "langit.webp", "WEBP", quality=84, method=6)
    save(load("awan-pagi"), "awan")
    strip = load("ulos-strip")
    strip.crop(bbox(strip, pad=0)).rotate(90, expand=True).save(OUT / "ulos-v.webp", "WEBP", quality=84, method=6)

    boxes = {name: place(name, load(src), x, y, s) for name, (src, x, y, s) in PLACE.items()}

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")

    poster(boxes)


ORDER = ["sopo-kiri", "sopo-kanan", "halaman", "rumah", "ulos-atap", "pohon-kiri", "pohon-kanan", "bunga-belakang", "bunga-depan"]


def poster(boxes):
    canvas = Image.open(OUT / "langit.webp").convert("RGBA")
    awan = Image.open(OUT / "awan.webp").convert("RGBA").crop((0, 0, 1080, 500))
    canvas.alpha_composite(awan, (0, 400))
    for name in ORDER:
        x, y, w, h = boxes[name]
        im = Image.open(OUT / f"{name}.webp").convert("RGBA").resize((round(w), round(h)), Image.LANCZOS)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)))
        canvas.alpha_composite(layer)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)

    x0, y0, x1, y1, cut = 382, 1087, 698, 1343, 36
    octagon = [(x0 + cut, y0), (x1 - cut, y0), (x1, y0 + cut), (x1, y1 - cut), (x1 - cut, y1), (x0 + cut, y1), (x0, y1 - cut), (x0, y0 + cut)]
    mask = Image.new("L", (W, H))
    ImageDraw.Draw(mask).polygon(octagon, fill=255)
    glow = Image.new("RGBA", (W, H))
    draw = ImageDraw.Draw(glow)
    for r in range(220, 0, -4):
        t = r / 220
        draw.ellipse((540 - r * 1.4, 1215 - r, 540 + r * 1.4, 1215 + r), fill=(int(255 - 60 * t), int(196 - 90 * t), int(120 - 70 * t), 255))
    lit = canvas.copy()
    lit.paste(glow.filter(ImageFilter.GaussianBlur(6)), (0, 0), mask)
    lit.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "penutup.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
