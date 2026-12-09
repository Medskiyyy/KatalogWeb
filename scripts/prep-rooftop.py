"""Key the raw Antigravity rooftop images and split the brass lift doors.

Reads _raw-rooftop/*.png (git-excluded) and writes public/demo/rooftop-cinematic/rft-*.webp.
Run: python3 scripts/prep-rooftop.py, then python3 scripts/bake-rooftop-scene.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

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
    """Split the closed brass lift doors at their seam (x 376-378 in the 756 px source) into the
    two panels that slide apart at the gate."""
    im = Image.open(RAW / "pintu-lift.png").convert("RGB")
    im.crop((0, 0, 379, im.height)).save(OUT / "rft-lift-kiri.webp", "WEBP", quality=86, method=6)
    im.crop((376, 0, im.width, im.height)).save(OUT / "rft-lift-kanan.webp", "WEBP", quality=86, method=6)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    langit()
    for name in ("gerbang-bunga", "pohon-pot", "bunga-depan"):
        save(key_blue(name), name)
    pintu_lift()
