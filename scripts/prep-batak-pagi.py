"""Turn the Batak diorama from a dusk scene into a morning one.

Reads the raw Antigravity images in _raw-batak-pagi/ plus the existing btk-* layers and writes:
  btk-langit-pagi.webp  sky + Lake Toba, horizon at y 1000 (replaces btk-langit + btk-danau)
  btk-pohon-kiri.webp, btk-pohon-kanan.webp  keyed leafy trees (replace the hariara)
  btk-rumah-pagi.webp   Rumah Bolon without the singa-singa heads, gorga brightened
  btk-ulos-atap.webp    ulos laid over the gable peak (replaces the Ulu Paung)
  btk-awan-pagi.webp    the drifting cloud band regraded to daylight white
  btk-sopo-kiri-pagi.webp, btk-sopo-kanan-pagi.webp, btk-halaman-pagi.webp  dusk layers lifted to daylight

Run: python3 scripts/prep-batak-pagi.py, then python3 scripts/bake-batak-scene.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "_raw-batak-pagi"
SRC = ROOT / "public/demo/batak-cinematic"
W, H = 1080, 1920
HORIZON = 1000


def save(im, name):
    im.save(SRC / f"btk-{name}.webp", "WEBP", quality=86, method=6)


def langit():
    raw = Image.open(RAW / "langit-danau.png").convert("RGB")
    s = W / raw.width
    big = raw.resize((W, round(raw.height * s)), Image.LANCZOS)
    raw_horizon = 963
    top = round(raw_horizon * s) - HORIZON
    out = Image.new("RGB", (W, H))
    out.paste(big.crop((0, top, W, min(big.height, top + H))), (0, 0))
    filled = big.height - top
    if filled < H:
        band = big.crop((0, big.height - 40, W, big.height)).resize((W, H - filled))
        out.paste(band, (0, filled))
    out = ImageEnhance.Color(out).enhance(0.9)
    save(out, "langit-pagi")


def key_magenta(im):
    im = im.convert("RGBA")
    px = im.load()
    kr, kg, kb = 240, 60, 240
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]
            dist = math.sqrt((r - kr) ** 2 + (g - kg) ** 2 * 1.4 + (b - kb) ** 2)
            a = max(0, min(255, int((dist - 70) * 255 / 90)))
            spill = min(r, b) - g
            if spill > 0:
                r -= spill
                b -= spill
            px[x, y] = (r, g, b, a)
    alpha = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    im.putalpha(alpha)
    return im


def pohon():
    for side in ("kiri", "kanan"):
        im = key_magenta(Image.open(RAW / f"pohon-{side}.png"))
        im = ImageEnhance.Color(im).enhance(0.82)
        save(im.crop(im.getchannel("A").getbbox()), f"pohon-{side}")


def rumah():
    im = Image.open(SRC / "btk-rumah.webp").convert("RGBA")
    px, src = im.load(), im.copy().load()

    def patch(x0, x1, y0, y1, dx, dy, cut, left):
        for y in range(y0, y1):
            for x in range(x0, x1):
                outside = x < cut if left else x >= cut
                px[x, y] = (0, 0, 0, 0) if outside else src[x + dx, y + dy]

    patch(230, 312, 1316, 1370, 0, -56, 255, True)
    patch(272, 342, 1368, 1416, 64, 0, 300, True)
    patch(768, 850, 1316, 1370, 0, -56, 828, False)
    patch(740, 810, 1368, 1416, -64, 0, 780, False)

    alpha = im.getchannel("A")
    rgb = im.convert("RGB")
    rgb = rgb.point(lambda v: round(255 * (v / 255) ** 0.8))
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb = ImageEnhance.Color(rgb).enhance(1.12)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    save(out, "rumah-pagi")


def ulos_atap():
    strip = Image.open(SRC / "btk-ulos-strip.webp").convert("RGBA").crop((0, 20, 1125, 220))
    bw, length, fringe = 54, 300, 18
    band = strip.resize((length, bw), Image.LANCZOS)
    tail = Image.new("RGBA", (fringe, bw))
    draw = ImageDraw.Draw(tail)
    for i in range(0, bw, 4):
        color = (239, 231, 218, 255) if (i // 4) % 2 == 0 else (163, 35, 42, 255)
        draw.line([(0, i + 1), (fringe - 1 - (i % 3) * 2, i + 1)], fill=color, width=2)
    cloth = Image.new("RGBA", (length + fringe, bw))
    cloth.alpha_composite(band)
    cloth.alpha_composite(tail, (length, 0))
    folds = Image.new("RGBA", cloth.size)
    fd = ImageDraw.Draw(folds)
    for x in range(0, length, 46):
        fd.rectangle([x, 0, x + 10, bw], fill=(20, 8, 10, 40))
    folds = folds.filter(ImageFilter.GaussianBlur(6))
    cloth = Image.alpha_composite(cloth, Image.composite(folds, Image.new("RGBA", cloth.size), cloth.getchannel("A")))

    def lay(pivot, direction):
        n = math.hypot(*direction)
        dx, dy = direction[0] / n, direction[1] / n
        nx, ny = -dy, dx
        px_, py_ = pivot
        coeffs = (dx, dy, -(px_ * dx + py_ * dy), nx, ny, bw / 2 - (px_ * nx + py_ * ny))
        return cloth.transform((W, H), Image.AFFINE, coeffs, Image.BICUBIC)

    layer = Image.new("RGBA", (W, H))
    layer.alpha_composite(lay((552, 636), (-180, 280)))
    layer.alpha_composite(lay((528, 636), (180, 280)))
    shadow = Image.new("RGBA", (W, H), (25, 10, 12, 0))
    shadow.putalpha(layer.getchannel("A").point(lambda a: int(a * 0.45)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(5))
    out = Image.new("RGBA", (W, H))
    out.alpha_composite(shadow, (4, 8))
    out.alpha_composite(layer)
    save(out, "ulos-atap")


def siang(name):
    im = Image.open(SRC / f"btk-{name}.webp").convert("RGBA")
    alpha = im.getchannel("A")
    rgb = im.convert("RGB").point(lambda v: round(255 * (v / 255) ** 0.78))
    r, g, b = rgb.split()
    rgb = Image.merge("RGB", (r.point(lambda v: min(255, v + 8)), g.point(lambda v: min(255, v + 4)), b.point(lambda v: max(0, v - 6))))
    rgb = ImageEnhance.Color(rgb).enhance(1.1)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    save(out, f"{name}-pagi")


def awan():
    im = Image.open(SRC / "btk-awan-jalan.webp").convert("RGBA")
    alpha = im.getchannel("A")
    gray = ImageEnhance.Color(im.convert("RGB")).enhance(0.15)
    gray = gray.point(lambda v: min(255, round(v * 0.55 + 125)))
    tint = Image.new("RGB", im.size, (236, 244, 252))
    out = Image.blend(gray, tint, 0.25).convert("RGBA")
    out.putalpha(alpha.point(lambda a: int(a * 0.85)))
    save(out, "awan-pagi")


if __name__ == "__main__":
    langit()
    pohon()
    rumah()
    ulos_atap()
    awan()
    for name in ("sopo-kiri", "sopo-kanan", "halaman"):
        siang(name)
