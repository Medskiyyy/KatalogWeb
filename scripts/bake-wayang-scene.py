"""Bake the wayang diorama layers: apply the colour grade, merge static layers, crop moving ones.

Run: python3 scripts/bake-wayang-scene.py  (prints the crop boxes used in NikahWayangTemplate.tsx)
"""
from pathlib import Path

from PIL import Image, ImageChops

SRC = Path(__file__).resolve().parent.parent / "public/demo/wayang-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920


def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def sepia(a):
    r = 1 - a
    return [
        [0.393 + 0.607 * r, 0.769 - 0.769 * r, 0.189 - 0.189 * r],
        [0.349 - 0.349 * r, 0.686 + 0.314 * r, 0.168 - 0.168 * r],
        [0.272 - 0.272 * r, 0.534 - 0.534 * r, 0.131 + 0.869 * r],
    ]


def saturate(s):
    return [
        [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
    ]


def affine(m, off=0.0):
    return (m, [off, off, off])


def chain(*steps):
    m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    o = [0.0, 0.0, 0.0]
    for sm, so in steps:
        m = mat_mul(sm, m)
        o = [sum(sm[i][k] * o[k] for k in range(3)) + so[i] for i in range(3)]
    return tuple(v for i in range(3) for v in (*m[i], o[i] * 255))


def contrast(c):
    return affine([[c, 0, 0], [0, c, 0], [0, 0, c]], 0.5 - 0.5 * c)


def brightness(b):
    return affine([[b, 0, 0], [0, b, 0], [0, 0, b]])


GRADE = [affine(sepia(0.45)), affine(saturate(1.1)), contrast(1.06)]
GRADE_M = chain(*GRADE)
FAR_M = chain(*GRADE, contrast(0.9), brightness(1.03))


def load(name):
    return Image.open(SRC / f"{name}.webp").convert("RGBA")


def grade(im, matrix=GRADE_M):
    rgb = im.convert("RGB").convert("RGB", matrix)
    rgb.putalpha(im.getchannel("A"))
    return rgb


def column(stops, alpha_only=False):
    col = Image.new("RGBA", (1, H))
    px = col.load()
    for y in range(H):
        t = y / (H - 1)
        for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
            if p0 <= t <= p1:
                f = 0 if p1 == p0 else (t - p0) / (p1 - p0)
                px[0, y] = tuple(round(c0[i] + (c1[i] - c0[i]) * f) for i in range(4))
                break
        else:
            px[0, y] = stops[-1][1] if t > stops[-1][0] else stops[0][1]
    return col.resize((W, H))


def radial_glow():
    small = Image.new("RGBA", (216, 384))
    px = small.load()
    for y in range(384):
        for x in range(216):
            dx = (x / 215 - 0.5) / 0.42
            dy = (y / 383 - 0.44) / 0.22
            d = (dx * dx + dy * dy) ** 0.5
            a = 0.5 - 0.3 * d / 0.55 if d < 0.55 else max(0.0, 0.2 * (1 - (d - 0.55) / 0.45))
            px[x, y] = (255, 240, 205, round(a * 255))
    return small.resize((W, H), Image.BICUBIC)


def save(im, name, box=None):
    if box:
        im = im.crop(box)
    im.save(OUT / f"{name}.webp", "WEBP", quality=84, method=6)
    return box


def bbox(im, pad=4):
    x0, y0, x1, y1 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))


def ragged_edge(size, edge=425, depth=110, feather=46, y0=140):
    """Replace the straight vertical cut on dio2-tajuk-kiri with a soft, uneven leaf edge."""
    import math

    w, h = size
    mask = Image.new("L", size, 255)
    px = mask.load()
    for y in range(y0, h):
        n = 0.5 + 0.3 * math.sin(y / 37) + 0.2 * math.sin(y / 13 + 1.7)
        e = edge - depth * n * min(1, (y - y0) / 60)
        for x in range(int(e - feather), w):
            px[x, y] = max(0, min(255, round(255 * (e - x) / feather)))
    return mask


def main():
    OUT.mkdir(exist_ok=True)

    langit = grade(load("dio2-langit"))
    langit.alpha_composite(radial_glow())
    warm = column([
        (0.0, (120, 84, 52, 140)),
        (0.28, (150, 112, 76, 64)),
        (0.48, (255, 255, 255, 0)),
        (1.0, (255, 255, 255, 0)),
    ])
    white = Image.new("RGBA", (W, H), (255, 255, 255, 255))
    tint = Image.alpha_composite(white, warm).convert("RGB")
    save(ImageChops.multiply(langit.convert("RGB"), tint).convert("RGBA"), "langit")

    darat = Image.new("RGBA", (W, H))
    darat.alpha_composite(grade(load("dio2-gunung"), FAR_M))
    hutan = grade(load("dio2-hutan"), FAR_M)
    mask = column([(0.0, (0, 0, 0, 255)), (0.70, (0, 0, 0, 255)), (0.77, (0, 0, 0, 0)), (1.0, (0, 0, 0, 0))])
    hutan.putalpha(ImageChops.multiply(hutan.getchannel("A"), mask.getchannel("A")))
    darat.alpha_composite(hutan)
    darat.alpha_composite(column([
        (0.0, (236, 224, 200, 0)),
        (0.58, (236, 224, 200, 0)),
        (0.58 + 0.30 * 0.45, (236, 224, 200, 115)),
        (0.58 + 0.30 * 0.70, (236, 224, 200, 115)),
        (0.88, (236, 224, 200, 0)),
        (1.0, (236, 224, 200, 0)),
    ]))
    darat.alpha_composite(grade(load("dio2-halaman")))
    save(darat, "darat")

    save(grade(load("dio2-awan-jalan")), "awan")

    boxes = {}
    for name in ["pohon-kiri", "pohon-kanan", "joglo", "tajuk-kanan"]:
        im = grade(load(f"dio2-{name}"))
        boxes[name] = save(im, name, bbox(im))
    tajuk = grade(load("dio2-tajuk-kiri"))
    tajuk.putalpha(ImageChops.multiply(tajuk.getchannel("A"), ragged_edge(tajuk.size)))
    boxes["tajuk-kiri"] = save(tajuk, "tajuk-kiri", bbox(tajuk))
    for name in ["bunga-belakang", "bunga-depan"]:
        save(grade(load(f"dio2-{name}")), name)

    for name, b in boxes.items():
        print(name, b)


if __name__ == "__main__":
    main()
