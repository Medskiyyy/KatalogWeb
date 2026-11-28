"""Bake the Batak diorama layers: merge the static sky and lake, crop the moving ones to canvas boxes.

Run: python3 scripts/bake-batak-scene.py  (prints the dioBox values used in NikahBatakTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SRC = Path(__file__).resolve().parent.parent / "public/demo/batak-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920

PLACE = {
    "halaman": (0, 0, 1),
    "rumah": (0, 0, 1),
    "sopo-kiri": (-68.4, 529.4, 1.034),
    "sopo-kanan": (634, 608, 0.947),
    "hariara-kiri": (-240, -40, 1),
    "hariara-kanan": (700, -60, 1),
    "bunga-belakang": (0, 1300, 1),
    "bunga-depan": (0, 1360, 1),
    "ulupaung": (424.5, 493, 0.55),
}

OBOR = {"obor": (130, 1180), "obor-b": (850, 1190)}
OBOR_H = 380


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

    langit = load("langit")
    langit.alpha_composite(load("danau"))
    langit.convert("RGB").save(OUT / "langit.webp", "WEBP", quality=84, method=6)
    save(load("awan-jalan"), "awan")
    strip = load("ulos-strip")
    strip.crop(bbox(strip, pad=0)).rotate(90, expand=True).save(OUT / "ulos-v.webp", "WEBP", quality=84, method=6)

    boxes = {name: place(name, load(name), *spec) for name, spec in PLACE.items()}

    for name, (x, y) in OBOR.items():
        off, on = load(name), load(f"{name}-nyala")
        box = bbox(Image.alpha_composite(off, on))
        save(off.crop(box), name)
        save(on.crop(box), f"{name}-nyala")
        s = OBOR_H / off.height
        cx = x + 50
        boxes[name] = (round(cx - (off.width / 2 - box[0]) * s, 1), round(y + box[1] * s, 1), round((box[2] - box[0]) * s, 1), round((box[3] - box[1]) * s, 1))

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")

    poster(boxes)


ORDER = ["sopo-kiri", "sopo-kanan", "halaman", "ulupaung", "rumah", "obor", "obor-b", "hariara-kiri", "hariara-kanan", "bunga-belakang", "bunga-depan"]


def poster(boxes):
    canvas = Image.open(OUT / "langit.webp").convert("RGBA")
    awan = Image.open(OUT / "awan.webp").convert("RGBA").crop((0, 0, 1080, 500))
    canvas.alpha_composite(awan, (0, 400))
    for name in ORDER:
        x, y, w, h = boxes[name]
        file = f"{name}-nyala" if name.startswith("obor") else name
        im = Image.open(OUT / f"{file}.webp").convert("RGBA").resize((round(w), round(h)), Image.LANCZOS)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)), im)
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
