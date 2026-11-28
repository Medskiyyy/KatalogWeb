"""Key the raw seri E images from Antigravity (_raw-e/) into tio-*.webp sources.

Run: python3 scripts/prep-tionghoa-wedding.py  then  python3 scripts/bake-tionghoa-scene.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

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


def key_glow(path, clear=110, solid=45, step=14, seed=70):
    """Magenta key plus a flood over the smooth background gradient that a golden glow tinted."""
    im = key(path, clear, solid)
    rgb = Image.open(path).convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    seen = bytearray(w * h)
    stack = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    stack += [(x, y) for y in range(0, h, 2) for x in range(0, w, 2) if min(px[x, y][0], px[x, y][2]) - px[x, y][1] > seed]
    for x, y in stack:
        seen[y * w + x] = 1
    while stack:
        x, y = stack.pop()
        r, g, b = px[x, y]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                nr, ng, nb = px[nx, ny]
                if abs(nr - r) + abs(ng - g) + abs(nb - b) < step:
                    seen[ny * w + nx] = 1
                    stack.append((nx, ny))
    bg = Image.frombytes("L", (w, h), bytes(seen)).point(lambda v: 255 if v else 0)
    bg = bg.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    alpha = Image.eval(bg, lambda v: 255 - v)
    im.putalpha(ImageChops.darker(im.getchannel("A"), alpha))
    return im


def split_rows(im, min_gap=12):
    rotated = im.transpose(Image.ROTATE_90)
    return [p.transpose(Image.ROTATE_270) for p in split(rotated, min_gap)]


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


def save(im, name, max_w=None):
    if max_w and im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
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

    save(split(key_glow(RAW / "e4-yuanyang.png", seed=40))[0], "yuanyang", 640)
    save(split(key(RAW / "e5-kain-merah.png", clear=110, solid=45))[0], "kain-merah", 720)

    teapot, group = split(key(RAW / "e6-teh.png", clear=110, solid=45))
    save(teapot, "teko", 420)
    cups, tray = split_rows(group)
    for i, cup in enumerate(split(cups)):
        save(cup, f"cangkir-{i}", 200)
    save(tray, "nampan", 520)

    lid, base = split_rows(key_glow(RAW / "e7-kotak.png", step=7))
    save(lid, "kotak-tutup", 600)
    save(base, "kotak-badan", 600)

    door = Image.open(RAW / "e8-pintu.png").convert("RGB").crop((40, 40, 728, 1300))
    scale = max(W / door.width, H / door.height)
    door = door.resize((round(door.width * scale), round(door.height * scale)), Image.LANCZOS)
    left, top = (door.width - W) // 2, (door.height - H) // 2
    door = door.crop((left, top, left + W, top + H))
    save(door.crop((0, 0, W // 2, H)), "pintu-kiri")
    save(door.crop((W // 2, 0, W, H)), "pintu-kanan")


if __name__ == "__main__":
    main()
