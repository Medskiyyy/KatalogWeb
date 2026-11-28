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


def bbox(im, pad=4):
    x0, y0, x1, y1 = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))


def save(im, name, crop=True):
    box = bbox(im) if crop else None
    (im.crop(box) if box else im).save(OUT / f"{name}.webp", "WEBP", quality=84, method=6)
    return box


def main():
    OUT.mkdir(exist_ok=True)

    save(load("langit-pagi").convert("RGB"), "langit", crop=False)

    awan = load("awan-jalan")
    alpha = awan.getchannel("A").point(lambda v: round(v * 0.85))
    awan = Image.merge("RGB", [ch.point(lambda v, t=t: round(t - (t - v) * 0.35)) for ch, t in zip(awan.convert("RGB").split(), (255, 240, 226))])
    awan.putalpha(alpha)
    save(awan, "awan", crop=False)

    boxes = {}
    for name in ["rumah", "halaman", "rangkaian-kiri", "rangkaian-kanan", "yuanyang", "kain-merah"]:
        boxes[name] = save(load(name), name)
    flower_beds()
    for name in ["lampion-kecil"]:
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


def place(canvas, name, x, y, scale, mirror=False):
    im = load(name)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    if mirror:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    layer = Image.new("RGBA", canvas.size)
    layer.paste(im, (round(x), round(y)))
    canvas.alpha_composite(layer)
    return im.size


def flower_beds():
    """Both rows are built from whole clumps; never mask or slice a clump."""
    back = Image.new("RGBA", (W, 540))
    place(back, "rumpun-1", -70, 60, 0.62, mirror=True)
    place(back, "rumpun-1", 838, 70, 0.6)
    place(back, "rumpun-1", 170, 150, 0.5)
    place(back, "rumpun-1", 660, 150, 0.5, mirror=True)
    back.save(OUT / "bunga-belakang.webp", "WEBP", quality=84, method=6)

    front = Image.new("RGBA", (W, 560))
    place(front, "rumpun-1", 300, 250, 0.95)
    place(front, "rumpun-0", 0, 110, 0.98)
    place(front, "rumpun-2", W - round(load("rumpun-2").width * 0.98), 110, 0.98)
    front.save(OUT / "bunga-depan.webp", "WEBP", quality=84, method=6)


HOUSE_SCALE, HOUSE_BASE = 1.2, 1644


def house(x, y, w, h):
    """Match the scale(1.2) wrapper around the house group in the template (origin x 540, y 1644)."""
    return (540 + (x - 540) * HOUSE_SCALE, HOUSE_BASE + (y - HOUSE_BASE) * HOUSE_SCALE, w * HOUSE_SCALE, h * HOUSE_SCALE)


POSTER = [
    ("langit", 0, 0, 1080, 1920),
    ("awan", 0, 300, 2160, 500),
    ("halaman", *house(0, 1391, 1080, 529)),
    ("yuanyang", *house(340, 716, 400, 152)),
    ("rumah", *house(97, 736, 887, 908)),
    ("kain-merah", *house(320, 992, 440, 117)),
    ("lampion-kecil-nyala", *house(201.05, 1030, 97.9, 332.2)),
    ("lampion-kecil-nyala", *house(781.05, 1030, 97.9, 332.2)),
    ("rangkaian-kiri", -115, -30, 360, 593),
    ("rangkaian-kanan", 835, -30, 357, 592),
    ("bunga-belakang", 0, 1380, 1080, 540),
    ("bunga-depan", 0, 1360, 1080, 560),
]


def poster():
    canvas = Image.new("RGBA", (W, H))
    for name, x, y, w, h in POSTER:
        im = Image.open(OUT / f"{name}.webp").convert("RGBA").resize((round(w), round(h)), Image.LANCZOS)
        layer = Image.new("RGBA", (W, H))
        layer.paste(im, (round(x), round(y)))
        canvas.alpha_composite(layer)
    canvas.convert("RGB").resize((540, 960), Image.LANCZOS).save(OUT / "poster.webp", "WEBP", quality=82, method=6)


if __name__ == "__main__":
    main()
