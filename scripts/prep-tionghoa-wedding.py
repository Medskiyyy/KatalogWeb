"""Key the raw seri E images from Antigravity (_raw-e/) into tio-*.webp sources.

Run: python3 scripts/prep-tionghoa-wedding.py  then  python3 scripts/bake-tionghoa-scene.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-e"
DST = ROOT / "public/demo/tionghoa-cinematic"
W, H = 1080, 1920


def key(path, clear, solid):
    """Alpha from magenta excess m = min(r, b) - g: m >= clear is background, m <= solid is opaque."""
    rgb = Image.open(path).convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    alpha = Image.new("L", rgb.size, 255)
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            m = min(r, b) - g
            if m <= solid or abs(r - b) > 70:
                continue
            ap[x, y] = 0 if m >= clear else round(255 * (clear - m) / (clear - solid))
            px[x, y] = (r - m + solid, g, b - m + solid) if m > solid else (r, g, b)
    rgb.putalpha(alpha.filter(ImageFilter.GaussianBlur(0.5)))
    return rgb


def split(im, min_gap=12):
    """Split a keyed sheet into left-to-right pieces separated by empty columns."""
    a = im.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    w, h = im.size
    cols = [a.crop((x, 0, x + 1, h)).getbbox() is not None for x in range(w)]
    pieces, start, gap = [], None, 0
    for x, filled in enumerate(cols + [False] * min_gap):
        if filled:
            if start is None:
                start = x
            gap = 0
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                part = im.crop((start, 0, x - gap + 1, h))
                part = part.crop(part.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
                if part.width > 60:
                    pieces.append(part)
                start, gap = None, 0
    return pieces


def save(im, name):
    im.save(DST / f"tio-{name}.webp", "WEBP", quality=86, method=6)
    print(name, im.size)


def sky():
    src = Image.open(RAW / "e1-langit.png").convert("RGB")
    scaled = src.resize((W, round(src.height * W / src.width)), Image.LANCZOS)
    shift = 300
    canvas = Image.new("RGB", (W, H))
    canvas.paste(scaled.crop((0, shift, W, scaled.height)), (0, 0))
    filled = scaled.height - shift
    if filled < H:
        last = scaled.crop((0, scaled.height - 2, W, scaled.height)).resize((W, H - filled))
        canvas.paste(last, (0, filled))
    save(canvas, "langit-pagi")


def main():
    sky()
    for i, part in enumerate(split(key(RAW / "e2-bunga.png", clear=110, solid=45))):
        save(part, f"rumpun-{i}")
    for i, part in enumerate(split(key(RAW / "e3-rangkaian.png", clear=85, solid=50))):
        save(part, f"rangkaian-{'kiri' if i == 0 else 'kanan'}")


if __name__ == "__main__":
    main()
