"""Bake the Tionghoa diorama layers: merge the static sky, clean and crop the moving ones.

Run: python3 scripts/bake-tionghoa-scene.py  (prints the crop boxes used in NikahTionghoaTemplate.tsx)
"""
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent.parent / "public/demo/tionghoa-cinematic"
OUT = SRC / "scene"
W, H = 1080, 1920


def load(name):
    return Image.open(SRC / f"tio-{name}.webp").convert("RGBA")


def despill(im):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0 or r < g + 25 or b < g + 25:
                continue
            px[x, y] = (r, g, g + 5, round(a * 0.35))
    return im


def cut_below(im, y0, fade):
    alpha = im.getchannel("A")
    px = alpha.load()
    for y in range(y0, im.height):
        k = max(0.0, 1 - (y - y0) / fade)
        for x in range(im.width):
            px[x, y] = round(px[x, y] * k)
    im.putalpha(alpha)
    return im


def bbox(im, pad=4):
    x0, y0, x1, y1 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))


def save(im, name, crop=True):
    box = bbox(im) if crop else None
    (im.crop(box) if box else im).save(OUT / f"{name}.webp", "WEBP", quality=84, method=6)
    return box


def main():
    OUT.mkdir(exist_ok=True)

    langit = load("langit")
    langit.alpha_composite(load("bukit"))
    save(langit.convert("RGB"), "langit", crop=False)

    save(load("awan-jalan"), "awan", crop=False)

    bunga = despill(load("bunga-belakang"))
    boxes = {"bunga-belakang": save(cut_below(bunga, 466, 30), "bunga-belakang")}
    for name in ["rumah", "halaman", "meihua-kiri", "meihua-kanan", "naga", "hong", "bunga-depan"]:
        boxes[name] = save(load(name), name)
    for name in ["lampion-besar", "lampion-kecil"]:
        off, on = load(name), load(f"{name}-nyala")
        box = bbox(Image.alpha_composite(off, on))
        save(off.crop(box), name, crop=False)
        save(on.crop(box), f"{name}-nyala", crop=False)
        boxes[name] = box

    rod = load("gulungan")
    rod.crop(rod.getbbox()).rotate(90, expand=True).save(OUT / "gulungan-h.webp", "WEBP", quality=84, method=6)

    for name, b in boxes.items():
        print(name, b)

    poster()


POSTER = [
    ("langit", 0, 0, 1080, 1920),
    ("awan", 0, 300, 2160, 500),
    ("meihua-kiri", -150, 634.3, 579.6, 695.7),
    ("meihua-kanan", 650.4, 635, 579.6, 675),
    ("halaman", 0, 1391, 1080, 529),
    ("rumah", 97, 736, 887, 908),
    ("lampion-kecil-nyala", 201.05, 1030, 97.9, 332.2),
    ("lampion-kecil-nyala", 781.05, 1030, 97.9, 332.2),
    ("naga", 153.9, 656.4, 316.4, 147.8),
    ("hong", 610.3, 570.5, 298.8, 238),
    ("lampion-besar-nyala", 26.2, -170, 187.6, 618.8),
    ("lampion-besar-nyala", 866.2, -170, 187.6, 618.8),
    ("bunga-belakang", 0, 1405, 1080, 394),
    ("bunga-depan", 0, 1360, 1080, 560),
]


def poster():
    canvas = Image.new("RGBA", (W, H))
    for name, x, y, w, h in POSTER:
        im = Image.open(OUT / f"{name}.webp").convert("RGBA").resize((round(w), round(h)), Image.LANCZOS)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)), im)
        canvas.alpha_composite(layer)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
