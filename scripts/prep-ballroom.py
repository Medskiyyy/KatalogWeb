"""Key the raw Antigravity ballroom images into clean RGBA layers.

Reads _raw-ballroom/*.png (git-excluded) and writes public/demo/ballroom-cinematic/blr-*.webp.
Run: python3 scripts/prep-ballroom.py, then python3 scripts/bake-ballroom-scene.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-ballroom"
OUT = ROOT / "public/demo/ballroom-cinematic"
W, H = 1080, 1920


def save(im, name):
    im.save(OUT / f"blr-{name}.webp", "WEBP", quality=86, method=6)


def key(name, solid=22, clear=58, warm_only=False):
    """Magenta-hue key: any pixel whose red and blue both clearly beat green is background,
    so pink petals and gold stay opaque.

    warm_only: for subjects with no pink at all (gold drape, clear crystal), where Antigravity
    left a dusty rose or maroon background instead of pure magenta: anything whose blue beats
    its green is background, since gold, ivory and crystal highlights all have blue <= green."""
    im = Image.open(RAW / f"{name}.png").convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            if warm_only:
                m = min(r - g, (b - g) * 2.5)
            else:
                m = min(r, b) - g - 0.5 * abs(r - b)
            a = max(0, min(255, int((clear - m) * 255 / (clear - solid))))
            spill = min(r, b) - g
            if spill > 0:
                r -= spill
                b -= spill
            px[x, y] = (r, g, b, a)
    alpha = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(alpha)
    return im.crop(alpha.point(lambda a: 255 if a > 10 else 0).getbbox())


def key_blue(name, solid=40, clear=110):
    """Blue-screen key for the welcome sign (ivory board, gold easel, white and blush roses, none of
    them blue): background by how far blue beats red and green, spill pulled to the brighter of them."""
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


def ruang():
    im = Image.open(RAW / "ruang.png").convert("RGB")
    big = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    save(big.crop((0, 0, W, H)), "ruang")


def kelopak():
    im = key("kelopak")
    alpha = im.getchannel("A")
    cols = [any(alpha.getpixel((x, y)) > 20 for y in range(0, im.height, 2)) for x in range(im.width)]
    spans, start = [], None
    for x, on in enumerate(cols + [False]):
        if on and start is None:
            start = x
        elif not on and start is not None:
            if x - start > 20:
                spans.append((start, x))
            start = None
    sheet = Image.new("RGBA", (128 * len(spans), 128))
    for i, (x0, x1) in enumerate(spans):
        cell = im.crop((x0, 0, x1, im.height))
        cell = cell.crop(cell.getchannel("A").getbbox())
        cell.thumbnail((116, 116), Image.LANCZOS)
        sheet.alpha_composite(cell, (i * 128 + (128 - cell.width) // 2, (128 - cell.height) // 2))
    save(sheet, "kelopak-sheet")


def tirai_tutup():
    """Split the closed velvet curtain at its centre seam into two cover panels; the right
    panel starts a few pixels left of the seam so it overlaps the left one when drawn on top."""
    im = Image.open(RAW / "tirai-tutup.png").convert("RGB")
    seam = im.width // 2
    im.crop((0, 0, seam + 3, im.height)).save(OUT / "blr-tirai-tutup-kiri.webp", "WEBP", quality=84, method=6)
    im.crop((seam - 3, 0, im.width, im.height)).save(OUT / "blr-tirai-tutup-kanan.webp", "WEBP", quality=84, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    ruang()
    for name in ("lampu-kristal", "tirai"):
        save(key(name, solid=8, clear=30, warm_only=True), name)
    for name in ("bunga-tinggi", "bunga-rendah", "kado"):
        save(key(name), name)
    kelopak()
    save(key_blue("papan-sambutan"), "papan-sambutan")
    tirai_tutup()
