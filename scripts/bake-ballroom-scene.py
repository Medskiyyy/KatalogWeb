"""Bake the Grand Ballroom diorama: size each layer to its canvas box, split the gift box,
and render the poster (storefront thumbnail) and the closing backdrop.

Run: python3 scripts/prep-ballroom.py first, then python3 scripts/bake-ballroom-scene.py
(prints the dioBox values used in NikahBallroomTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

SRC = Path(__file__).resolve().parent.parent / "public/demo/ballroom-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920

# name: (source, x, y, display width); height follows the source aspect
PLACE = {
    "lampu": ("lampu-kristal", 120, -110, 260),
    "tirai": ("tirai", -270, -20, 518),
    "bunga-tinggi": ("bunga-tinggi", -120, 980, 591),
    "bunga-rendah": ("bunga-rendah", 640, 1448, 560),
}
MIRROR = {"lampu-kanan": ("lampu", W - 120 - 260), "tirai-kanan": ("tirai", W + 270 - 518)}
PANEL = (452, 915, 176, 309)


def load(name):
    return Image.open(SRC / f"blr-{name}.webp").convert("RGBA")


def save(im, name, quality=84):
    im.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)


def main():
    OUT.mkdir(exist_ok=True)
    load("ruang").convert("RGB").save(OUT / "ruang.webp", "WEBP", quality=84, method=6)

    boxes = {}
    for name, (src, x, y, w) in PLACE.items():
        im = load(src)
        h = w * im.height / im.width
        save(im.resize((round(w), round(h)), Image.LANCZOS), name)
        boxes[name] = (x, y, w, round(h, 1))
    for name, (base, x) in MIRROR.items():
        _, y, w, h = boxes[base]
        boxes[name] = (x, y, w, h)

    strand = load("untaian-kristal")
    save(strand.resize((24, round(24 * strand.height / strand.width)), Image.LANCZOS), "untaian", quality=88)
    save(load("kelopak-sheet"), "kelopak", quality=88)

    kado = load("kado")
    lid_edge = 527
    save(kado.crop((0, 0, kado.width, lid_edge + 2)).resize((366, round((lid_edge + 2) / 2)), Image.LANCZOS), "kado-tutup", quality=88)
    body = kado.crop((0, lid_edge - 12, kado.width, kado.height))
    save(body.resize((366, round(body.height / 2)), Image.LANCZOS), "kado-badan", quality=88)

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")

    poster(boxes)


ORDER = ["lampu", "lampu-kanan", "tirai", "tirai-kanan", "bunga-tinggi", "bunga-rendah"]


def poster(boxes):
    canvas = Image.open(OUT / "ruang.webp").convert("RGBA")
    for name in ORDER:
        x, y, w, h = boxes[name]
        file = name.replace("-kanan", "")
        im = Image.open(OUT / f"{file}.webp").convert("RGBA").resize((round(w), round(h)), Image.LANCZOS)
        if name.endswith("-kanan"):
            im = ImageOps.mirror(im)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)))
        canvas.alpha_composite(layer)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)

    x, y, w, h = PANEL
    mask = Image.new("L", (W, H))
    draw = ImageDraw.Draw(mask)
    draw.rectangle((x, y + w / 2, x + w, y + h), fill=255)
    draw.ellipse((x, y, x + w, y + w), fill=255)
    glow = Image.new("RGBA", (W, H))
    gd = ImageDraw.Draw(glow)
    cx, cy = x + w / 2, y + h * 0.55
    for r in range(200, 0, -4):
        t = r / 200
        gd.ellipse((cx - r, cy - r * 1.6, cx + r, cy + r * 1.6), fill=(255, round(246 - 30 * t), round(226 - 60 * t), 255))
    lit = canvas.copy()
    lit.paste(glow.filter(ImageFilter.GaussianBlur(8)), (0, 0), mask)
    lit.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "penutup.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
