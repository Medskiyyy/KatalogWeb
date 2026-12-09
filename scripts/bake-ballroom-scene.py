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
    "lampu-tengah": ("lampu-kristal", 310, -190, 460),
    "tirai": ("tirai", -270, -20, 518),
    "bunga-tinggi": ("bunga-tinggi", -120, 980, 591),
    "bunga-rendah": ("bunga-rendah", 640, 1448, 560),
    "papan": ("papan-sambutan", 636, 914, 340),
}
# lettering area on the welcome sign board, in papan-sambutan source px (527 wide): above its roses
SIGN_TEXT = (120, 130, 500, 500)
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

    save(load("kelopak-sheet"), "kelopak", quality=88)

    kado = load("kado")
    lid_edge = 527
    save(kado.crop((0, 0, kado.width, lid_edge + 2)).resize((366, round((lid_edge + 2) / 2)), Image.LANCZOS), "kado-tutup", quality=88)
    body = kado.crop((0, lid_edge - 12, kado.width, kado.height))
    save(body.resize((366, round(body.height / 2)), Image.LANCZOS), "kado-badan", quality=88)

    px_, py_, pw_, _ = boxes["papan"]
    k = pw_ / 527
    x0, y0, x1, y1 = SIGN_TEXT
    boxes["papan-teks"] = (round(px_ + x0 * k), round(py_ + y0 * k), round((x1 - x0) * k), round((y1 - y0) * k))

    for name, b in boxes.items():
        print(f"{name}: dioBox{b}")

    poster(boxes)


ORDER = ["lampu", "lampu-kanan", "lampu-tengah", "tirai", "tirai-kanan", "papan", "bunga-tinggi", "bunga-rendah"]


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
    sign_lettering(canvas, boxes["papan-teks"])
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


def sign_lettering(canvas, box):
    """Demo names on the welcome sign for the storefront thumbnail (the page writes the real ones)."""
    from PIL import ImageFont

    x, y, w, h = box
    draw = ImageDraw.Draw(canvas)
    serif = "/usr/share/fonts/truetype/dejavu/DejaVuSerifCondensed-Italic.ttf"
    lines = [("Selamat datang", 20, (138, 108, 54)), ("Arya", 54, (37, 39, 42)), ("&", 34, (184, 151, 90)), ("Kirana", 54, (37, 39, 42))]
    cy = y + h * 0.12
    for text, size, color in lines:
        font = ImageFont.truetype(serif, size)
        tw = draw.textlength(text, font=font)
        draw.text((x + (w - tw) / 2, cy), text, font=font, fill=color)
        cy += size * 1.25


if __name__ == "__main__":
    main()
